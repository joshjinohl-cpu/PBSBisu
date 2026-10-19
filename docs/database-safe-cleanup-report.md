# Approved A/B improvements — 2026-10-18

> Historical A/B report. Its “Remaining risks” section describes the state before the later security and checkout work and is superseded. Use the [Database and localhost completion report](database-security-completion-report.md) for the current implementation, validation, and remaining limits.

## Scope and deployment

The user approved the audit plan with “gawin mo kung ano ang tama.” Batch A code
cleanup and Batch B transactional reservation/school-year fixes are implemented.
The additive `safe_lifecycle_migration.sql` was applied successfully to Supabase
project `hoksknomgsoctesbmond` after isolated database tests. Application changes
are in this workspace; no hosted application deployment was performed.

No table, column, index, constraint, historical record or account was removed.
All 27 public base tables had identical row counts and content digests immediately
before and after migration (`lifecycle-data-before.json`, `lifecycle-data-after.json`).
These aggregate files and the schema metadata are **not recovery backups**.

## Reviewed components and retained structures

The preceding audit covered 27 tables, 8 views, 41 foreign keys, 22 checks and 85
indexes, plus routes, browser queries, migrations, lookup mappings and manual scripts.

| Component | Finding and action |
| --- | --- |
| `fishpond_income` call | Table absent; obsolete call removed from school-year deletion. |
| Receipt `issued_by` request field | API already uses the authenticated `issued_by_id`; removed ignored form field. Legacy database column retained for `receipts_full`. |
| Nine manual write scripts | No app/package references found. Moved unchanged into `scripts/legacy-maintenance/*.disabled`; retained for review. |
| Browser profile/results | Added explicit Git ignore entries; files retained. |
| `users.role_id` | Empty legacy field, but browser fallback exists. Retained; canonical role remains `user_role_id`. |
| `orders_details.order_name` | Contains 22 historical values. Retained. |
| Delivery status representations | Both have data or view dependencies. Retained pending reconciliation. |
| `year_levels` | Empty but referenced by student-profile FK. Retained. |
| Credits, ratings, faculty profiles | Empty tables still have active features. Retained. |
| Eight views and indexes with no observed scans | External usage not disproven. Retained; no exact duplicate indexes found. |
| Status IDs with similar labels | Kept existing references; reports now read the related lookup label. |

## Behavior changes

- Reservation update/delete/restore uses `manage_reservation(uuid,text,jsonb,integer)`.
  It locks the reservation, compares previous/new stock allocation, locks the
  product when needed, and commits stock, reservation and inventory log together.
  Repeated reject/delete/restore requests against the same resulting state do not
  move stock again. Restoring pending/approved reservations requires available
  stock. Rejected/cancelled reservations do not reserve units until reactivated.
  Claimed reservations retain sold stock when archived/restored and cannot be
  changed back to another status. Unknown historical statuses require review.
- Reservation payment-only changes do not alter stock. Cancellation maps to its
  actual ID 9. Customer/admin displays recognize cancelled and legacy pending ID 4.
  Pickup schedules are saved. Approval notification is attempted only after a
  successful update; email delivery itself remains best effort.
- School-year create/update uses `save_school_year(integer,jsonb)`. Table locking
  serializes activation; failed inserts/updates roll back deactivation of other
  years. The existing unique active-year index remains. An explicit user request
  may still deactivate/delete the active year; this change preserves that behavior.
- School-year delete uses `delete_school_year(integer)` to detach credits/cutoffs
  and remove the requested year in one transaction. This preserves the existing
  delete feature; no school year was deleted during implementation or live testing.
- New functions are SECURITY INVOKER with an empty search path; EXECUTE is revoked
  from PUBLIC/anon/authenticated and granted to service_role. Mutating API routes
  now require the existing custom JWT and current admin/staff role. UI callers
  use the existing `authHeaders` helper. Request fields are validated/whitelisted.
- Sales/order report status comes from `status_types!fk_orders_status`, eliminating
  the incorrect archived-to-paid hardcoded mapping. Report totals/accounting
  rules have not been redesigned.

## Files changed for A/B

- `.gitignore`, `package.json`, `package-lock.json` (PGlite development dependency).
- `src/app/align-db/safe_lifecycle_migration.sql`, `safe_lifecycle_rollback.sql`,
  `lifecycle_data_fingerprint.sql`.
- `src/lib/lifecycleValidation.mjs`.
- API routes: `admin/reservations/[id]`, `admin/reservations`, `school-years`,
  `school-years/[id]`.
- Dashboard pages: `admin_reservations`, `reservation`, `archive`, `school_years`,
  `receipts`, `reports`.
- `tests/lifecycle-database.test.mjs`, `tests/lifecycle-api-readonly.cjs`,
  `tests/database-live-readonly.cjs`.
- `scripts/legacy-maintenance/README.md` and nine relocated scripts.
- This report, defense-guide update, and the two aggregate fingerprint snapshots.

Existing unrelated local changes were preserved; this is not a list of every
dirty file in the workspace.

## Validation

- 23 Node tests passed: appearance/settings plus 11 lifecycle tests (including the
  parent suite) on in-memory PostgreSQL via PGlite. The test reconstructs all
  public base tables, constraints and indexes from the audited schema metadata.
- Tested repeated reject/delete/restore, insufficient-stock rollback, inventory-log
  failure rollback, claimed-state protection, activation failure rollback,
  historical reference preservation on year deletion, function permissions, and
  rollback/reapplication of the new functions.
- 14 live compatibility/permission checks passed. Live RPC calls used invalid
  inputs that fail before business writes; no test fixtures were added to production.
- 12 HTTP rejection checks passed against the local production build: unauthenticated
  requests 401, malformed admin requests 400, non-admin/staff requests 403.
- Read-only browser smoke: 13 pages rendered, 6 API checks passed, zero browser
  errors or failed requests. Two automatic write requests were blocked by the
  harness. Used a temporary synthetic admin session, which was cleared afterward.
- `npx.cmd eslint src`: zero errors; 19 existing image-element warnings.
- `npm.cmd run build`: passed, 57 static pages generated.
- `git diff --check`: passed (line-ending notices only).
- Data comparison: all 27 public table counts and digests unchanged after migration.

PGlite is a development PostgreSQL engine, not a complete hosted Supabase staging
copy. Multi-connection race/load testing, password login, successful HTTP business
writes, live checkout/payment execution and email delivery were not exercised.
The locking strategy is covered by code review, not a multi-session stress test.

## Remaining risks at the time of this report (superseded)

The following risks were recorded before the later security/access work. They are
retained here as part of the audit history, not as the current state: 22 tables
still had RLS disabled, checkout used separate browser writes, ratings lacked
identity/ownership enforcement, and `receipts_full` omitted receipts after
permanent customer deletion. See the current completion report for what changed
and for the remaining provider-backup and payment limitations.

The dependency install reported 24 audit findings (1 low, 4 moderate, 18 high,
1 critical) in the overall dependency tree. No automatic dependency upgrades
were attempted as part of this database change.

## Rollback and deployment

Deploy the changed application against the database containing these three new
functions. Do not rerun the CREATE FUNCTION migration blindly; it intentionally
fails if the functions already exist. It was applied manually through the CLI,
not through `supabase db push` or a managed migration ledger.

For rollback, first revert only the A/B API/UI edits, preserving unrelated dirty
work. Then review and run `safe_lifecycle_rollback.sql` if removal of the functions
is necessary. It removes only the three added functions, not table data or earlier
integrity protections. It does not reverse legitimate business operations already
committed through those functions. The rollback was tested only in isolation.
Leaving the unused additive functions in place is also compatible with the prior app.

Before any future destructive cleanup, obtain and verify a full data/schema backup
and rehearse restoration in staging. No destructive cleanup is included here.
