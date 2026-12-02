-- ============================================================================
-- 20260101001200_additional_services_and_required_proof.sql
-- Lecturer revision items:
--   1. Separate paid additional services (`additional_services`,
--      `reservation_services`) from room categories (`room_types`) and
--      complimentary hotel/room facilities (`facilities`).
--   2. Track `reservations.services_total` and include it in `total_amount`.
--   3. Support `p_services` in `public.create_reservation`.
--   4. Require payment proof upload (`proof_path`) in `public.submit_own_payment`.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. Paid additional services catalogue
-- ---------------------------------------------------------------------------
create table if not exists public.additional_services (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null unique,
  category text not null,
  description text,
  price numeric(12, 2) not null,
  pricing_unit text not null default 'per_stay',
  currency char(3) not null default 'IDR',
  image_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint additional_services_code_format check (code ~ '^[a-z0-9_]+$'),
  constraint additional_services_category_valid
    check (category in ('dining', 'wellness', 'event', 'transport', 'comfort')),
  constraint additional_services_price_positive check (price > 0),
  constraint additional_services_pricing_unit_valid
    check (pricing_unit in ('per_stay', 'per_night', 'per_guest', 'per_event')),
  constraint additional_services_currency_format check (currency ~ '^[A-Z]{3}$'),
  constraint additional_services_image_url_not_base64
    check (
      image_url is null
      or (image_url !~* '^data:' and length(btrim(image_url)) <= 1000)
    )
);

create index if not exists additional_services_active_idx
  on public.additional_services(is_active) where is_active;
create index if not exists additional_services_category_idx
  on public.additional_services(category);

drop trigger if exists additional_services_set_updated_at on public.additional_services;
create trigger additional_services_set_updated_at
before update on public.additional_services
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 2. Reservation <-> additional services line items (snapshotted pricing)
-- ---------------------------------------------------------------------------
create table if not exists public.reservation_services (
  id uuid primary key default gen_random_uuid(),
  reservation_id uuid not null references public.reservations(id) on delete cascade,
  service_id uuid not null references public.additional_services(id) on delete restrict,
  service_name text not null,
  service_category text not null,
  pricing_unit text not null,
  unit_price numeric(12, 2) not null check (unit_price > 0),
  quantity integer not null default 1 check (quantity between 1 and 200),
  subtotal numeric(12, 2) not null check (subtotal = unit_price * quantity),
  created_at timestamptz not null default now(),
  unique (reservation_id, service_id)
);

create index if not exists reservation_services_reservation_id_idx
  on public.reservation_services(reservation_id);
create index if not exists reservation_services_service_id_idx
  on public.reservation_services(service_id);

-- ---------------------------------------------------------------------------
-- 3. Update reservations.services_total & total_amount invariant
-- ---------------------------------------------------------------------------
alter table public.reservations
  add column if not exists services_total numeric(12, 2) not null default 0;

do $$
begin
  alter table public.reservations
    add constraint reservations_services_total_non_negative
    check (services_total >= 0);
exception
  when duplicate_object then null;
end $$;

alter table public.reservations
  drop constraint if exists reservations_total_match;

alter table public.reservations
  add constraint reservations_total_match
  check (total_amount = (rate_per_night * nights * room_count) + services_total);

create or replace function public.guard_reservation_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;

  if (new.reservation_code, new.guest_id, new.room_type_id, new.check_in_date,
      new.check_out_date, new.nights, new.room_count, new.rate_per_night,
      new.services_total, new.total_amount, new.currency, new.created_by)
     is distinct from
     (old.reservation_code, old.guest_id, old.room_type_id, old.check_in_date,
      old.check_out_date, old.nights, old.room_count, old.rate_per_night,
      old.services_total, old.total_amount, old.currency, old.created_by)
  then
    raise exception 'Reservation identity, stay, and pricing fields are immutable'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. RLS & API grants
-- ---------------------------------------------------------------------------
alter table public.additional_services enable row level security;
alter table public.reservation_services enable row level security;

drop policy if exists "active additional services are public" on public.additional_services;
create policy "active additional services are public"
on public.additional_services for select to anon, authenticated
using (is_active or public.is_admin());

drop policy if exists "additional services inserted by admins" on public.additional_services;
create policy "additional services inserted by admins"
on public.additional_services for insert to authenticated
with check (public.is_admin());

drop policy if exists "additional services updated by admins" on public.additional_services;
create policy "additional services updated by admins"
on public.additional_services for update to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "additional services deleted by superadmin" on public.additional_services;
create policy "additional services deleted by superadmin"
on public.additional_services for delete to authenticated
using (public.is_superadmin());

drop policy if exists "reservation services readable by owner or staff" on public.reservation_services;
create policy "reservation services readable by owner or staff"
on public.reservation_services for select to authenticated
using (
  public.is_staff()
  or exists (
    select 1
    from public.reservations res
    where res.id = reservation_services.reservation_id
      and res.guest_id = (select auth.uid())
  )
);

drop policy if exists "reservation services inserted by admins" on public.reservation_services;
create policy "reservation services inserted by admins"
on public.reservation_services for insert to authenticated
with check (public.is_admin());

drop policy if exists "reservation services updated by admins" on public.reservation_services;
create policy "reservation services updated by admins"
on public.reservation_services for update to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "reservation services deleted by superadmin" on public.reservation_services;
create policy "reservation services deleted by superadmin"
on public.reservation_services for delete to authenticated
using (public.is_superadmin());

grant select on public.additional_services to anon, authenticated;
grant select, insert, update, delete
  on public.additional_services, public.reservation_services
  to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Update create_reservation RPC with p_services jsonb
-- ---------------------------------------------------------------------------
drop function if exists public.create_reservation(
  uuid, date, date, integer, integer, integer, text, uuid
);

create or replace function public.create_reservation(
  p_room_type_id uuid,
  p_check_in_date date,
  p_check_out_date date,
  p_adults integer default 1,
  p_children integer default 0,
  p_room_count integer default 1,
  p_special_requests text default null,
  p_guest_id uuid default null,
  p_services jsonb default '[]'::jsonb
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
  v_services_payload jsonb;
  v_services_total numeric(12, 2) := 0;
  v_item record;
  v_service public.additional_services%rowtype;
  v_billed_qty integer;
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

  v_services_payload := coalesce(p_services, '[]'::jsonb);
  if jsonb_typeof(v_services_payload) <> 'array' then
    raise exception 'Selected services must be a JSON array' using errcode = '22023';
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

  for v_item in
    select
      nullif(btrim(coalesce(elem ->> 'service_id', '')), '')::uuid as service_id,
      coalesce(nullif(btrim(coalesce(elem ->> 'quantity', '')), '')::integer, 1) as req_qty
    from jsonb_array_elements(v_services_payload) as elem
  loop
    if v_item.service_id is null then
      raise exception 'Each selected service requires a valid service_id' using errcode = '22023';
    end if;
    if v_item.req_qty < 1 or v_item.req_qty > 20 then
      raise exception 'Service quantity must be between 1 and 20' using errcode = '22023';
    end if;

    select * into v_service
    from public.additional_services
    where id = v_item.service_id and is_active;

    if not found then
      raise exception 'Additional service % does not exist or is inactive', v_item.service_id
        using errcode = 'P0002';
    end if;

    v_billed_qty := case
      when v_service.pricing_unit = 'per_night' then v_item.req_qty * v_nights
      else v_item.req_qty
    end;
    v_services_total := v_services_total + (v_service.price * v_billed_qty);
  end loop;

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
    services_total,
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
    v_services_total,
    (v_rate * v_nights * p_room_count) + v_services_total,
    v_uid
  )
  returning * into v_reservation;

  for v_item in
    select
      (elem ->> 'service_id')::uuid as service_id,
      sum(coalesce(nullif(btrim(coalesce(elem ->> 'quantity', '')), '')::integer, 1))::integer as req_qty
    from jsonb_array_elements(v_services_payload) as elem
    group by (elem ->> 'service_id')::uuid
  loop
    select * into v_service
    from public.additional_services
    where id = v_item.service_id and is_active;

    v_billed_qty := case
      when v_service.pricing_unit = 'per_night' then v_item.req_qty * v_nights
      else v_item.req_qty
    end;

    insert into public.reservation_services (
      reservation_id,
      service_id,
      service_name,
      service_category,
      pricing_unit,
      unit_price,
      quantity,
      subtotal
    )
    values (
      v_reservation.id,
      v_service.id,
      v_service.name,
      v_service.category,
      v_service.pricing_unit,
      v_service.price,
      v_billed_qty,
      v_service.price * v_billed_qty
    );
  end loop;

  insert into public.payments (reservation_id, amount, currency, status)
  values (v_reservation.id, v_reservation.total_amount, v_reservation.currency, 'unpaid');

  return v_reservation;
end;
$$;

revoke execute on function public.create_reservation(
  uuid, date, date, integer, integer, integer, text, uuid, jsonb
) from public, anon;
grant execute on function public.create_reservation(
  uuid, date, date, integer, integer, integer, text, uuid, jsonb
) to authenticated;

-- ---------------------------------------------------------------------------
-- 6. Enforce mandatory payment proof in submit_own_payment
-- ---------------------------------------------------------------------------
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

  if coalesce(v_proof_path, v_payment.proof_path) is null then
    raise exception 'Payment proof upload is required before submitting payment details'
      using errcode = '22023';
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
