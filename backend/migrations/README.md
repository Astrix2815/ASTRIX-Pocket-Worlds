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


## Nexus AI task storage (0007)

Migration `0007_nexus_ai_tasks.sql` adds the durable, owner-scoped Nexus AI job
table and a dedicated `nexus_ai_worker` NOLOGIN role. The role can access only
the task table. After the migration is reviewed and applied, set a unique
password for the role through the Neon SQL editor and configure the pooled
connection string as `NEXUS_AI_DATABASE_URL` on the separate Railway Nexus AI
Gateway service. Do not use the database owner URL in the Gateway.


## Nexus AI task storage (0007)

Migration `0007_nexus_ai_tasks.sql` adds the durable, owner-scoped Nexus AI job
table and a dedicated `nexus_ai_worker` NOLOGIN role. The role can access only
the task table. After the migration is reviewed and applied, set a unique
password for the role through the Neon SQL editor and configure the pooled
connection string as `NEXUS_AI_DATABASE_URL` on the separate Railway Nexus AI
Gateway service. Do not use the database owner URL in the Gateway.
