# PBS BISU database defense guide

Prepared for the localhost thesis defense on **19 October 2026**. The latest implementation details and evidence are in the [database and localhost completion report](database-security-completion-report.md); this guide gives concise explanations for the panel.

## How to explain the database

> The system uses Supabase PostgreSQL. Separate tables represent accounts, student and faculty profiles, products, orders and their line items, reservations, services, and financial records. Primary and foreign keys connect the records. Constraints reject invalid values and duplicate transactions. Order lines and receipts keep historical price and customer snapshots so later profile or catalog changes do not rewrite past transactions.

**Why separate orders and order details?** One order can contain multiple products. The order header stores customer and payment information; each line stores its product, quantity, and price at checkout.

**Why separate users and student/faculty profiles?** Shared account details live in `users`; student or faculty attributes belong in their respective profile table. A unique user relationship links a profile to its account. The database does not enforce that each account can have only one profile type, so describe that as an application rule only if your workflow checks it.

**Is the database in third normal form?** Core entities and lookup values are separated to reduce update anomalies. Some legacy duplicate fields and stored transaction totals remain for compatibility and historical reporting. Describe it as a normalized core with deliberate transaction snapshots and legacy fields under review; do not claim a formal proof of full 3NF.

**How is overselling prevented?** Reservation and checkout database functions lock relevant product rows, validate available stock, and commit the transaction, stock changes, and inventory log together. Checkout also validates current prices and records a retry key so a repeated network submission does not create another order. Transaction behavior is covered by disposable PostgreSQL tests; a multi-connection load test has not been run.

**How are ratings protected?** The server identifies the signed-in account, checks ownership and transaction eligibility, enforces one target and a 1–5 integer score, and rejects duplicate ratings. The public review response omits email and transaction identifiers.

**How is access controlled?** All 28 public base tables have RLS enabled, and the final catalog snapshot shows no direct table grants to `anon` or `authenticated`. The application sends table requests through a server gateway that checks the app session and current database role, scopes customer rows, limits relations, and removes password fields. Privileged routines are restricted to `service_role`. Explain this as the controls implemented in this application; the work has not undergone a full independent penetration test.

**Why can ID numbers have gaps?** PostgreSQL sequences can advance when a transaction later rolls back. IDs provide unique references; they do not promise a gap-free history.

## Current verified structure

The live schema snapshot records **28 public base tables, 8 views, 43 foreign keys, and 88 indexes**. All 28 base tables have RLS enabled. Existing legacy role, issuer, order-name, and delivery-status fields remain because the application or historical records still depend on them or their use has not been conclusively ruled out. No business rows were removed during this work.

See [current schema snapshot](database-schema-current.json), [safe cleanup history](database-safe-cleanup-report.md), [ER diagrams](database-erd.md), and [data dictionary](database-data-dictionary.md). Older counts in earlier audit artifacts are historical snapshots; use the current schema snapshot for present-day counts.

## Honest limits to disclose

- A native Supabase provider backup could not be completed because Docker/Podman is unavailable. The application-data backup was restored and verified in a disposable in-memory database, but it does not include managed Auth state, Storage files, or Supabase provider configuration.
- No successful live business write, password-login round trip, real email delivery, GCash payment, or multi-connection load test was performed. Automated business-write tests used a disposable database; live probes were read-only or intentionally rejected.
- GCash is not proof of payment. No PayMongo key or verified webhook is configured in this workspace.
- Historical stock and accounting discrepancies were not guessed or rewritten. External consumers that directly query Supabase need to use the authorized application routes.
- The dependency audit reported findings in the overall dependency tree; broad package upgrades were not part of this database work.

Full implementation, test results, backup scope, and rollback details are in the [completion report](database-security-completion-report.md).

## Local defense startup

From PowerShell in the project directory:

```powershell
npm.cmd run build
npm.cmd run start -- --port 3100
```

Open **http://localhost:3100**. If port 3100 is already occupied, stop the older process with Ctrl+C first. Keep `.env.local` private and present; Supabase, OAuth, email, and hosted images still need internet access.

For a safe rehearsal, sign in with a test customer, place a small cash/pickup order, then inspect its line items and stock movement using the admin account. Test reservation rejection twice and verify stock changes once. Avoid deleting real customers or editing historical records during the defense.
