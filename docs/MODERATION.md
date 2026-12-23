# Player safety and moderation

## Player-facing safety

The active Neon Production Function is deployment #15. It supports opaque public account IDs, account-owned block/unblock, and report submission under the authenticated API:

- `GET /api/v1/moderation/identity`
- `GET|POST|DELETE /api/v1/moderation/blocks`
- `POST /api/v1/moderation/reports`

Public IDs have the form `pw_<32 lowercase hexadecimal characters>`. Raw Neon Auth JWT subjects are server-side identifiers only and must not be sent to other clients or returned by moderation endpoints. Report reasons are bounded to harassment, spam, inappropriate content, impersonation, cheating or other; report submissions are deduplicated and rate-limited.

## Moderator review queue

Merged PR #45 (merge commit `495ea24eafcc24bbe557d6a3ac5f5c65971954e0`) adds these source routes. They are in `main`, but are not yet served by Production `worldapi` #15:

- `GET /api/v1/moderation/admin/reports?status=pending&limit=25&offset=0`
- `PATCH /api/v1/moderation/admin/reports/{reportId}`

The queue uses the moderator's verified JWT subject and an explicit allowlist. It fails closed when the allowlist is missing or empty (`503 MODERATION_ADMIN_NOT_CONFIGURED`) and returns `403 MODERATOR_FORBIDDEN` to every authenticated account not on that allowlist. Reports are returned with opaque public IDs, never raw JWT subjects. The status flow permits `pending → reviewing/resolved/dismissed` and `reviewing → resolved/dismissed`. Each successful change writes a bounded moderator note and an audit row atomically.

**Do not commit moderator IDs, Neon Auth subjects, access tokens, or other credentials.** Set `MODERATOR_USER_IDS` as a Neon Function secret (comma-separated verified Neon Auth user subjects, maximum 20 entries; each entry 1–200 characters). Obtain the exact subject from the account's authenticated identity/session, not from a display name, email address, client-supplied value, or guessed ID. Keep the list as small as possible. A missing/incorrect value keeps the queue inaccessible, by design.

## Release state

- Migration `0005_player_safety.sql` and Neon Function deployment #15 are active in Production.
- PR #45 is merged and adds moderator queue code, tests and `0006_moderation_review.sql`; migration 0006 has only been applied to a disposable branch for schema/privilege/transaction verification. Production inspection confirms the audit table and review columns are still absent, and `worldapi` remains deployment #15.
- Before enabling review in Production: obtain explicit approval to apply migration 0006 to the exact Neon Production `main` branch; add the exact verified moderator subject(s) as a Neon Function secret; deploy the matching Function source; then verify a moderator can list/review while a non-moderator receives 403. Do not enable the admin UI or share report details before these checks pass.
- The append-only audit table stores internal moderator/account subjects for accountability. Restrict direct database access; do not expose audit rows to player APIs. Define an operational retention policy before public launch.
- PR #46 has merged private Lobby invitation ACL source and six-language UI (commit `24179517c57a25ae0679105094dea6c63e5abd1a`); its Cloudflare Production deployment and live cross-account invite/revoke tests remain unverified. Real-account block/report E2E and a staffed moderation process remain separate release gates.
