# ASTRIX Museum + Astral Arcade integration

## Ownership and trust boundaries

ASTRIX Bot remains the system of record for Curio ownership, Arcade sessions, scores, AP, rewards and achievements. Pocket Worlds stores only its own Museum display layout, cloud Player Save copy and embedded-game presentation state. It never infers Bot ownership or writes to Bot inventory.

Pocket Worlds authenticates the user through Neon Managed Auth. The Neon Function resolves the linked Discord provider ID from `neon_auth.account`; it never accepts a browser-supplied Discord ID as proof of identity. The shared `POCKET_WORLDS_BRIDGE_TOKEN` is used only server-to-server and is never exposed to browser code.

## Curio Museum

### Owner experience

The owner Museum contains six canonical Curio galleries, with five pedestals per gallery. Only first-party ASTRIX Curios from the signed Bot snapshot can be placed in the matching gallery. Characters and Armaments remain in the Multiverse Index.

The Bot endpoint `GET /v1/pocket-worlds/museum/snapshot` returns a read-only, bounded snapshot of completed Curios. It contains stable Curio IDs, canonical categories, a catalogue revision, a pseudonymous account-link ID and an HMAC-SHA256 signature. The Pocket Worlds Neon Function verifies the signature before returning the snapshot to the browser.

Museum placement state is stored in `worldSystems.museumGalleryLayouts` inside Player Save v8. It participates in the existing cloud Player Save upload/download and optimistic-version conflict handling; it is not background live sync. Before publishing a visitor link, the owner must have synced the current Player Save and matching Museum layout to cloud storage.

On every owner refresh and public visitor request, the service obtains a fresh signed ownership snapshot from ASTRIX Bot and reconciles placements against still-owned Curios. Changing or unlinking the Discord identity prevents the old account's collection from being shown as the newly linked user's collection.

### Public visitor links

The authenticated owner can create or revoke one public share capability for their cloud Player Save. A generated link contains a 256-bit random token; only its SHA-256 hash is stored in `public.pocket_museum_public_shares`. The raw token is returned once to the owner. The capability expires after 30 days, can be replaced by creating a new link, and can be revoked immediately.

The unauthenticated visitor endpoint returns only the six gallery definitions and Curios that are both currently owned and placed on the shared layout. It does not return the owner's Neon subject, Discord ID, account-link ID, unplaced collection, Player Save, economy or other account data. It uses `Cache-Control: no-store`.

Unlinking Discord from the owner UI first revokes the public share and then unlinks the Discord provider identity. The Pocket Worlds Player Save is retained. If unlink fails, the UI reports the error rather than claiming that the operation completed.

### Required database migrations

- `0008_astrix_museum_identity.sql` grants the restricted API role read access only to `accountId`, `providerId` and `userId` on `neon_auth.account`; it does not grant table-wide access to OAuth tokens.
- `0009_astrix_museum_public_shares.sql` creates the owner-scoped public-share capability table and stores only token hashes.

Migration verification in CI is static and non-destructive. Neither migration has been applied to production by this work. Production migration application and Neon Function deployment require a separately reviewed release operation.

## Astral Arcade

### Embedded browser adapter

Pocket Worlds now has an embedded Arcade launcher and session UI for the four canonical game keys (`memory`, `cipher`, `expedition`, `raid`) and six difficulty tiers (`initiate`, `adept`, `expert`, `master`, `nightmare`, `impossible`).

The browser calls the authenticated Pocket Worlds Neon Function:
- `POST /api/pocket-worlds/arcade/session` creates a session.
- `GET /api/pocket-worlds/arcade/session` resumes the current session.
- `POST /api/pocket-worlds/arcade/action` submits an existing control or modal action.

The Neon Function verifies the Managed Auth JWT, resolves the Discord provider ID server-side, then calls the private ASTRIX Bot endpoints. The Bot adapter reuses the existing Python `ArcadeSessionView`, game-specific controls, modal callbacks, checkpoints and resume logic. This is an adapter over the canonical engine, not a second browser-side game engine.

The browser cannot submit an owner ID, arbitrary score, reward, AP amount, checkpoint or trusted result. The Bot validates the active run, control IDs, select options, modal schema, encounter progression, scoring, reward eligibility and progression using its existing game logic. Multiplayer Arcade remains unavailable unless a game explicitly supports it.

### Operational requirements

Set the same high-entropy `POCKET_WORLDS_BRIDGE_TOKEN` (minimum 32 characters) only on the ASTRIX Bot service and Pocket Worlds Neon Function runtime. Set `ASTRIX_BOT_INTERNAL_URL` on the Pocket Worlds Neon Function to the HTTPS/private Bot service base URL.

The Bot HTTP adapter requires the Bot to be ready and uses the authenticated bridge header. No deployment or secret configuration was performed as part of these branch changes.

## Tests and release boundaries

Pocket Worlds CI covers the Neon Function routes, HMAC verification, public-share token storage/revocation, migration ordering, Player Save v8 validation, Cloudflare Durable Objects, voice signaling, typecheck, unit tests, MODNet inference, production build and desktop/mobile browser smoke tests.

ASTRIX Bot CI covers Python compile/tests, the Museum snapshot signing and ownership filtering, Arcade adapter authorization/route registration, and the existing engine benchmarks.

The code changes remain in Draft PRs. They have not been merged to `main`, production migrations have not been applied, bridge secrets have not been configured in production and no production deploy is claimed here.
