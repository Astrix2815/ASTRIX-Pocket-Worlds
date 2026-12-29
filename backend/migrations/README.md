# Database migrations

SQL migrations are append-only, sequential files named NNNN_lowercase_description.sql.
Every file must contain one explicit transaction envelope:

```sql
BEGIN;
-- schema changes
COMMIT;
```

## Validation

Run the read-only verifier before opening a PR:

```sh
node backend/migrations/verify.mjs
```

CI runs this verifier and its negative tests on every change. It checks filenames,
contiguous sequence numbers and transaction envelopes. It does not connect to
Neon or apply SQL.

## Applying a production migration

Production schema changes require a separately reviewed, explicit operation:

1. Review the complete SQL diff and confirm the change is additive or has a documented rollback/recovery plan.
2. Create/prepare a Neon branch or snapshot and inspect the proposed migration there.
3. Apply to a disposable branch first; verify the schema and application role permissions.
4. Apply to the production branch only after the feature PR and CI are green.
5. Run the migration-specific read-only checks, then deploy the matching Function version.
6. Record the production branch, migration filename, verification results and Function deployment in the release checklist.

Never put Neon API keys or database URLs in frontend variables, commits or logs.
Do not automatically run production migrations from a pull_request or push
workflow. The verifier is intentionally non-destructive; production apply remains
an explicit release action.


## ASTRIX Museum identity lookup (0008)

Migration `0008_astrix_museum_identity.sql` grants the restricted API role access only to the `neon_auth.account` schema and the three columns needed to resolve an already-authenticated Discord identity (`userId`, `providerId`, `accountId`). It deliberately does not grant table-wide reads of OAuth access tokens or refresh tokens. The migration is additive and must be applied through the reviewed Neon migration procedure above; the PR does not apply it to production.

## ASTRIX Museum public shares (0009)

Migration `0009_astrix_museum_public_shares.sql` creates one replaceable share capability per cloud Player Save owner. Only a SHA-256 token hash is stored; the raw 256-bit token is returned once when the owner creates a link. The owner can revoke the link by deleting the row, and each link expires after 30 days. The table is scoped to the Pocket Worlds API role and cascades with the owner Player Save. Migration verification remains static and does not apply SQL to production.
