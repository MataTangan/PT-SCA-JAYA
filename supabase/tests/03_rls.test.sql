-- Row Level Security and role-matrix tests. Requires the seeded demo data.
begin;

create extension if not exists pgtap with schema extensions;

select plan(31);

-- ---------------------------------------------------------------------------
-- Anonymous visitor (3 assertions)
-- ---------------------------------------------------------------------------
set local role anon;

select cmp_ok(
  (select count(*)::integer from public.room_types where is_active),
  '>=',
  3,
  'anonymous visitors can read active room types'
);

select cmp_ok(
  (select count(*)::integer from public.rooms where is_active),
  '>=',
  6,
  'anonymous visitors can read active rooms'
);

select throws_ok(
  $$ select id from public.reservations limit 1 $$,
  '42501',
  null,
  'anonymous visitors cannot read reservations'
);

reset role;

-- ---------------------------------------------------------------------------
-- Guest (legacy customer role) (7 assertions)
-- ---------------------------------------------------------------------------
select set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111111101","role":"authenticated"}',
  true
);
set local role authenticated;

select is(
  (select count(*)::integer from public.profiles),
  1,
  'a guest sees only their own profile'
);

select cmp_ok(
  (select count(*)::integer from public.reservations),
  '>=',
  2,
  'a guest sees their own reservations'
);

select is_empty(
  $$ select id from public.reservations
     where guest_id = '11111111-1111-4111-8111-111111111102' $$,
  'a guest cannot see another guest reservation'
);

select is_empty(
  $$ update public.reservations
     set special_requests = 'guest edit'
     returning id $$,
  'a guest cannot update reservations directly'
);

select throws_ok(
  $$ update public.profiles set email = 'spoofed@example.com' $$,
  '42501',
  null,
  'a guest cannot change their profile email outside Supabase Auth'
);

select throws_ok(
  $$
    insert into public.reservations (
      guest_id, room_type_id, check_in_date, check_out_date,
      nights, room_count, adults, children, rate_per_night, total_amount
    ) values (
      '11111111-1111-4111-8111-111111111101',
      '10000000-0000-4000-8000-000000000001',
      current_date + 40, current_date + 42, 2, 1, 1, 0, 450000, 900000
    )
  $$,
  '42501',
  null,
  'a guest cannot insert reservations outside the RPC'
);

select throws_ok(
  $$ select public.report_revenue(current_date, current_date + 30) $$,
  '42501',
  null,
  'a guest cannot read revenue reports'
);

reset role;

-- ---------------------------------------------------------------------------
-- User (canonical customer role) (5 assertions)
-- ---------------------------------------------------------------------------
select set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111111104","role":"authenticated"}',
  true
);
set local role authenticated;

select is(
  (select count(*)::integer from public.profiles),
  1,
  'a user sees only their own profile'
);

select cmp_ok(
  (select count(*)::integer from public.reservations),
  '>=',
  1,
  'a user sees their own reservations'
);

select is_empty(
  $$ select id from public.reservations
     where guest_id = '11111111-1111-4111-8111-111111111101' $$,
  'a user cannot see another customer reservation'
);

select is(
  (select (public.submit_own_payment(
    '40000000-0000-4000-8000-000000000006',
    'bank_transfer'::public.payment_method,
    'BCA transfer ref 991',
    '40000000-0000-4000-8000-000000000006/rls-test-receipt.png'
  )).status::text),
  'unpaid',
  'a user can submit own payment details with proof without marking payment as paid'
);

select throws_ok(
  $$ select public.report_revenue(current_date, current_date + 30) $$,
  '42501',
  null,
  'a user cannot read financial revenue reports'
);

reset role;

-- ---------------------------------------------------------------------------
-- Receptionist (4 assertions)
-- ---------------------------------------------------------------------------
select set_config(
  'request.jwt.claims',
  '{"sub":"22222222-2222-4222-8222-222222222201","role":"authenticated"}',
  true
);
set local role authenticated;

select cmp_ok(
  (select count(*)::integer from public.reservations),
  '>=',
  6,
  'a receptionist can read every seeded reservation'
);

select cmp_ok(
  (select count(*)::integer from public.profiles),
  '>=',
  8,
  'a receptionist can read user and guest profiles'
);

select throws_ok(
  $$ update public.reservations set total_amount = 1
     where id = '40000000-0000-4000-8000-000000000002' $$,
  '42501',
  null,
  'a receptionist cannot rewrite reservation pricing'
);

select throws_ok(
  $$ update public.rooms set room_number = '999'
     where id = '20000000-0000-4000-8000-000000000101' $$,
  '42501',
  null,
  'a receptionist cannot rename a room'
);

reset role;

-- ---------------------------------------------------------------------------
-- Housekeeping (4 assertions)
-- ---------------------------------------------------------------------------
select set_config(
  'request.jwt.claims',
  '{"sub":"22222222-2222-4222-8222-222222222202","role":"authenticated"}',
  true
);
set local role authenticated;

select cmp_ok(
  (select count(*)::integer from public.housekeeping_tasks),
  '>=',
  3,
  'housekeeping can read housekeeping tasks'
);

select is_empty(
  $$ select id from public.reservations $$,
  'housekeeping cannot read reservations'
);

select lives_ok(
  $$ update public.housekeeping_tasks set status = 'cleaning'
     where id = '80000000-0000-4000-8000-000000000102' $$,
  'housekeeping can progress an assigned task'
);

select throws_ok(
  $$ update public.rooms set occupancy_status = 'occupied'
     where id = '20000000-0000-4000-8000-000000000101' $$,
  '42501',
  null,
  'housekeeping cannot change room occupancy'
);

reset role;

-- ---------------------------------------------------------------------------
-- Administrator (5 assertions)
-- ---------------------------------------------------------------------------
select set_config(
  'request.jwt.claims',
  '{"sub":"22222222-2222-4222-8222-222222222203","role":"authenticated"}',
  true
);
set local role authenticated;

select cmp_ok(
  (select count(*)::integer from public.profiles),
  '>=',
  8,
  'an administrator can read every profile'
);

select ok(
  (select public.report_occupancy(current_date - 30, current_date + 30))
    ? 'total_rooms',
  'an administrator can read occupancy reports'
);

select ok(
  (select public.report_revenue(current_date - 30, current_date + 30))
    ? 'gross_reservation_value',
  'an administrator can read financial revenue reports'
);

select throws_ok(
  $$ update public.profiles
     set role_id = '00000000-0000-4000-8000-000000000006'
     where id = '22222222-2222-4222-8222-222222222203' $$,
  '42501',
  null,
  'an administrator cannot escalate their own role to superadmin'
);

select is_empty(
  $$ update public.profiles
     set is_active = false
     where id = '22222222-2222-4222-8222-222222222204'
     returning id $$,
  'an administrator cannot modify a superadmin profile'
);

reset role;

-- ---------------------------------------------------------------------------
-- Super Administrator (3 assertions)
-- ---------------------------------------------------------------------------
select set_config(
  'request.jwt.claims',
  '{"sub":"22222222-2222-4222-8222-222222222204","role":"authenticated"}',
  true
);
set local role authenticated;

select cmp_ok(
  (select count(*)::integer from public.profiles),
  '>=',
  8,
  'a superadmin can read every profile'
);

select ok(
  (select public.report_revenue(current_date, current_date + 30))
    ? 'gross_reservation_value',
  'a superadmin can read financial revenue reports'
);

select lives_ok(
  $$ update public.profiles
     set role_id = '00000000-0000-4000-8000-000000000002'
     where id = '22222222-2222-4222-8222-222222222201' $$,
  'a superadmin can update staff role assignments'
);

reset role;

select * from finish();
rollback;
