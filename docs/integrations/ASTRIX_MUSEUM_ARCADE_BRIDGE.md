# ASTRIX Museum + Astral Arcade integration

## Trust and ownership boundaries

ASTRIX Bot remains the source of truth for Curio ownership, Arcade gameplay state, AP, rewards and achievements. Pocket Worlds never edits Bot inventory or computes Bot rewards. The Pocket Worlds browser never receives the shared bridge credential or a Discord user ID supplied by the client.

The bridge uses two server-side steps:
1. Neon Managed Auth verifies the signed-in Pocket Worlds account.
2. The Neon Function resolves that account's Discord provider ID from `neon_auth.account`, then calls the HTTPS ASTRIX Bot API with the server-only `POCKET_WORLDS_BRIDGE_TOKEN` and trusted identity header.

## Curio Museum

### Owner collection and exhibition layout

- Bot endpoint: `GET /v1/pocket-worlds/museum/snapshot`.
- Pocket Worlds owner endpoint: `GET /api/pocket-worlds/museum/snapshot`.
- The Bot reads the player's canonical Museum completion data, filters the 30 stable Curio IDs and signs a bounded snapshot using HMAC-SHA256.
- The Neon Function verifies the Bot signature before returning the snapshot to the browser. The owner UI only exhibits canonical Curios in their matching one of six galleries (five pedestals each).
- Characters and Armaments remain in the Multiverse Index; they are not mixed into this Curio-only Museum.
- Gallery layout is stored in the account-bound Player Save v8 `worldSystems.museumGalleryLayouts` section. Cross-device transfer uses the existing explicit Player Save cloud upload/download flow; it is not background auto-sync.
- Refresh reconciles placements against the current signed ownership snapshot. A Curio no longer owned is removed from the display layout only; Bot inventory is never changed.

### Public visitor links

Pocket Worlds PR #157 adds the read-only public visitor and account-unlink lifecycle: 

- Owner endpoint: `POST /api/pocket-worlds/museum/share` creates a share from selected gallery/pedestal placements after current signed Curio ownership is rechecked.
- `GET /api/pocket-worlds/museum/shares` lists the owner's links; `DELETE /api/pocket-worlds/museum/shares/{shareId}` revokes one link; `POST /api/pocket-worlds/museum/shares/revoke-all` revokes all links for the signed-in owner.
- Visitor endpoint: `GET /api/pocket-worlds/museum/visitor` with `Authorization: Bearer <token>`. It is read-only and requires no Pocket Worlds login; the 256-bit bearer token is returned once to the owner and only its SHA-256 hash is stored. The share token travels in the URL fragment (`#museum-share=...`) and is removed from browser history after the visitor fetch.
- Links expire after seven days. The owner can hold at most five active links. Revoked/expired tokens return not-found and responses are `no-store`. Creation takes an owner-scoped database advisory lock so concurrent requests cannot exceed the active-link limit.
- Public snapshots contain only selected canonical Curios and their pedestal positions, not the owner's Discord ID, Neon account ID, full collection or Player Save.
- The unlink flow revokes all public Museum links before removing the Discord provider. It requires another non-Discord sign-in provider so the user does not lose access to Pocket Worlds. If link revocation fails, unlinking is stopped.

### Bot snapshot endpoint

ASTRIX Bot PR #482 adds `GET /v1/pocket-worlds/museum/snapshot`. It:
- Requires a private `POCKET_WORLDS_BRIDGE_TOKEN` of at least 32 characters.
- Accepts Discord identity only from the trusted server-to-server header. Browser-supplied identity is never used as proof.
- Loads Museum completion data read-only, filters against the canonical Curio archive, returns at most 30 Curios and signs the payload.
- Pseudonymizes the account link ID with HMAC; no OAuth token is returned to Pocket Worlds.

## Astral Arcade browser sessions

Pocket Worlds PR #157 now includes the embedded browser adapter and launcher. It does not create a second game engine:

- `POST /api/pocket-worlds/arcade/session` starts a canonical game/difficulty run; `GET` on the same route resumes the current Bot session.
- `POST /api/pocket-worlds/arcade/action` forwards a validated control or form submission.
- The Neon Function resolves the linked Discord provider ID server-side and proxies to the Bot's HTTPS routes:
  - `POST /v1/pocket-worlds/arcade/session`
  - `GET /v1/pocket-worlds/arcade/session`
  - `POST /v1/pocket-worlds/arcade/action`
- The Bot adapter rebuilds/resumes the existing `ArcadeSessionView` from the Bot checkpoint and invokes the existing game-specific view/modal callbacks. It does not accept a client-supplied score, completed-stage count or Discord identity.
- The canonical game keys remain `memory`, `cipher`, `expedition`, `raid`; difficulty tiers remain `initiate`, `adept`, `expert`, `master`, `nightmare`, `impossible`.
- Neon Function request bodies are capped at 64 KiB and upstream responses at 256 KiB; the upstream URL must use HTTPS, redirects are rejected, and responses are `no-store`.
- The Bot's gameplay checkpoint is persisted through its existing save path. A currently open Discord-style modal is held in Bot process memory; after a Bot restart the player may need to reopen that form from the resumed encounter.
- Pocket Worlds renders the Bot result but does not calculate scores, grant AP or mint items. The Python Bot engine remains authoritative for encounter validation, anti-repeat rules, progression and reward eligibility.

## Required deployment and migration steps (not performed)

Before production use:

1. Merge/release the ASTRIX Bot PR #482 and deploy the Bot web adapter.
2. Set the same high-entropy `POCKET_WORLDS_BRIDGE_TOKEN` only in the Bot runtime and Pocket Worlds Neon Function runtime.
3. Set `ASTRIX_BOT_INTERNAL_URL` on the Neon Function to the Bot's private/HTTPS base URL.
4. Apply migrations `0008_astrix_museum_identity.sql` and `0009_museum_public_shares.sql` through the reviewed Neon release procedure. Migration 0008 grants only `accountId`, `providerId` and `userId`; migration 0009 creates the bounded, owner-scoped share table. CI's migration verifier checks file order/transaction/grant shape; it does not apply SQL to production.
5. Configure the Pocket Worlds production auth/API URLs and allowed origins, then run authenticated end-to-end checks for owner snapshot, visitor create/revoke/expiry, Arcade create/resume/action, and unlink recovery.

No production secrets were changed, no production Neon migration was applied, and no Bot or Pocket Worlds deployment was performed as part of this PR work.

## Validation status

The feature code and unit/integration tests are in draft PR #157 (Pocket Worlds) and draft PR #482 (ASTRIX Bot). Do not treat a green unit/API job as production readiness: the latest complete desktop/mobile smoke tests, screenshot review, reviewed migrations and deployment checks are still required.
