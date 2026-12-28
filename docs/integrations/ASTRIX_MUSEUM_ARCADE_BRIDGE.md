# ASTRIX Museum + Astral Arcade integration

## Goal

Pocket Worlds becomes a physical, social home for a player's existing ASTRIX collection and Arcade activity. ASTRIX Bot remains the system of record. Pocket Worlds does not mint, clone, or infer ownership.

## Verified source facts

Inspected `Astrix2815/ASTRIX` `main`:
- `museum/catalog.py` defines the original Curio Archive, stable `CUR-001` through `CUR-030` identities, descriptions and artwork resolution.
- The catalog registry also contains Characters, Armaments and game relic sets for HSR, GI, WUWA, ZZZ and AE.
- The Museum's original Curio archive is a distinct category; it must not be confused with game relic sets.
- `museum/activities.py` provides Discord UI flows; `museum/arcade_session.py` owns deterministic encounter/session logic; `museum/arcade_progression.py` owns AP, stats, achievements and seasonal progression.
- The four canonical Arcade game keys are `memory`, `cipher`, `expedition` and `raid`. The six canonical difficulty tiers are initiate, adept, expert, master, nightmare and impossible.

## Museum experience

### First release: Curio Museum

1. Player links ASTRIX account through a one-time Discord OAuth authorization and explicit account confirmation.
2. Pocket Worlds requests a signed, read-only snapshot from the ASTRIX bridge.
3. The snapshot contains only the linked account's owned Curios, canonical IDs, quantity, catalogue revision and snapshot ID.
4. A player chooses an owned Curio and places it on a pedestal in a room. Placement references the stable `ASTRIX:CUR-###` ID and snapshot ID.
5. Visitors see public display metadata, never private ownership history or Discord account identifiers.
6. Removing an exhibit only removes the placement; it never removes the Curio from the ASTRIX Bot inventory.

Characters, armaments and game relic sets stay in the shared Index in release one. A later explicitly named gallery can display those kinds without silently mixing them into the Curio archive.

### Required server endpoints (not yet present in the ASTRIX Bot repository)

- `GET /v1/integrations/pocket-worlds/link/start`: create a short-lived, single-use link challenge.
- `GET /v1/integrations/pocket-worlds/link/callback`: validate Discord OAuth state, PKCE and explicit account consent; issue a revocable, audience-bound token.
- `GET /v1/museum/snapshot`: return the signed, bounded owned-Curio snapshot for the authenticated linked account.
- `GET /v1/museum/catalog`: return catalogue revision and public item metadata.
- `POST /v1/integrations/pocket-worlds/unlink`: revoke the link and refresh tokens.

The Bot currently exposes its Museum through Discord commands/views and local catalogue/storage modules; the repository inspection did not find these HTTP bridge routes. A draft Bot-side implementation is now proposed in ASTRIX PR #482. It is not merged or deployed, so the Pocket Worlds adapter deliberately does not claim that a live link already exists. The next Bot-side PR must implement the routes against the actual player storage and verify identity using Discord OAuth. Never accept a Discord user ID supplied by the browser as proof of identity.

## Astral Arcade experience

The in-world arcade hall uses the same game identities and difficulty vocabulary as ASTRIX Bot:
- Memory / Astral Paradox
- Cipher / Astral Cipher
- Expedition / Geode Fracture Protocol
- Raid / Astral Raid

A session launch includes player identity, venue, world, locale, game, difficulty and an idempotency key. The server returns the canonical session; the server validates answers, encounter order, score and result. A signed result receipt is accepted once. The bot remains authoritative for AP, achievements, seasonal rewards and leaderboard stats.

### Required Arcade service endpoints (not yet present)

- `POST /v1/arcade/sessions`: create or resume an idempotent canonical session.
- `POST /v1/arcade/sessions/{id}/actions`: submit an answer/action; server validates against the current encounter.
- `POST /v1/arcade/sessions/{id}/complete`: finalize once and issue a signed receipt.
- `POST /v1/arcade/results/claim`: idempotently apply the result to the linked Bot account. The receipt ID must be unique and the Bot owns the AP/reward grant.

The existing Python Arcade engine is not directly executable in the browser. Do not port only its UI or approximate its answer/scoring rules. The production bridge should host/reuse the Python session engine on the Bot service, then expose the narrow authenticated API above. A later JS port is acceptable only with parity fixtures generated from the Python engine and cross-runtime test vectors.

## Security and data ownership

- OAuth state, PKCE, short expiry, audience binding, revocation and explicit consent are mandatory.
- Tokens live only in secure server-side storage or an HttpOnly Secure SameSite cookie. Never put Discord tokens or Bot API secrets in localStorage, the player save or frontend bundle.
- Snapshot signatures are verified server-side. Client schema checks are defense in depth only.
- Ownership snapshots are read-only. The game save stores exhibit placements, not a second inventory.
- A stale snapshot can display the last known exhibit but cannot authorize new placement after the link expires.
- Every Arcade launch/action/claim has an idempotency key. The Bot's existing progression code is the only reward authority.
- Public visitor views expose only chosen exhibits and public display names.
- Unlinking revokes the connection but preserves Pocket Worlds room layout as empty display slots.

## Implementation status

Implemented in the Pocket Worlds feature branch:
- Curio identity mirror for the 30 original ASTRIX Curios. It contains no ownership information.
- Bounded snapshot parser, ownership-gated exhibit placement and Curio-only gallery selector.
- Four-game / six-tier Arcade launch contract, signed result receipt parser and idempotency-key helper.
- Multi-plot Worldseed Garden simulation, seasonal planting, watering, growth stages and hybrid recipes.
- Deterministic NPC attendance overlays for active recurring events.

Not yet implemented / blocked on the Bot-side authenticated service:
- Complete Pocket Worlds account-link consent and callback flow. The ASTRIX website proxy exists in draft PR #482, but Pocket Worlds still needs its own safe link UX / backend session handoff.
- Live Museum sync in Pocket Worlds. The Bot endpoint and website proxy are proposed in draft PR #482 and require review, CI, deployment configuration and end-to-end testing.
- Live Arcade session/action/result endpoints backed by `museum/arcade_session.py`.
- Cross-service result claim into `museum/arcade_progression.py`.

Do not deploy a fake/demo link as production integration. Keep the feature visibly "Connect ASTRIX" until the authenticated service is available.
