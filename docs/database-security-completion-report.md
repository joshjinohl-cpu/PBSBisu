# Database and localhost completion report — 2026-10-18

This supersedes the remaining-work section of the earlier A/B report. The user
authorized the remaining improvements and confirmed that the defense runs on
the laptop using localhost; hosting deployment is not part of the final scope.

## Implemented and applied

| Area | Result |
| --- | --- |
| Checkout | `/api/checkout` authenticates the user. `checkout_order` validates current prices, availability, quantity, delivery eligibility and current delivery fee. Order, line items, stock, inventory log, announcement limit and credit record commit together. |
| Retry protection | `checkout_requests` records request UUID, owner, canonical payload and resulting order. Duplicate identical submissions return the same order; mismatched payloads/owners are rejected. Client preserves the UUID after network failure and blocks concurrent clicks. |
| Ratings | `submit_rating` requires exactly one owned eligible transaction, integer stars 1–5 and a bounded comment. Existing order status 14/15 and service inquiry status 6 eligibility is preserved. Duplicate ratings are prevented by existing unique indexes. |
| Public ratings | The public response includes review text, stars and display names, not email or transaction identifiers. The admin response requires an admin/staff session. |
| Database access | All **28 public base tables** have RLS enabled. Direct public/anon/authenticated table/view/sequence grants are revoked. There are **zero anon/authenticated table grants** in the final snapshot. Service-role access is confined to server code. |
| Browser compatibility | Existing Supabase table queries use `/api/data/[table]` through a custom fetch transport. The gateway verifies the app JWT and current database role, scopes customers to their records, restricts mutations and relation traversal, and removes password fields. Supabase Auth/OAuth requests retain their existing transport. |
| API access | Credits, cutoffs, school years, admin reservations, maintenance, outbound email and image deletion require manager authorization. Checkout/ratings/password require a valid user. Signup cannot create admin/staff without an authenticated admin. |
| Session checks | HS256 verification, current role/status and soft deletion are checked. Email-verification JWTs cannot act as login sessions. Permanent customer deletion now uses this shared authorization check. |
| Password changes | Custom-account password changes verify the current bcrypt hash on the server and hash the new password. The browser no longer reads or writes password hashes/plaintext. |
| Payment-session endpoint | It derives the amount from the authenticated user's eligible order instead of trusting a client amount or redirect URL. This does not add payment-provider configuration or a webhook. |
| Receipt history | `receipts_full` uses left joins and saved receipt snapshots. All **7 existing receipts** remain visible even after customer removal. |
| Automatic harvest stock | Only a previously unused product with no inventory, order-item or reservation history can be initialized automatically. Stock and its initial log commit atomically; page loads cannot replenish sold-out products. Later harvest batches use explicit inventory management. |
| Dashboard refresh | Order notifications use authenticated polling every 15 seconds, replacing a public Realtime subscription that would no longer be authorized. |
| Tracking | Fixed a missing router initialization in the existing Track Order redirect. |

No original business records were deleted or rewritten. The original **27 table
content fingerprints match** before and after the migrations. The new retry table
has zero rows as of validation. Final structure: 28 base tables, 8 views, 43 foreign
keys and 88 indexes. Legacy role/issuer/order-name/delivery fields and uncertain
external view dependencies remain intentionally retained.

## Migrations

Applied manually through Supabase CLI, in this order:

1. `checkout_ratings_migration.sql`
2. `checkout_retention_migration.sql` — internal retry records follow the existing
   permanent-customer-delete behavior via ON DELETE CASCADE.
3. `rating_inquiry_compatibility_migration.sql` — service inquiries have no
   soft-delete column; verified with an explicit inquiry-rating test.
4. `receipt_history_migration.sql`
5. `server_access_migration.sql`
6. `harvest_initialization_migration.sql`

Earlier A/B migrations remain applied. Applied scripts were not rewritten.
`database-migration-register.json` records local file hashes and manual application
status. This is an audit register, not a fabricated Supabase migration history.
Do not blindly rerun these scripts or run all older SQL files in the repository.

## Verification

- **37 automated Node tests passed**, covering prior appearance/settings/lifecycle
  checks plus checkout rollback, retries, price tampering, stock insufficiency,
  duplicate product aggregation, credit failure, order/inquiry rating ownership,
  uniqueness, gateway restrictions, public privilege revocation and harvest retries.
- **34 security HTTP checks passed** against the local production build.
- **26 read-only live database checks passed**, including denied direct anon access
  and denied execution of privileged RPCs.
- **12 lifecycle API rejection checks passed**.
- Browser smoke: admin 13 pages and 6 API checks; customer 6 pages; public 4 pages.
  Uses synthetic sessions and blocks business writes/automatic maintenance.
- Production build passed, generating 59 static pages. ESLint: zero errors,
  19 existing image-element warnings.
- Final schema and privilege snapshot: `database-schema-current.json`.
- Data preservation evidence: `security-data-after.json` compared with
  `lifecycle-data-before.json`.

These checks do not claim a completed multi-connection concurrency stress test,
password-login round trip, live payment, email delivery or successful production
business-write demo. Transaction write tests use disposable PostgreSQL (PGlite),
and browser checks use the actual live database read paths.

## Backup and restore

Private, Git-ignored application backups are stored locally:

- `.private-backups/application-before-c.json`
- `.private-backups/application-final.json`

They contain private records and password hashes. Do not commit, publish, paste
or share them. `scripts/export-application-backup.sql` exports public application
table data, view/function definitions and sequence metadata in one statement.
Schema metadata is stored separately in the documented snapshots.

`node scripts/verify-application-restore.mjs .private-backups/application-final.json`
restored **28 tables, all 439 records, 8 views and sequence progress** into a fresh
in-memory PostgreSQL database. Values matched exactly and foreign keys validated.
The corrected receipt view returned all 7 receipts. See `application-restore-result.json`.
The script has no production restore mode and loads no database credentials.

**A full native/provider backup remains unavailable in this environment.** The
actual `supabase db dump` attempt failed with `DockerRunError`: neither Docker nor
Podman is installed. The verified application backup does not include managed
Supabase Auth state, Storage files or provider configuration. Do not describe it
as a complete disaster-recovery backup. No destructive cleanup was performed.

## Localhost defense startup

In PowerShell, from `C:\Users\lorem\PBSBisu`:

```powershell
npm.cmd run build
npm.cmd run start -- --port 3100
```

Open **http://localhost:3100**. Stop an older process on that port with Ctrl+C
before starting another. Use this updated workspace; older application versions
that bypass the gateway will be denied by the new database permissions.
The app runs locally but Supabase, email, OAuth and hosted images still require
internet. Keep `.env.local` private and present; no credentials were changed.

Manual rehearsal with your own test records: sign in as a customer, create a
cash/pickup order, verify its stock/line totals, and open it as admin. For a test
reservation, repeat rejection once and confirm stock changes only once. Verify
school-year activation, receipt display and report preview. Avoid deleting real
customers or modifying historical records for the demo.

## Rollback and practical limits

Prefer fixing forward. The compatible app must keep using the gateway while public
database grants are closed. `server_access_rollback.sql` restores prior table/RLS
and sequence grants from captured metadata; this intentionally reopens the old
access and is only for a coordinated rollback. It was not run on production.
`checkout_ratings_rollback.sql` removes the two new routines after reverting their
callers but intentionally retains retry records. Separate receipt and harvest
rollback scripts are provided. Rollback does not reverse completed business events.

Historical stock discrepancies were not guessed or automatically corrected.
Stored accounting totals still need business reconciliation; explicit inventory
edits remain admin/staff operations. Existing account-deletion retention rules
remain unchanged except for cascading new internal retry rows. External consumers
of direct database access must migrate to authorized routes.

GCash checkout preserves the existing pending/checking state; there is no configured
PayMongo key in this workspace and no verified webhook implementation. Do not
present GCash selection as proof of payment. Email/OAuth/Cloudinary service behavior
was not exercised with real side effects. Existing dependency audit findings remain
outside these database fixes. This work is not a guarantee that the entire app has
passed a comprehensive penetration test.

## Post-report fix: announcement stock control

The products API now filters the boolean `products.is_active` column using a
boolean value. The announcement form shows the stock control and adds a positive
quantity through an authenticated admin/staff API; stock and its inventory log
are committed together by `add_product_stock`. The isolated PostgreSQL function
check and production build passed. The additive migration
`product_stock_adjustment_migration.sql` was applied successfully in Supabase SQL
Editor on 2026-10-18; the SQL Editor reported “Success. No rows returned,” which
is expected for this function/grant migration.
