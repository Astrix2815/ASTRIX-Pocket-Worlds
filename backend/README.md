# Pocket Worlds cloud data model

This directory contains the first database migration for cross-device worlds and
community discovery. It is deliberately separate from the current browser-local
workspace store.

## Data model

- `pocket_worlds`: canonical world document, owner, visibility, and optimistic
  concurrency version. The current API permanently deletes owner-requested
  worlds; deletion cascades to membership, revisions and visit rows.
- `pocket_world_members`: explicit owner/editor/visitor grants. A public listing
  does not grant edit permission.
- `pocket_world_revisions`: immutable snapshots keyed by world and version.
- `pocket_world_visits`: reserved per-visitor aggregate visit metadata, not live
  presence. The current API does not yet expose visit analytics or write visits.

The world JSON is capped at 5 MiB to match the current client import/export
safety limit. The API must still validate the document with the same
versioned world/workspace validators before writing it.

## Required API transaction rules

1. Resolve the authenticated subject from a verified session/JWT. Never trust
   `owner_id`, `user_id`, or `created_by` supplied in a request body.
2. Create: insert the world, owner membership, and revision 1 in one transaction.
3. Update: require owner/editor membership and an `expectedVersion`; update with
   `WHERE id = $id AND version = $expectedVersion`, increment the version, and
   insert the matching immutable revision in the same transaction. Return a
   conflict (HTTP 409) when no row matches.
4. Discover: return only non-deleted `public` worlds in the public listing.
   Direct reads of `unlisted` worlds require a signed-in account and the UUID
   world ID; the UUID acts as the unlisted link token. Private worlds are
   owner/member only.
5. Visit: update the visitor aggregate with an upsert. Do not expose visitor
   identifiers in public responses.
6. Delete: the current API permanently deletes a world only for its owner;
   database cascades remove member, revision and visit rows. This is not a
   soft-delete or recovery-window workflow.

## Security boundary

This migration does not enable direct browser SQL access or permissive RLS.
All reads and writes must go through a trusted API that verifies authentication
and checks world membership on every request. Do not expose a database URL,
service key, or unrestricted database token to the browser.

## Current limitation

The local workspace and Player Save v2 still use browser storage. Cloud-world
CRUD/share/revision APIs are implemented separately, but account-bound profile
progress sync, signed character-asset uploads/downloads, collaborative world
editing and public visit analytics are not implemented. Production origins,
SMTP/email verification and a real signed-in account round-trip must be verified
before public launch. The local editor remains usable without network access.


## Account-owned Player Save sync

Migration `0004_player_saves.sql` adds `pocket_player_saves`, a separate
one-row-per-account store. It does not place player-owned profile, quest,
Storybook, NPC memory or inventory data inside a world document.

The authenticated Neon Function exposes `GET /api/player-save` and
`PUT /api/player-save`. The JWT subject is the only accepted owner identity.
The save document is limited to 512 KiB and uses a monotonically increasing
version with an account-scoped advisory lock; stale clients receive HTTP 409
instead of silently replacing a newer save.

Apply migration 0004 to the target Neon branch before deploying a Function
build that exposes this endpoint. The migration is included in source control;
it has not been applied to the production database by this code change.
