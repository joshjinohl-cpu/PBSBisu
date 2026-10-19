# System check — 18 October 2026

Checked the local production build against the configured live Supabase project.

| Check | Result |
|---|---|
| Transactional database fixture tests | 13 passed; fixtures rolled back |
| Read-only live relationship and RPC permission checks | 8 passed |
| Appearance and settings mapping unit tests | 12 passed |
| HTTP API checks | 6 passed, including unauthenticated receipts rejection |
| Browser page smoke tests | 13 pages rendered; no runtime exceptions or failed HTTP responses after the fix |
| Targeted ESLint | Passed |
| Production build | Passed |

## Fixed during this check

The appearance provider selected a nonexistent `settings.appearance` JSON column, causing HTTP 400 on each page. The Settings page also attempted to save nonexistent `store_info`, `notifications`, and `appearance` columns.

The application now maps these UI sections to the existing flat database columns. Delivery remains JSONB. The fix changes local source only; no database columns or stored preferences were changed. Unit tests verify column mappings, false/zero/empty values, and unexpected-field rejection. Real settings writes were not submitted.

## Browser scope

Checked Catalog, Settings, Overview, Inventory, Orders, Reservations, Customers, Reports, School Years, Credits, Ratings, Archive, and Receipts.

The browser used a short-lived synthetic admin session generated with the configured application signing key. This checks rendering and authenticated reads, **not password login, OAuth, or all user roles**. The session was cleared after testing. Actual Supabase/API reads were used; browser mutation requests and maintenance URLs that can write were blocked. Checkout, payment submission, email sending, printing, valid rating submission, and every interactive dialog were not exercised.

Raw sanitized smoke results: `../tmp/system-smoke-results.json`. Reproduce with `node tests/system-browser-smoke.cjs` while the local production server runs on port 3100; Chrome must be installed.

## Confirmed issues still requiring a fix

1. **Repeated reservation rejection can inflate stock.** `src/app/api/admin/reservations/[id]/route.js` adds the quantity whenever the request says rejected/cancelled, without checking the old status. A retry can restore the same quantity twice.
2. **Repeated reservation deletion can inflate stock.** The delete handler does not check `is_deleted` before restoring stock; stock restoration and soft deletion are separate operations. These paths were inspected in source, not triggered against business records.
3. **Broader authorization/RLS issues remain**, as described in `database-defense-guide.md`. The successful admin smoke test is not a security certification.

Reservation creation already uses the atomic function and passes the rollback-only database tests. Cancellation, deletion, and restore require a matching transactional lifecycle fix.
