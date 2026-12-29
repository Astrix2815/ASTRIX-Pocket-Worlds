# Nexus World Life Systems v1

Scope: code-only expansion for Nexus City living-world systems. The implementation is stacked on the Town Calendar work and does not alter artwork, production data or current Farm v1 behavior. Player Save v8 adds a lossless, versioned `worldSystems` section; Friend Adventure v4 and NPC daily-hangout stamps are preserved inside that unified save.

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

Progress is bounded, idempotent and keyed by the saved simulated town date. It is persisted in the Player Save v8 `worldSystems` section and follows the existing explicit user-controlled cloud upload/download flow. It does not grant coins, items, friendship, AP or account-wide rewards. Server-authoritative reward claims remain future work.

## Social interaction cadence

Resident gifts, conversation replies and shared hangouts use the same simulated UTC+7 town date as the World Clock:
- A resident can receive one gift per town day; a rejected repeat does not spend Star Seeds or friendship.
- Deterministic favourite, neutral and disliked gift preferences grant +2, +1 or +0 friendship respectively. Disliked gifts do not reduce existing friendship.
- Listen, cheer and joke are each available once per resident per town day. Legacy reply history is preserved but is no longer a permanent lifetime lock.
- Each of the six hangout types can grant its bounded rapport increase once per resident per town day. NPC chat stores a bounded daily stamp while preserving existing shared-moment history.
- Friend Adventure's inner schema migrates v1-v3 to v4 without changing the outer Player Save version or resetting friendship, seeds, quest progress, gift totals or conversation history.
- These are client-side progression rules, not server-authoritative online rewards. No coins, AP or external account rewards are minted.

## Calendar, festivals and NPC attendance

The agenda combines weekly community gatherings, weather/season-dependent activities and four annual festivals. Each event has a stable identifier and town date. The annual Bloomlight, Starfall, Harvest and Snowglow programmes each contain optional steps and are integrated with the Town Calendar and six locales.

NPC event attendance is a deterministic schedule overlay. It filters residents by the event's district roster, keys them by stable resident IDs and routes attendees to that district's social/outing points. Outside an event, existing home/work routines remain in control. It does not rewrite resident IDs or persistent schedules.

## Worldseed Garden

The new Worldseed Garden opens from the Glasshouse Conservatory and Sunroom Garden House. It has six fixed plots, season-filtered starter seeds, planting, watering, growth stages, harvest and a private garden journal. Hybrid breeding requires parent species that the player has actually harvested and follows the canonical hybrid recipe registry.

Garden state is stored in Player Save v8 with strict six-plot/species/timestamp/hybrid-lineage validation and bounded journal limits. The former standalone Garden v1 record is imported losslessly only when the unified Garden is empty, including the starter-species unlock state. A conflicting local Garden is kept as a recovery copy instead of being deleted by a later save. The Garden follows the existing explicit cloud upload/download flow. Harvests do not grant Pocket Inventory items or coins. Farm v1 and its original planter save contract remain separate and unchanged.

## Creator Studio

The Creator Gallery opens the Creator Studio. It currently supports:
- Private memory/shot notes tied to a world and scene.
- Short-clip storyboard metadata.
- Fashion lookbook metadata with outfit and pose IDs.

This is a private metadata workspace stored in Player Save v8 and included in the existing explicit cloud upload/download flow. Legacy standalone Creator Studio records are imported when the v8 section is empty. A memory note is not an image file, a storyboard is not a rendered video, and there is no external social upload or public sharing. Actual image capture/asset storage and preview rendering remain future work.

## Co-op activities

Six activity contracts cover festival parades, community gardening, photo expeditions, scavenger relays, Arcade parties and community cleanups. The current UI reuses the existing Central Lobby private invite protocol, allows up to eight participants and keeps voice optional.

The first invite in a public room is refused when other guests are present if changing the room to private would disconnect them. Shared sessions now use authenticated Durable Object room state: a host starts one of six activities, participants explicitly join and mark themselves ready, and three activity-specific team check-ins synchronize to every connected player. Each check-in requires two distinct signed-in accounts, duplicate check-ins are idempotent, and sessions are limited to eight participants with a six-hour logical expiry. These are self-reported coordination check-ins, not proof of in-game actions. They grant no AP, items, coins or rewards, and no economy or inventory APIs are called.

## ASTRIX Museum and Arcade links

Moon Archive opens the ownership-gated ASTRIX Curio Museum. The six Curio categories each have five pedestals. Only canonical Curios currently owned in the linked ASTRIX Bot account can be placed. Gallery placements are stored as account-bound layouts in Player Save v8 and follow its explicit cloud upload/download flow; ownership is rechecked against a fresh signed snapshot before rendering. They never mutate Bot inventory. Characters and Armaments stay outside this Curio-only Museum.

The Museum server bridge, public visitor links and unlink/revoke flow are implemented in draft PR #156 and documented in docs/integrations/ASTRIX_MUSEUM_ARCADE_BRIDGE.md. Owners can create read-only visitor links from selected Curios; links contain only selected Curios and pedestal positions, expire after seven days, allow at most five active links per owner and can be revoked individually or together. Layout itself is saved in Player Save v8 and transferred between devices through the existing explicit cloud upload/download flow (not automatic background sync). The Bot snapshot remains signed and ownership is rechecked before sharing.

The Astral Arcade launcher now opens a browser session backed by the canonical ASTRIX Python engine. Neon Managed Auth identifies the Pocket Worlds user; the Neon Function resolves the linked Discord provider ID and proxies create/resume/action requests to the Bot's web adapter. The Bot resumes its own checkpoint and invokes existing game-specific view/modal callbacks. Pocket Worlds never accepts a client score or grants rewards. A pending modal is held in the Bot process and may need to be reopened after a Bot restart. Production still requires the Bot release, shared server-only token, private HTTPS Bot URL and reviewed Neon migrations.

## Security and persistence boundaries

- Daily progress, Garden, Creator Studio metadata and Museum layouts are part of Player Save v8 and use the existing explicit cloud sync; they do not grant account-wide rewards.
- Player Save v8 adds a bounded `worldSystems` envelope and losslessly migrates v7 plus legacy standalone Garden, Daily Life and Creator Studio records when their unified sections are empty.
- No changes are made to Farm v1, ASTRIX Bot ownership, Bot AP, production Neon data, or deployment configuration. Cloudflare Durable Object code now stores only the bounded, six-hour co-op session/check-in state for its existing room.
- Museum snapshots are read-only and server-signature verified.
- Co-op invite credentials are created by the existing lobby server; no client-generated invite tokens are trusted.
- Co-op participation and check-ins use the authenticated socket's server-derived pseudonymous account ID; the client cannot choose a contributor ID or submit an arbitrary progress count.
- Voice remains optional and explicit.

## Implementation/validation status

The current feature branch includes the clock/season profiles, activity ledger and HUD, recurring events, district-aware NPC attendance, Worldseed Garden UI, Creator Studio metadata UI, six internal Nexus realm gates/travel, Character Studio live preview/concept drafts, Central Lobby meetup sessions, Curio Museum owner/visitor views and browser Arcade sessions backed by the Bot Python engine. NPC sprite builds produce 80 production atlases; the latest asset validator still reports 20/80 characters using generated fallback emotion/action frames, so those animation sets remain an art-review item rather than fully authored final animation.

Validation is tracked against the exact PR head in GitHub Actions; earlier green runs are not used as a substitute for checking the latest commit.
Do not merge or deploy until the complete latest CI run, desktop/mobile smoke tests and screenshot review have passed. The feature is still a draft; production secrets, reviewed migrations and deployment are not complete.
