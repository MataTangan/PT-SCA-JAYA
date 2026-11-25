# Role Permissions

The system uses a standard hotel-booking **RBAC hierarchy** (`user`, `admin`,
`superadmin`) while preserving existing specialized operational roles (`guest`,
`receptionist`, `housekeeping`). Authorization is enforced in this order:

1. PostgreSQL grants decide which tables and functions are reachable.
2. Row Level Security (RLS) decides which rows may be read or written.
3. Guard triggers block privilege escalation, cross-role user edits, and immutable-field changes.
4. `security definer` RPCs re-check the caller's role and data ownership.
5. The backend service layer (`src/backend/shared/utils/auth.ts`) and frontend route guards (`RoleGuard`) enforce role rules before execution.

The permission catalogue is a UI hint. It is not the security boundary, and it
does not list every readable resource. The database policies and service guards
below are the authoritative matrix.

## Role summary

| Role | Purpose | Main capabilities |
| --- | --- | --- |
| `user` | Hotel customer (default signup role) | Browse the public catalogue, check availability, create/view/cancel own reservations, view/submit own payment details via `submit_own_payment`, manage own profile |
| `guest` | Customer alias (legacy compatibility) | Equivalent to `user` across RLS policies, services, and the customer portal |
| `receptionist` | Front desk operations | Read operational data, create/confirm/cancel reservations, allocate/release rooms, check guests in and out, verify/record payments, manage room occupancy, read and update housekeeping tasks |
| `housekeeping` | Room readiness | Read rooms and all tasks, update assigned/unassigned task status and assignment; cannot read reservations or change occupancy |
| `admin` | Hotel operations manager | Manage daily hotel operations: rooms, room types, facilities, rates, reservations, check-in/out, allocation, payment verification, housekeeping, operational occupancy reports (`report_occupancy`, `getTodaySummary`), and customer (`user`/`guest`) accounts. Cannot manage staff/admin/superadmin accounts, escalate own role, alter roles/permissions, read financial revenue reports (`report_revenue`), or perform destructive `DELETE` actions |
| `superadmin` | Owner / system administrator | Full access to all `admin` capabilities plus exclusive control over staff/admin/superadmin user management, role & permission definitions, system pricing overrides, financial revenue reports (`report_revenue`), and destructive `DELETE` operations |

## Permission catalogue

This reflects `supabase/migrations/20260101001000_rbac_hierarchy.sql` and
`supabase/seed.sql`. `superadmin` receives every permission code. Permission
codes are exposed by `auth.getCurrentUser()` for menu and button decisions.

| Code | Module | `user` / `guest` | `receptionist` | `housekeeping` | `admin` | `superadmin` |
| --- | --- | :---: | :---: | :---: | :---: | :---: |
| `profile.read` | users | Yes | Yes | Yes | Yes | Yes |
| `profile.update` | users | Yes | Yes | Yes | Yes | Yes |
| `user.manage` | users | - | - | - | Customers only | Yes |
| `user.manage_staff` | users | - | - | - | - | Yes |
| `role.read` | roles | - | - | - | Yes | Yes |
| `role.manage` | roles | - | - | - | - | Yes |
| `room.read` | rooms | Yes | Yes | Yes | Yes | Yes |
| `room.manage` | rooms | - | - | - | Yes | Yes |
| `facility.manage` | facilities | - | - | - | Yes | Yes |
| `rate.read` | pricing | Yes | Yes | - | Yes | Yes |
| `rate.manage` | pricing | - | - | - | Yes | Yes |
| `system.override` | pricing | - | - | - | - | Yes |
| `reservation.read` | reservations | Own | Yes | - | Yes | Yes |
| `reservation.create` | reservations | Own | Yes | - | Yes | Yes |
| `reservation.manage` | reservations | - | Yes | - | Yes | Yes |
| `reservation.cancel` | reservations | Own | Yes | - | Yes | Yes |
| `availability.read` | availability | Yes | Yes | - | Yes | Yes |
| `allocation.manage` | room-allocation | - | Yes | - | Yes | Yes |
| `checkin.manage` | check-in-out | - | Yes | - | Yes | Yes |
| `checkout.manage` | check-in-out | - | Yes | - | Yes | Yes |
| `payment.read` | payments | Own | Yes | - | Yes | Yes |
| `payment.submit` | payments | Own (RPC) | Yes | - | Yes | Yes |
| `payment.manage` | payments | - | Yes | - | Yes | Yes |
| `housekeeping.read` | housekeeping | - | Yes | Yes | Yes | Yes |
| `housekeeping.update` | housekeeping | - | Yes | Yes | Yes | Yes |
| `report.read` | reports | - | - | - | Occupancy | Yes |
| `report.financial` | reports | - | - | - | - | Yes |

## Actual database capability matrix

### Public catalogue

| Action | `user` / `guest` | `receptionist` | `housekeeping` | `admin` | `superadmin` | Anonymous |
| --- | :---: | :---: | :---: | :---: | :---: | :---: |
| Read active room types, physical rooms, facilities, room rates | Yes | Yes | Yes | Yes | Yes | Yes |
| Read inactive catalogue rows | - | - | - | Yes | Yes | - |
| Create or update catalogue (room types, facilities, rates, rooms) | - | - | - | Yes | Yes | - |
| Delete catalogue rows (`DELETE`) | - | - | - | - | Yes | - |

### Profiles, users, and roles

| Action | `user` / `guest` | `receptionist` | `housekeeping` | `admin` | `superadmin` |
| --- | :---: | :---: | :---: | :---: | :---: |
| Read own profile | Yes | Yes | Yes | Yes | Yes |
| Read all profiles / list users | - | Yes | - | Yes | Yes |
| Update own name/phone | Yes | Yes | Yes | Yes | Yes |
| Manage customer (`user`/`guest`) role or active status | - | - | - | Yes (not self) | Yes |
| Create/edit/deactivate/promote staff, `admin`, or `superadmin` | - | - | - | - | Yes |
| Escalate own role or change own `is_active`/`email` | - | - | - | - | Guarded |
| Read role/permission catalogue | Yes | Yes | Yes | Yes | Yes |
| Create/update/delete `roles`, `permissions`, `role_permissions` | - | - | - | - | Yes |
| Delete user profiles (`DELETE`) | - | - | - | - | Yes |

RLS lets authenticated users read `roles`, `permissions`, and `role_permissions`.
`guard_profile_update()` blocks non-superadmins from altering their own `role_id`,
`is_active`, or `email`, and blocks `admin` from modifying staff/admin/superadmin
accounts or promoting any account to a non-customer role.

### Rooms

| Action | `user` / `guest` | `receptionist` | `housekeeping` | `admin` | `superadmin` |
| --- | :---: | :---: | :---: | :---: | :---: |
| Read active rooms | Yes | Yes | Yes | Yes | Yes |
| Read inactive rooms | - | - | - | Yes | Yes |
| Create or edit rooms | - | - | - | Yes | Yes |
| Change occupancy status | - | Yes | - | Yes | Yes |
| Change housekeeping status | - | - | Yes | Yes | Yes |
| Delete room (`DELETE`) | - | - | - | - | Yes |

### Reservations and allocations

| Action | `user` / `guest` | `receptionist` | `housekeeping` | `admin` | `superadmin` |
| --- | :---: | :---: | :---: | :---: | :---: |
| Read own reservations / allocations | Yes | Yes | - | Yes | Yes |
| Read all reservations / allocations | - | Yes | - | Yes | Yes |
| Create reservation for self | Via RPC | Via RPC | - | Via RPC | Via RPC |
| Create reservation for another user | - | Via RPC | - | Via RPC | Via RPC |
| Update special requests/occupancy counts | - | Yes | - | Yes | Yes |
| Confirm reservation | - | Via RPC | - | Via RPC | Via RPC |
| Cancel own reservation | Via RPC | Via RPC | - | Via RPC | Via RPC |
| Cancel another reservation | - | Via RPC | - | Via RPC | Via RPC |
| Allocate or release a room | - | Via RPC | - | Via RPC | Via RPC |
| Directly insert/update allocations | - | - | - | Yes | Yes |
| Delete a reservation or allocation (`DELETE`) | - | - | - | - | Yes |

### Check-in, check-out, and stays

| Action | `user` / `guest` | `receptionist` | `housekeeping` | `admin` | `superadmin` |
| --- | :---: | :---: | :---: | :---: | :---: |
| Read own stay records | Yes | Yes | - | Yes | Yes |
| Read all stay records | - | Yes | - | Yes | Yes |
| Check in / Check out | - | Via RPC | - | Via RPC | Via RPC |
| Directly write or delete stay records | - | - | - | Direct write (no delete) | Yes |

### Payments

| Action | `user` / `guest` | `receptionist` | `housekeeping` | `admin` | `superadmin` |
| --- | :---: | :---: | :---: | :---: | :---: |
| Read own payment | Yes | Yes | - | Yes | Yes |
| Read every payment | - | Yes | - | Yes | Yes |
| Submit own payment method/notes (unpaid own reservation) | Via `submit_own_payment` RPC | Via RPC | - | Via RPC | Via RPC |
| Verify/mark payment `paid` or create payment record | - | Yes | - | Yes | Yes |
| Delete a payment (`DELETE`) | - | - | - | - | Yes |

A payment row is created automatically with every reservation. Customers cannot
self-mark a payment as `paid`; they use `submit_own_payment` to submit their
chosen payment method and transfer/reference notes while verification remains
with `receptionist`, `admin`, and `superadmin`.

### Housekeeping

| Action | `user` / `guest` | `receptionist` | `housekeeping` | `admin` | `superadmin` |
| --- | :---: | :---: | :---: | :---: | :---: |
| Read tasks | - | Yes | Yes | Yes | Yes |
| Create a task | - | Yes | - | Yes | Yes |
| Update any task | - | Yes | Assigned/unassigned only | Yes | Yes |
| Delete a task (`DELETE`) | - | - | - | - | Yes |

### Reports and dashboards

| Action | `user` / `guest` | `receptionist` | `housekeeping` | `admin` | `superadmin` |
| --- | :---: | :---: | :---: | :---: | :---: |
| Dashboard operational counters (`getTodaySummary`) | - | Yes | - | Yes | Yes |
| Occupancy report (`report_occupancy`) | - | - | - | Yes | Yes |
| Financial revenue report (`report_revenue`) | - | - | - | - | Yes |

## Helper functions & RLS policy summary

- `public.is_customer()`: true for `user` and `guest`.
- `public.is_staff()`: true for `receptionist`, `admin`, and `superadmin`.
- `public.is_admin()`: true for `admin` and `superadmin`.
- `public.is_superadmin()`: true exclusively for `superadmin`.
- `handle_new_user()`: assigns new self-registrations to the `user` role (falling back to `guest`).

## Frontend portal routing & guards

All `/dashboard/*` routes are wrapped in `RoleGuard` (`frontend/src/components/auth/RoleGuard.tsx`):

| Portal | Allowed roles | Fallback redirect |
| --- | --- | --- |
| `/dashboard/guest/*` | `user`, `guest`, `superadmin` | User's default portal or `/login` |
| `/dashboard/receptionist/*` | `receptionist`, `admin`, `superadmin` | User's default portal or `/login` |
| `/dashboard/housekeeping/*` | `housekeeping`, `admin`, `superadmin` | User's default portal or `/login` |
| `/dashboard/admin/*` | `admin`, `superadmin` | User's default portal or `/login` |

Inside `/dashboard/admin/*`, `superadmin`-only capabilities (staff/admin role assignment, system permissions editing, financial revenue tabs, and destructive deletions) are hidden/locked for `admin`.

## Testing the matrix

- `tests/unit/auth-utils.test.ts` covers role helpers, `requireUserId`, `requireCurrentUserRole`, `requireRole`, `requireStaff`, `requireAdmin`, and `requireSuperAdmin`.
- `tests/integration/*-service.test.ts` tests service-layer authorization and contracts using mocked Supabase clients.
- `supabase/tests/03_rls.test.sql` and `tests/integration/live-rls.test.ts` cover `user`, `guest`, `receptionist`, `housekeeping`, `admin`, and `superadmin` database policies and RPC boundaries when run against a local/test Supabase instance.

See [Database](DATABASE.md) and [Business rules](BUSINESS-RULES.md) for schema and workflow context.
