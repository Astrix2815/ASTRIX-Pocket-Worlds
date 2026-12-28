# Nexus World Life Systems v1

Scope: code-only expansion for Nexus City living-world systems. The implementation is stacked on the Town Calendar work and does not alter artwork, the outer Player Save v7 schema, production data or current Farm v1 behavior. The social cadence follow-up adds a lossless inner Friend Adventure v4 migration and an optional NPC-chat daily stamp.

## Shared world time and realm profiles

The saved Nexus WorldClock remains the master simulated instant. Seven Universe Pack profiles project that instant through realm offsets and seasonal rules: Nexus City, Astral Garden, Urban Anomaly, Resonance Wilds, Industrial Enclave, Celestial Archive and Dreaming Frontier. These are deterministic projections, not seven independently persisted clocks.

The clock is used by event schedules, daily activity availability and the Worldseed Garden. UI progress resets by town date rather than the player's editable device date.

## Daily activities and progress

The shared catalogue contains 40 optional daily-life activities across social visits, errands, shops, home activities, photography, outfits, gardening, creature care, discoveries, crafting and Arcade socials. Availability can be gated by local time, weather and season; the selected daily set is deterministic for a world and town date.

The City HUD now records four concrete local progress goals from real gameplay events:
- Greet three distinct residents.
- Walk ten adjacent map steps.
- Visit two different shops.
- Collect three distinct discoverable objects after inventory persistence succeeds.

Progress is bounded, idempotent and stored locally per town date. It does not grant coins, items, friendship, AP or cloud rewards. Server-authoritative reward claims remain future work.

## Social interaction cadence

Resident gifts, conversation replies and shared hangouts use the same simulated UTC+7 town date as the World Clock:
- A resident can receive one gift per town day; Star Seeds and friendship are not consumed on a rejected repeat.
- Each resident has a deterministic favourite, neutral and disliked gift preference: favourites grant +2 friendship, neutral gifts +1, and disliked gifts cost the same seeds but do not reduce existing friendship or grant points.
- Listen, cheer and joke are each available once per resident per town day. The legacy lifetime reply-history map is preserved during migration rather than used as a permanent lock.
- Each of the six hangout types can grant its bounded rapport increase once per resident per town day. Shared-moment history remains available to NPC dialogue and relationship milestones.
- Friend Adventure's inner section migrates v1-v3 to v4 without changing the outer Player Save v7 version or resetting existing friendship, seeds, quest progress, gift totals or conversation history.
- NPC chat memories store an optional bounded daily hangout stamp. Old memories without the field remain valid.
- These are local Player Save progression rules, not server-authoritative online rewards. No coins, AP or external account rewards are granted by these client-side actions.

## Calendar, festivals and NPC attendance

The agenda combines weekly community gatherings, weather/season-dependent activities and four annual festivals. Each event has a stable identifier and town date. The annual Bloomlight, Starfall, Harvest and Snowglow programmes each contain optional steps and are integrated with the Town Calendar and six locales.

NPC event attendance is a deterministic schedule overlay. It filters residents by the event's district roster, keys them by stable resident IDs and routes attendees to that district's social/outing points. Outside an event, existing home/work routines remain in control. It does not rewrite resident IDs or persistent schedules.

## Worldseed Garden

The new Worldseed Garden opens from the Glasshouse Conservatory and Sunroom Garden House. It has six fixed plots, season-filtered starter seeds, planting, watering, growth stages, harvest and a private garden journal. Hybrid breeding requires parent species that the player has actually harvested and follows the canonical hybrid recipe registry.

Garden state is stored separately on the current device with strict validation and size limits. Harvests do not grant Pocket Inventory items or coins. Farm v1 and the old single-planter save contract remain unchanged; a lossless cloud migration is still required before this can become account-wide.

## Creator Studio

The Creator Gallery opens the Creator Studio. It currently supports:
- Private memory/shot notes tied to a world and scene.
- Short-clip storyboard metadata.
- Fashion lookbook metadata with outfit and pose IDs.

This is a private local metadata workspace. A memory note is not an image file, a storyboard is not a rendered video, and there is no external social upload, public sharing or cloud sync yet. Actual image capture/asset storage and preview rendering remain future work.

## Co-op activities

Six activity contracts cover festival parades, community gardening, photo expeditions, scavenger relays, Arcade parties and community cleanups. The current UI reuses the existing Central Lobby private invite protocol, allows up to eight participants and keeps voice optional.

The first invite in a public room is refused when other guests are present if changing the room to private would disconnect them. The current release slice is a meetup/lobby handoff only: shared objectives, synchronized activity progress, Durable Object co-op task state and co-op rewards are not implemented.

## ASTRIX Museum and Arcade links

Moon Archive opens the ownership-gated ASTRIX Curio Museum. The six Curio categories each have five pedestals. Only canonical Curios currently owned in the linked ASTRIX Bot account can be placed. Gallery placements are local-only and never mutate Bot inventory. Characters and Armaments stay outside this Curio-only Museum.

The Museum server bridge and least-privilege Neon identity grant are documented in docs/integrations/ASTRIX_MUSEUM_ARCADE_BRIDGE.md. It requires a reviewed Bot deployment and shared server-side secret before production sync can work. Public visitor profiles and cloud exhibit layout sync remain future work.

The Astral Arcade launcher links to the real ASTRIX Bot and /arcade command, showing its four canonical game keys and six difficulty tiers. It is not a browser game. The Python session engine, its game-specific actions, anti-repeat rules, AP caps and reward validation remain Discord-authoritative. Embedded browser session/action/result APIs are outstanding.

## Security and persistence boundaries

- Client-only activity progress, Garden, Creator Studio and gallery layouts do not grant account-wide rewards.
- No outer Player Save schema bump or database migration is made; bounded social ledgers use lossless inner-section migration within Player Save v7.
- No changes are made to Farm v1, ASTRIX Bot ownership, Bot AP, production Neon data, Cloudflare Durable Objects or deployment configuration.
- Museum snapshots are read-only and server-signature verified.
- Co-op invite credentials are created by the existing lobby server; no client-generated invite tokens are trusted.
- Voice remains optional and explicit.

## Implementation/validation status

The current feature branch includes the clock/season profiles, activity ledger and HUD, recurring events, district-aware NPC attendance, Worldseed Garden UI, Creator Studio metadata UI, Central Lobby meetup UI, Curio Museum UI and official Discord Arcade launcher.

Latest validation on the current Pocket Worlds head:
- TypeScript typecheck: passed.
- Frontend unit tests: passed.
- Pinned MODNet CPU inference: passed.
- Production frontend build: passed.
- Neon Function API and ordered migration tests: passed.
- Voice signaling tests: passed.
- Cloudflare protocol/config tests: passed; repository-root deploy-layout validation was still running at the time of this update.
- Desktop/mobile browser smoke tests and visual screenshot review were still running at the time of this update.

Do not merge or deploy until the complete latest CI run, desktop/mobile smoke tests and screenshot review have passed. The feature is still a draft and the remaining gaps above are explicit.
