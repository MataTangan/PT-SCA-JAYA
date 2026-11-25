-- ============================================================================
-- 20260101001000_rbac_hierarchy.sql
-- Additive RBAC hierarchy (`user`, `admin`, `superadmin`) coexisting with
-- legacy `guest`, `receptionist`, `housekeeping`, and `admin` roles.
--
-- Non-breaking guarantees:
--   * `user` has customer capabilities equivalent to `guest`.
--   * `admin` retains daily operational & catalogue management and guest account
--     administration, but cannot create/edit/delete `superadmin`/staff roles,
--     escalate own role, manage system role definitions, access financial
--     revenue reports, or execute destructive deletes.
--   * `superadmin` inherits all `admin` capabilities and exclusively controls
--     staff/admin user management, role assignments, financial reports, and
--     destructive deletions.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. Seed additive roles and permission catalogue entries idempotently
-- ---------------------------------------------------------------------------
insert into public.roles (id, slug, name, description, is_system) values
  ('00000000-0000-4000-8000-000000000005', 'user', 'User', 'Hotel customer; self-service reservations and payments', true),
  ('00000000-0000-4000-8000-000000000006', 'superadmin', 'Super Administrator', 'Owner and system administrator with full privileges', true)
on conflict (slug) do update
set name = excluded.name,
    description = excluded.description,
    is_system = excluded.is_system;

insert into public.permissions (code, module, description) values
  ('user.manage', 'users', 'Manage customer user accounts'),
  ('user.manage_staff', 'users', 'Create and manage staff, admin, and superadmin accounts'),
  ('payment.submit', 'payments', 'Submit payment details for own reservation'),
  ('report.financial', 'reports', 'Read financial and revenue audit reports'),
  ('system.override', 'pricing', 'Override system pricing and perform destructive actions')
on conflict (code) do update
set module = excluded.module,
    description = excluded.description;

-- Map permissions for `user` (mirrors `guest` + `payment.submit`), `guest`,
-- `admin`, and `superadmin` cleanly without breaking existing roles.
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r
join public.permissions p on p.code = any (
  case r.slug
    when 'user' then array[
      'profile.read', 'profile.update', 'reservation.read', 'reservation.create',
      'reservation.cancel', 'availability.read', 'payment.read', 'payment.submit',
      'rate.read', 'room.read'
    ]
    when 'guest' then array['payment.submit']
    when 'admin' then array[
      'profile.read', 'profile.update', 'user.manage', 'role.read',
      'room.read', 'room.manage', 'facility.manage', 'rate.read', 'rate.manage',
      'reservation.read', 'reservation.create', 'reservation.manage', 'reservation.cancel',
      'availability.read', 'allocation.manage', 'checkin.manage', 'checkout.manage',
      'payment.read', 'payment.manage', 'housekeeping.read', 'housekeeping.update',
      'report.read'
    ]
    when 'superadmin' then (select array_agg(code) from public.permissions)
    else array[]::text[]
  end
)
on conflict (role_id, permission_id) do nothing;

-- Narrow `admin` away from superadmin-exclusive permissions if previously seeded
-- with every permission code.
delete from public.role_permissions rp
using public.roles r, public.permissions p
where rp.role_id = r.id
  and rp.permission_id = p.id
  and r.slug = 'admin'
  and p.code in ('role.manage', 'user.manage_staff', 'report.financial', 'system.override');

-- ---------------------------------------------------------------------------
-- 2. Role helper functions (hierarchy-aware)
-- ---------------------------------------------------------------------------
create or replace function public.is_superadmin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_user_role() = 'superadmin', false);
$$;

comment on function public.is_superadmin() is
  'True only when the active authenticated caller has the superadmin role.';

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_user_role() in ('admin', 'superadmin'), false);
$$;

comment on function public.is_admin() is
  'True when the caller is an operational admin or superadmin.';

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_user_role() in ('receptionist', 'admin', 'superadmin'), false);
$$;

comment on function public.is_staff() is
  'True for front-desk and administrative staff (receptionist, admin, superadmin).';

create or replace function public.is_customer()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_user_role() in ('user', 'guest'), false);
$$;

comment on function public.is_customer() is
  'True for customer accounts (canonical user or legacy guest).';

create or replace function public.has_permission(p_code text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    public.is_superadmin()
    or exists (
      select 1
      from public.profiles p
      join public.role_permissions rp on rp.role_id = p.role_id
      join public.permissions perm on perm.id = rp.permission_id
      where p.id = auth.uid()
        and p.is_active
        and perm.code = p_code
    );
$$;

comment on function public.has_permission(text) is
  'True when the caller holds the permission code. Superadmin implicitly holds all.';

-- Default new self-registrations to canonical `user`, falling back to `guest`
-- if `user` has not been seeded yet.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_customer_role uuid;
  v_full_name text;
begin
  select id into v_customer_role
  from public.roles
  where slug in ('user', 'guest')
  order by case slug when 'user' then 0 else 1 end
  limit 1;

  if v_customer_role is null then
    raise exception 'Seed role "user" or "guest" is missing; run the seed before creating users'
      using errcode = '55000';
  end if;

  v_full_name := nullif(btrim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), '');
  if v_full_name is null then
    v_full_name := split_part(coalesce(new.email, 'user'), '@', 1);
  end if;

  insert into public.profiles (id, email, full_name, phone, role_id)
  values (
    new.id,
    coalesce(new.email, new.id::text || '@placeholder.invalid'),
    v_full_name,
    nullif(btrim(coalesce(new.raw_user_meta_data ->> 'phone', '')), ''),
    v_customer_role
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Strengthen profile update guard: prevent admin privilege escalation
--    and protect superadmin/staff accounts from non-superadmin modification
-- ---------------------------------------------------------------------------
create or replace function public.guard_profile_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller_role text := public.current_user_role();
  v_old_role text;
  v_new_role text;
begin
  if current_setting('hotel.sca_internal', true) = 'on' then
    return new;
  end if;

  -- Trusted SQL contexts (migrations, seed, service-role maintenance) and
  -- superadmins have unrestricted profile update authority.
  if auth.uid() is null or v_caller_role = 'superadmin' then
    return new;
  end if;

  select slug into v_old_role from public.roles where id = old.role_id;
  select slug into v_new_role from public.roles where id = new.role_id;

  if v_caller_role = 'admin' then
    -- Admins may update their own name/phone, but cannot change their own
    -- role, active status, or email.
    if old.id = auth.uid() then
      if new.email is distinct from old.email
         or new.role_id is distinct from old.role_id
         or new.is_active is distinct from old.is_active then
        raise exception 'Administrators cannot alter their own role, active status, or email'
          using errcode = '42501';
      end if;
      return new;
    end if;

    -- Admins may manage customer accounts (`user` / `guest`), never
    -- `superadmin`, peer `admin`, or staff (`receptionist`, `housekeeping`).
    if coalesce(v_old_role, '') not in ('user', 'guest')
       or coalesce(v_new_role, '') not in ('user', 'guest') then
      raise exception 'Only super administrators can manage staff, admin, or superadmin accounts'
        using errcode = '42501';
    end if;

    if new.email is distinct from old.email then
      raise exception 'Only super administrators can change a profile email'
        using errcode = '42501';
    end if;

    return new;
  end if;

  -- All non-admin callers (user, guest, receptionist, housekeeping) may only
  -- update their own name/phone; email, role_id, and is_active are locked.
  if new.email is distinct from old.email then
    raise exception 'Only super administrators can change a profile email'
      using errcode = '42501';
  end if;

  if new.role_id is distinct from old.role_id or new.is_active is distinct from old.is_active then
    raise exception 'Only administrators can change a profile role or active status'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. Update RLS policies: separate admin operational access from superadmin
--    system/role management and destructive deletes
-- ---------------------------------------------------------------------------

-- Roles / permissions / role_permissions: read by authenticated; write by superadmin only
drop policy if exists "roles managed by admins" on public.roles;
create policy "roles managed by superadmin"
on public.roles for all to authenticated
using (public.is_superadmin())
with check (public.is_superadmin());

drop policy if exists "permissions managed by admins" on public.permissions;
create policy "permissions managed by superadmin"
on public.permissions for all to authenticated
using (public.is_superadmin())
with check (public.is_superadmin());

drop policy if exists "role permissions managed by admins" on public.role_permissions;
create policy "role permissions managed by superadmin"
on public.role_permissions for all to authenticated
using (public.is_superadmin())
with check (public.is_superadmin());

-- Profiles:
--   * superadmin: full insert/update/delete
--   * admin: update own name/phone or manage customer (`user`/`guest`) rows
--   * owner: update own name/phone
drop policy if exists "profiles inserted by admins" on public.profiles;
create policy "profiles inserted by superadmin"
on public.profiles for insert to authenticated
with check (public.is_superadmin());

drop policy if exists "profiles updated by owner or admins" on public.profiles;
create policy "profiles updated by owner, admin (customers), or superadmin"
on public.profiles for update to authenticated
using (
  id = (select auth.uid())
  or public.is_superadmin()
  or (
    public.is_admin()
    and exists (
      select 1 from public.roles r
      where r.id = profiles.role_id and r.slug in ('user', 'guest')
    )
  )
)
with check (
  id = (select auth.uid())
  or public.is_superadmin()
  or (
    public.is_admin()
    and exists (
      select 1 from public.roles r
      where r.id = profiles.role_id and r.slug in ('user', 'guest')
    )
  )
);

drop policy if exists "profiles deleted by admins" on public.profiles;
create policy "profiles deleted by superadmin"
on public.profiles for delete to authenticated
using (public.is_superadmin());

-- Destructive deletes restricted to superadmin across operational & catalogue tables
drop policy if exists "room types managed by admins" on public.room_types;
create policy "room types inserted by admins"
on public.room_types for insert to authenticated
with check (public.is_admin());
create policy "room types updated by admins"
on public.room_types for update to authenticated
using (public.is_admin())
with check (public.is_admin());
create policy "room types deleted by superadmin"
on public.room_types for delete to authenticated
using (public.is_superadmin());

drop policy if exists "facilities managed by admins" on public.facilities;
create policy "facilities inserted by admins"
on public.facilities for insert to authenticated
with check (public.is_admin());
create policy "facilities updated by admins"
on public.facilities for update to authenticated
using (public.is_admin())
with check (public.is_admin());
create policy "facilities deleted by superadmin"
on public.facilities for delete to authenticated
using (public.is_superadmin());

drop policy if exists "room type facilities managed by admins" on public.room_type_facilities;
create policy "room type facilities inserted by admins"
on public.room_type_facilities for insert to authenticated
with check (public.is_admin());
create policy "room type facilities updated by admins"
on public.room_type_facilities for update to authenticated
using (public.is_admin())
with check (public.is_admin());
create policy "room type facilities deleted by superadmin"
on public.room_type_facilities for delete to authenticated
using (public.is_superadmin());

drop policy if exists "room rates managed by admins" on public.room_rates;
create policy "room rates inserted by admins"
on public.room_rates for insert to authenticated
with check (public.is_admin());
create policy "room rates updated by admins"
on public.room_rates for update to authenticated
using (public.is_admin())
with check (public.is_admin());
create policy "room rates deleted by superadmin"
on public.room_rates for delete to authenticated
using (public.is_superadmin());

drop policy if exists "rooms deleted by admins" on public.rooms;
create policy "rooms deleted by superadmin"
on public.rooms for delete to authenticated
using (public.is_superadmin());

drop policy if exists "reservations deleted by admins" on public.reservations;
create policy "reservations deleted by superadmin"
on public.reservations for delete to authenticated
using (public.is_superadmin());

drop policy if exists "allocations managed by admins" on public.reservation_rooms;
create policy "allocations inserted by admins"
on public.reservation_rooms for insert to authenticated
with check (public.is_admin());
create policy "allocations updated by admins"
on public.reservation_rooms for update to authenticated
using (public.is_admin())
with check (public.is_admin());
create policy "allocations deleted by superadmin"
on public.reservation_rooms for delete to authenticated
using (public.is_superadmin());

drop policy if exists "payments deleted by admins" on public.payments;
create policy "payments deleted by superadmin"
on public.payments for delete to authenticated
using (public.is_superadmin());

drop policy if exists "stay records managed by admins" on public.stay_records;
create policy "stay records inserted by admins"
on public.stay_records for insert to authenticated
with check (public.is_admin());
create policy "stay records updated by admins"
on public.stay_records for update to authenticated
using (public.is_admin())
with check (public.is_admin());
create policy "stay records deleted by superadmin"
on public.stay_records for delete to authenticated
using (public.is_superadmin());

drop policy if exists "tasks deleted by admins" on public.housekeeping_tasks;
create policy "tasks deleted by superadmin"
on public.housekeeping_tasks for delete to authenticated
using (public.is_superadmin());

-- ---------------------------------------------------------------------------
-- 5. Business RPC updates:
--    * `report_revenue` is restricted to `superadmin`.
--    * `submit_own_payment` lets customers submit payment method/notes for
--      their own unpaid reservation without altering payment `status`.
-- ---------------------------------------------------------------------------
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
  if not public.is_superadmin() then
    raise exception 'Only super administrators can read financial revenue reports'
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

create or replace function public.submit_own_payment(
  p_reservation_id uuid,
  p_method public.payment_method,
  p_notes text default null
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
      notes = coalesce(nullif(btrim(coalesce(p_notes, '')), ''), notes)
  where id = v_payment.id
  returning * into v_payment;

  return v_payment;
end;
$$;

revoke execute on function public.is_superadmin() from public;
grant execute on function public.is_superadmin() to authenticated;

revoke execute on function public.is_customer() from public;
grant execute on function public.is_customer() to authenticated;

revoke execute on function public.submit_own_payment(uuid, public.payment_method, text)
  from public, anon;
grant execute on function public.submit_own_payment(uuid, public.payment_method, text)
  to authenticated;
