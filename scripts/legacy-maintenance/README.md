# Archived manual maintenance scripts

These nine scripts were moved here unchanged from `tmp/` and the root
`test-schema.js`. They are not used by application imports or package scripts.
The `.disabled` suffix excludes them from ordinary JavaScript discovery; it is
not a security boundary. Do not invoke them with Node.

They perform inserts, updates, deletes or schema changes, sometimes against
hardcoded IDs or old machine paths. Keep them for reference, not as a test suite.
Use `node --test tests/lifecycle-database.test.mjs` for isolated database tests.
Restoring a legacy script requires reviewing its target database and effects first.
