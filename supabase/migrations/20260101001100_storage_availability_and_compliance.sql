-- ============================================================================
-- 20260101001100_storage_availability_and_compliance.sql
-- Compliance & operational hardening:
--   1. Asset path/URL columns forbidding Base64 data URIs in tables
--   2. Private (`payment-proofs`) & public (`room-images`) Storage buckets + RLS
--   3. `submit_own_payment` updated to record `proof_path`
--   4. Room-type availability count & anti-overbooking in `create_reservation`
--   5. Operational admin access to transaction/revenue report (`report_revenue`)
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. Asset path/URL columns (forbidding Base64 data URIs)
-- ---------------------------------------------------------------------------
alter table public.payments
  add column if not exists proof_path text;

alter table public.room_types
  add column if not exists image_url text;

alter table public.facilities
  add column if not exists image_url text;

do $$
begin
  alter table public.payments
    add constraint payments_proof_path_not_base64
    check (
      proof_path is null
      or (proof_path !~* '^data:' and length(btrim(proof_path)) between 1 and 500)
    );
exception
  when duplicate_object then null;
end $$;

do $$
begin
  alter table public.room_types
    add constraint room_types_image_url_not_base64
    check (
      image_url is null
      or (image_url !~* '^data:' and length(btrim(image_url)) <= 1000)
    );
exception
  when duplicate_object then null;
end $$;

do $$
begin
  alter table public.facilities
    add constraint facilities_image_url_not_base64
    check (
      image_url is null
      or (image_url !~* '^data:' and length(btrim(image_url)) <= 1000)
    );
exception
  when duplicate_object then null;
end $$;

-- ---------------------------------------------------------------------------
-- 2. Supabase Storage buckets & RLS policies
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'payment-proofs',
    'payment-proofs',
    false,
    2097152,
    array['image/png', 'image/jpeg', 'application/pdf']
  ),
  (
    'room-images',
    'room-images',
    true,
    5242880,
    array['image/png', 'image/jpeg', 'image/webp']
  )
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "payment proofs readable by owner or staff" on storage.objects;
create policy "payment proofs readable by owner or staff"
on storage.objects for select to authenticated
using (
  bucket_id = 'payment-proofs'
  and (
    public.is_staff()
    or exists (
      select 1
      from public.reservations r
      where r.id::text = (storage.foldername(name))[1]
        and r.guest_id = (select auth.uid())
    )
  )
);

drop policy if exists "payment proofs uploaded by owner or staff" on storage.objects;
create policy "payment proofs uploaded by owner or staff"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'payment-proofs'
  and (
    public.is_staff()
    or exists (
      select 1
      from public.reservations r
      where r.id::text = (storage.foldername(name))[1]
        and r.guest_id = (select auth.uid())
        and r.status <> 'cancelled'
    )
  )
);

drop policy if exists "payment proofs updated by owner or staff" on storage.objects;
create policy "payment proofs updated by owner or staff"
on storage.objects for update to authenticated
using (
  bucket_id = 'payment-proofs'
  and (
    public.is_staff()
    or exists (
      select 1
      from public.reservations r
      where r.id::text = (storage.foldername(name))[1]
        and r.guest_id = (select auth.uid())
    )
  )
)
with check (
  bucket_id = 'payment-proofs'
  and (
    public.is_staff()
    or exists (
      select 1
      from public.reservations r
      where r.id::text = (storage.foldername(name))[1]
        and r.guest_id = (select auth.uid())
    )
  )
);

drop policy if exists "payment proofs deleted by owner or staff" on storage.objects;
create policy "payment proofs deleted by owner or staff"
on storage.objects for delete to authenticated
using (
  bucket_id = 'payment-proofs'
  and (
    public.is_staff()
    or exists (
      select 1
      from public.reservations r
      where r.id::text = (storage.foldername(name))[1]
        and r.guest_id = (select auth.uid())
    )
  )
);

drop policy if exists "room images readable by everyone" on storage.objects;
create policy "room images readable by everyone"
on storage.objects for select to anon, authenticated
using (bucket_id = 'room-images');

drop policy if exists "room images inserted by admins" on storage.objects;
create policy "room images inserted by admins"
on storage.objects for insert to authenticated
with check (bucket_id = 'room-images' and public.is_admin());

drop policy if exists "room images updated by admins" on storage.objects;
create policy "room images updated by admins"
on storage.objects for update to authenticated
using (bucket_id = 'room-images' and public.is_admin())
with check (bucket_id = 'room-images' and public.is_admin());

drop policy if exists "room images deleted by admins" on storage.objects;
create policy "room images deleted by admins"
on storage.objects for delete to authenticated
using (bucket_id = 'room-images' and public.is_admin());

-- ---------------------------------------------------------------------------
-- 3. Update submit_own_payment RPC to store proof_path (forbidding Base64)
-- ---------------------------------------------------------------------------
drop function if exists public.submit_own_payment(uuid, public.payment_method, text);

create or replace function public.submit_own_payment(
  p_reservation_id uuid,
  p_method public.payment_method,
  p_notes text default null,
  p_proof_path text default null
)
returns public.payments
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_reservation public.reservations%rowtype;
  v_payment public.payments%rowtype;
  v_proof_path text;
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  select * into v_reservation
  from public.reservations
  where id = p_reservation_id
  for update;

  if not found then
    raise exception 'Reservation % does not exist', p_reservation_id using errcode = 'P0002';
  end if;

  if v_reservation.guest_id <> v_uid and not public.is_staff() then
    raise exception 'You can only submit payment details for your own reservation'
      using errcode = '42501';
  end if;

  if v_reservation.status = 'cancelled' then
    raise exception 'Cannot submit payment for a cancelled reservation' using errcode = '23514';
  end if;

  v_proof_path := nullif(btrim(coalesce(p_proof_path, '')), '');
  if v_proof_path is not null then
    if v_proof_path ~* '^data:' then
      raise exception 'Base64 data URLs are not allowed for payment proofs'
        using errcode = '22023';
    end if;
    if left(v_proof_path, length(p_reservation_id::text) + 1) <> p_reservation_id::text || '/' then
      raise exception 'Payment proof path must be scoped to reservation %', p_reservation_id
        using errcode = '42501';
    end if;
  end if;

  select * into v_payment
  from public.payments
  where reservation_id = p_reservation_id
  for update;

  if not found then
    raise exception 'Payment record for reservation % does not exist', p_reservation_id
      using errcode = 'P0002';
  end if;

  if v_payment.status = 'paid' then
    raise exception 'Payment is already marked as paid' using errcode = '23514';
  end if;

  update public.payments
  set method = p_method,
      notes = coalesce(nullif(btrim(coalesce(p_notes, '')), ''), notes),
      proof_path = coalesce(v_proof_path, proof_path)
  where id = v_payment.id
  returning * into v_payment;

  return v_payment;
end;
$$;

revoke execute on function public.submit_own_payment(uuid, public.payment_method, text, text)
  from public, anon;
grant execute on function public.submit_own_payment(uuid, public.payment_method, text, text)
  to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Room-type availability count & anti-overbooking in create_reservation
-- ---------------------------------------------------------------------------
create or replace function public.get_room_type_available_count(
  p_room_type_id uuid,
  p_check_in date,
  p_check_out date
)
returns integer
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_total_active integer;
  v_booked integer;
begin
  if p_room_type_id is null or p_check_in is null or p_check_out is null or p_check_out <= p_check_in then
    return 0;
  end if;

  select count(*)::integer into v_total_active
  from public.rooms r
  where r.room_type_id = p_room_type_id
    and r.is_active;

  select coalesce(sum(res.room_count), 0)::integer into v_booked
  from public.reservations res
  where res.room_type_id = p_room_type_id
    and res.status in ('pending', 'confirmed', 'checked_in')
    and daterange(res.check_in_date, res.check_out_date, '[)')
        && daterange(p_check_in, p_check_out, '[)');

  return greatest(0, v_total_active - v_booked);
end;
$$;

comment on function public.get_room_type_available_count(uuid, date, date) is
  'Active rooms for a room type minus overlapping pending/confirmed/checked_in reservation room counts.';

revoke execute on function public.get_room_type_available_count(uuid, date, date) from public;
grant execute on function public.get_room_type_available_count(uuid, date, date) to anon, authenticated;

create or replace function public.create_reservation(
  p_room_type_id uuid,
  p_check_in_date date,
  p_check_out_date date,
  p_adults integer default 1,
  p_children integer default 0,
  p_room_count integer default 1,
  p_special_requests text default null,
  p_guest_id uuid default null
)
returns public.reservations
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_guest_id uuid;
  v_room_type public.room_types%rowtype;
  v_available integer;
  v_rate numeric(12, 2);
  v_nights integer;
  v_reservation public.reservations%rowtype;
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  v_guest_id := coalesce(p_guest_id, v_uid);

  if not exists (
    select 1 from public.profiles p where p.id = v_guest_id and p.is_active
  ) then
    raise exception 'Guest profile % does not exist or is inactive', v_guest_id
      using errcode = 'P0002';
  end if;

  if v_guest_id <> v_uid and not public.is_staff() then
    raise exception 'Guests can only create reservations for themselves'
      using errcode = '42501';
  end if;

  if p_check_in_date is null or p_check_out_date is null then
    raise exception 'Check-in and check-out dates are required' using errcode = '22023';
  end if;
  if p_check_out_date <= p_check_in_date then
    raise exception 'Check-out date must be after check-in date' using errcode = '22023';
  end if;
  if p_check_in_date < current_date then
    raise exception 'Check-in date cannot be in the past' using errcode = '22023';
  end if;
  if p_adults is null or p_adults < 1 then
    raise exception 'At least one adult is required' using errcode = '22023';
  end if;
  if p_children is null or p_children < 0 then
    raise exception 'Children count cannot be negative' using errcode = '22023';
  end if;
  if p_room_count is null or p_room_count < 1 or p_room_count > 10 then
    raise exception 'Room count must be between 1 and 10' using errcode = '22023';
  end if;

  select * into v_room_type
  from public.room_types
  where id = p_room_type_id and is_active
  for update;

  if not found then
    raise exception 'Room type % does not exist or is inactive', p_room_type_id
      using errcode = 'P0002';
  end if;

  if (p_adults + p_children) > (v_room_type.capacity * p_room_count) then
    raise exception 'Guest count exceeds the capacity of % room(s) of type %',
      p_room_count, v_room_type.name using errcode = '23514';
  end if;

  v_available := public.get_room_type_available_count(
    p_room_type_id,
    p_check_in_date,
    p_check_out_date
  );
  if v_available < p_room_count then
    raise exception 'Insufficient available rooms for % (% requested, % available)',
      v_room_type.name, p_room_count, v_available using errcode = '23514';
  end if;

  v_rate := public.get_applicable_rate(p_room_type_id, p_check_in_date);
  if v_rate is null then
    raise exception 'No active rate is configured for room type % on %',
      v_room_type.name, p_check_in_date using errcode = '23514';
  end if;

  v_nights := (p_check_out_date - p_check_in_date);

  insert into public.reservations (
    guest_id,
    room_type_id,
    check_in_date,
    check_out_date,
    nights,
    room_count,
    adults,
    children,
    special_requests,
    status,
    rate_per_night,
    total_amount,
    created_by
  )
  values (
    v_guest_id,
    p_room_type_id,
    p_check_in_date,
    p_check_out_date,
    v_nights,
    p_room_count,
    p_adults,
    p_children,
    nullif(btrim(coalesce(p_special_requests, '')), ''),
    'pending',
    v_rate,
    v_rate * v_nights * p_room_count,
    v_uid
  )
  returning * into v_reservation;

  insert into public.payments (reservation_id, amount, currency, status)
  values (v_reservation.id, v_reservation.total_amount, v_reservation.currency, 'unpaid');

  return v_reservation;
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. Align operational admin access to transaction/revenue reports
-- ---------------------------------------------------------------------------
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r
join public.permissions p on p.code = 'report.financial'
where r.slug = 'admin'
on conflict (role_id, permission_id) do nothing;

create or replace function public.report_revenue(p_from date, p_to date)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_result jsonb;
begin
  if not public.is_admin() then
    raise exception 'Only administrators can read financial revenue reports'
      using errcode = '42501';
  end if;
  if p_from is null or p_to is null or p_to <= p_from then
    raise exception 'Report range must be a valid half-open [from, to) interval'
      using errcode = '22023';
  end if;

  select jsonb_build_object(
    'from', p_from,
    'to', p_to,
    'reservations_created', count(*),
    'gross_reservation_value', coalesce(sum(res.total_amount), 0),
    'paid_amount', coalesce(sum(case when pay.status = 'paid' then pay.amount else 0 end), 0),
    'unpaid_amount', coalesce(sum(case when pay.status = 'unpaid' then pay.amount else 0 end), 0)
  )
  into v_result
  from public.reservations res
  left join public.payments pay on pay.reservation_id = res.id
  where res.status <> 'cancelled'
    and res.created_at >= p_from::timestamptz
    and res.created_at < p_to::timestamptz;

  return v_result;
end;
$$;
