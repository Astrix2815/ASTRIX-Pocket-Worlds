# Player safety and moderation

## Player-facing safety

The active Neon Production Function is deployment #15. It supports opaque public account IDs, account-owned block/unblock, and report submission under the authenticated API:

- `GET /api/v1/moderation/identity`
- `GET|POST|DELETE /api/v1/moderation/blocks`
- `POST /api/v1/moderation/reports`

Public IDs have the form `pw_<32 lowercase hexadecimal characters>`. Raw Neon Auth JWT subjects are server-side identifiers only and must not be sent to other clients or returned by moderation endpoints. Report reasons are bounded to harassment, spam, inappropriate content, impersonation, cheating or other; report submissions are deduplicated and rate-limited.

## Moderator review queue

PR #45 adds these source routes:

- `GET /api/v1/moderation/admin/reports?status=pending&limit=25&offset=0`
- `PATCH /api/v1/moderation/admin/reports/{reportId}`

The queue uses the moderator's verified JWT subject and an explicit allowlist. It fails closed when the allowlist is missing or empty (`503 MODERATION_ADMIN_NOT_CONFIGURED`) and returns `403 MODERATOR_FORBIDDEN` to every authenticated account not on that allowlist. Reports are returned with opaque public IDs, never raw JWT subjects. The status flow permits `pending → reviewing/resolved/dismissed` and `reviewing → resolved/dismissed`. Each successful change writes a bounded moderator note and an audit row atomically.

**Do not commit moderator IDs, Neon Auth subjects, access tokens, or other credentials.** Set `MODERATOR_USER_IDS` as a Neon Function secret (comma-separated verified Neon Auth user subjects, maximum 20 entries; each entry 1–200 characters). Obtain the exact subject from the account's authenticated identity/session, not from a display name, email address, client-supplied value, or guessed ID. Keep the list as small as possible. A missing/incorrect value keeps the queue inaccessible, by design.

## Release state

- Migration `0005_player_safety.sql` and Neon Function deployment #15 are active in Production.
- PR #45 adds moderator queue code, tests and `0006_moderation_review.sql`; it is not merged and its migration has only been applied to a disposable branch for schema/privilege/transaction verification.
- Before enabling review in Production: merge after all CI checks pass; apply migration 0006 to Neon Production with explicit approval; add the exact moderator subject(s) as a Neon Function secret; deploy a matching Function version; then check a moderator account can list/review while a non-moderator receives 403. Do not enable the admin UI or share report details before these checks pass.
- The append-only audit table stores internal moderator/account subjects for accountability. Restrict direct database access; do not expose audit rows to player APIs. Define an operational retention policy before public launch.
- Private Lobby invitation ACLs, real-account block/report E2E and a staffed moderation process remain separate release gates.
