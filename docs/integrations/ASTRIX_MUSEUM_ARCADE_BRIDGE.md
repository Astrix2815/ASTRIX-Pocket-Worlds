# ASTRIX Museum + Astral Arcade integration

## Ownership boundary

ASTRIX Bot remains the system of record for Curio ownership, Arcade sessions, AP, rewards and achievements. Pocket Worlds stores only its own exhibit layout and launcher preferences. It never infers Bot ownership or writes to Bot inventory.

## Verified source contracts

- ASTRIX museum/catalog.py owns the original Curio archive with stable IDs CUR-001 through CUR-030.
- ASTRIX museum/arcade_session.py, museum/activities.py and museum/arcade_discord.py contain the existing session, gameplay and result flows.
- Canonical Arcade game keys are memory, cipher, expedition, raid; difficulty tiers are initiate, adept, expert, master, nightmare, impossible.

## Curio Museum

### Current implementation in Pocket Worlds PR #145

1. Moon Archive opens the Curio Museum interface.
2. The player signs in to Pocket Worlds using Neon Managed Auth and links their Discord provider identity via Neon Auth social-account linking.
3. The Pocket Worlds Neon Function verifies the Managed Auth JWT, resolves the provider account ID from neon_auth.account, and calls the Bot endpoint server-to-server.
4. The Bot returns a signed, read-only snapshot of the player's completed Curios. The Neon Function verifies HMAC before returning it to the browser.
5. The UI shows six canonical galleries (one per Curio category), five pedestals each. Only currently owned Curios of the matching category can be placed.
6. The placement layout is local to Pocket Worlds and keyed by the pseudonymous account link ID. Refresh removes placements for Curios no longer owned; changing account resets the previous layout.
7. Removing an exhibit changes only the Pocket Worlds layout; ASTRIX inventory is untouched.

Characters and Armaments are not displayed in this Museum. They remain in their existing Index/collection flows. Public visitor views and shared public display profiles are not yet implemented.

### Bot endpoint

GET /v1/pocket-worlds/museum/snapshot is added in ASTRIX PR #482. It:
- Requires a private POCKET_WORLDS_BRIDGE_TOKEN of at least 32 characters.
- Accepts the Discord user ID only through the trusted server-to-server header from Pocket Worlds; a browser header is never trusted.
- Loads the actual Museum player snapshot read-only.
- Filters against the canonical Curio registry and completed collection.
- Returns at most 30 Curios with stable IDs, category, catalogue revision and snapshot ID.
- Signs the canonical payload with HMAC-SHA256 and pseudonymizes the account ID with HMAC.

Bot PR #482 adds direct unit tests for ownership filtering, canonical categories, signatures, mutation detection and pseudonymous account identity.

### Required server configuration (not performed)

Set the same high-entropy POCKET_WORLDS_BRIDGE_TOKEN only on:
- ASTRIX Bot runtime.
- Pocket Worlds Neon Function runtime.

Set ASTRIX_BOT_INTERNAL_URL on the Pocket Worlds Neon Function to the HTTPS/private Bot service base URL. Never expose the shared token to browser code.

Migration 0008_astrix_museum_identity.sql grants the restricted API role read access only to accountId, providerId and userId on neon_auth.account. It deliberately grants no access to OAuth access/refresh tokens. It was validated on a temporary Neon branch and the temporary branch was discarded. Production main was not migrated.

## Astral Arcade

### Current Pocket Worlds integration

The Central Lobby includes an Astral Arcade launcher with four canonical game choices and six difficulty tiers. It links to the real ASTRIX Bot profile and provides the /arcade command. Users select the same game/difficulty in Discord.

This is an honest handoff, not an embedded game: no Pocket Worlds browser session, score or reward is created. The existing Python Arcade engine, game-specific interactions, anti-repeat rules, daily AP limits and reward/progression validation remain authoritative in Discord.

### Future embedded-session service (not implemented)

A browser-native Arcade experience would require a narrow server API that adapts the actual Python engine and its game-specific actions:
- Create/resume a signed, idempotent session tied to a verified Discord account.
- Expose each game's complete mechanics (investigation, simulation, cipher actions, raid tactics) without allowing client-authoritative progress.
- Persist authoritative checkpoints and validate encounter order server-side.
- Finalize once and issue a signed receipt.
- Claim the result idempotently through existing ASTRIX progression/reward logic.

A generic answer-submit endpoint or client-supplied score would discard the existing mechanics and is explicitly not accepted as an implementation. No such API is included in PR #482 yet.

## Privacy and safety

- Neon Managed Auth identifies the signed-in Pocket Worlds account; Discord identity is resolved from Neon Auth server-side. Never accept a Discord user ID supplied by browser code as proof of identity.
- Bot and Pocket Worlds bridge credentials stay server-side. Snapshots are signature-verified before browser use.
- Museum ownership is read-only and does not clone inventory.
- Gallery layouts are local-only for this first slice; public visitor profiles and cloud persistence are future work.
- Arcade rewards and AP remain Bot-authoritative. The Pocket Worlds launcher never grants rewards.

## Status

**Implemented in draft PR #145 / #482**
- Signed Curio-only Bot snapshot, HMAC verification, Neon identity resolution and least-privilege migration.
- Moon Archive UI with ownership-aware galleries and local placements.
- Real Discord Arcade handoff with canonical game/difficulty vocabulary.
- Server and client-side tests for snapshot parsing, signatures and gallery ownership.

**Not yet complete**
- Configure and end-to-end verify the production bridge secrets, then apply migration through reviewed release steps.
- Public visitor Museum view, cross-device placement sync and unlink/revoke UX.
- Embedded Arcade browser sessions/actions/result claims backed by the Python engine.
- No merge or deployment has been performed.
