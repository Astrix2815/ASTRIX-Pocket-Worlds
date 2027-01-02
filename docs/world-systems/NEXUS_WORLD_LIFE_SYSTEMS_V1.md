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

Progress is bounded, idempotent and keyed by the saved simulated town date. It is persisted in the dedicated Player Save v8 `worldSystems.worldLifeProgress` ledger, separate from `worldSystems.activityProgress` used by the rotating Daily Activity Board. World Systems schema v1 migration classifies the four known World Life mission IDs and moves unknown progress into a recovery-only field, so the two systems can no longer overwrite each other. Both ledgers follow the existing explicit user-controlled cloud upload/download flow. It does not grant coins, items, friendship, AP or account-wide rewards. Server-authoritative reward claims remain future work.

## Social interaction cadence

Resident gifts, conversation replies and shared hangouts use the same simulated UTC+7 town date as the World Clock:
- A resident can receive one gift per town day; a rejected repeat does not spend Star Seeds or friendship.
- Deterministic favourite, neutral and disliked gift preferences grant +2, +1 or +0 friendship respectively. Disliked gifts do not reduce existing friendship.
- Listen, cheer and joke are each available once per resident per town day. Legacy reply history is preserved but is no longer a permanent lifetime lock.
- Each of the six hangout types can grant its bounded rapport increase once per resident per town day. NPC chat stores a bounded daily stamp while preserving existing shared-moment history.
- Friend Adventure's inner schema migrates v1-v3 to v4 without changing the outer Player Save version or resetting friendship, seeds, quest progress, gift totals or conversation history.
- These are client-side progression rules, not server-authoritative online rewards. No coins, AP or external account rewards are minted.

## Calendar, festivals and NPC attendance

The agenda combines weekly community gatherings, weather/season-dependent activities and four annual festivals. Each event has a stable identifier and town date. Bloomlight, Starfall, Harvest and Snowglow now each expose three interactable reward stations in existing interiors (12 total), mapped to existing greenhouse, observatory, market, guild, inn and cabin interactions. Each station has its own event-hour gate, server-authored resource drops and separate once-per-town-day inventory claim; completing one station does not consume the other two activities. The Town Calendar and six locales surface the annual programmes.

NPC event attendance is a deterministic schedule overlay. It filters residents by the event's district roster, keys them by stable resident IDs and routes attendees to that district's social/outing points. Outside an event, existing home/work routines remain in control. It does not rewrite resident IDs or persistent schedules.

## Worldseed Garden

The new Worldseed Garden opens from the Glasshouse Conservatory and Sunroom Garden House. It has six fixed plots, season-filtered starter seeds, planting, watering, growth stages, harvest and a private garden journal. Hybrid breeding requires parent species that the player has actually harvested and follows the canonical hybrid recipe registry.

Garden state is stored in Player Save v8 with strict six-plot/species/timestamp/hybrid-lineage validation and bounded journal limits. The former standalone Garden v1 record is imported losslessly only when the unified Garden is empty, including the starter-species unlock state. A conflicting local Garden is kept as a recovery copy instead of being deleted by a later save. The Garden UI now offers a dedicated selective cloud-sync action that merges only the garden plots and harvest journal into the latest versioned Player Save, preserving unrelated cloud progress and retrying only version conflicts. Harvests do not grant Pocket Inventory items or coins. Farm v1 and its original planter save contract remain separate and unchanged.

## Creator Studio

The Creator Gallery opens the Creator Studio. It currently supports:
- Private memory/shot notes tied to a world and scene.
- Short-clip storyboard metadata.
- Fashion lookbook metadata with outfit and pose IDs.

This is a private metadata workspace stored in Player Save v8. The Creator Studio UI now offers a dedicated selective cloud-sync action that merges only Creator Studio metadata into the latest versioned Player Save, preserving unrelated cloud progress and retrying only version conflicts. Legacy standalone Creator Studio records are imported when the v8 section is empty. The live Phaser canvas can be captured as a real screenshot or an eight-second silent WebM clip; original image and video blobs are stored locally in IndexedDB and previewed in the gallery. Clip storyboards remain editable plans, not rendered video projects. Photos now offer explicit per-item backup to the player's private cloud image library through the existing Player Assets API (PNG/JPEG/WebP, up to 8 MB); no photo is uploaded automatically. Creator Studio also lists ready private cloud assets and lets the player import one back into the local photo gallery and a private album on another device, with a stable per-asset local ID to prevent duplicate imports. WebM video files remain local and are not part of Player Save v8 cloud sync. A clip's metadata may therefore sync without its local video file; that device shows it as a storyboard until the original media is available.

## Co-op activities

Six activity contracts cover festival parades, community gardening, photo expeditions, scavenger relays, Arcade parties and community cleanups. The current UI reuses the existing Central Lobby private invite protocol, allows up to eight participants and keeps voice optional.

The first invite in a public room is refused when other guests are present if changing the room to private would disconnect them. Shared sessions now use authenticated Durable Object room state: a host starts one of six activities, participants explicitly join and mark themselves ready, and three activity-specific team check-ins synchronize to every connected player. Each check-in requires two distinct signed-in accounts, duplicate check-ins are idempotent, and sessions are limited to eight participants with a six-hour logical expiry. The Durable Object uses server-anchored lobby positions: a first join receives the server spawn and reconnects restore the last server-saved tile. While a player belongs to an active meetup, the server accepts only one-tile movement steps, so a client cannot teleport between objective stations. Each objective publishes a server-owned station coordinate and action requirement. The client now submits contributions automatically from the real movement or matching emote sent at the station; there is no manual check-in button. The server accepts it only when the participant is within one Manhattan tile, the action is fresh and occurs after readiness, and a second distinct, ready, authenticated, unblocked participant is connected in the same room within eight Manhattan tiles. One action cannot be reused for multiple objectives, and each objective still needs two distinct account contributions. This verifies the station and the required player action, but it still does not verify the actual in-game garden, wildlife, scavenger, arcade or cleanup object state; the six activities remain non-rewarding and do not call economy or inventory APIs. The activity grants no AP, items, coins or rewards, and no economy or inventory APIs are called.

## ASTRIX Museum and Arcade links

Moon Archive opens the ownership-gated ASTRIX Curio Museum. The six Curio categories each have five pedestals. Only canonical Curios currently owned in the linked ASTRIX Bot account can be placed. Gallery placements are stored as account-bound layouts in Player Save v8. The Museum now has an explicit versioned cloud-sync action that merges only the selected account's layout into the latest cloud save, preserving unrelated game progress and other linked accounts. Creating a visitor link automatically syncs the current layout first. Ownership is rechecked against a fresh signed snapshot before rendering. They never mutate Bot inventory. Characters and Armaments stay outside this Curio-only Museum.

The Museum owner bridge, read-only public visitor links and unlink/revoke lifecycle are implemented in draft PR #157 and documented in docs/integrations/ASTRIX_MUSEUM_ARCADE_BRIDGE.md. Owners can publish selected Curios through seven-day, revocable bearer links; only token hashes are stored server-side, visitor tokens travel in the URL fragment and are removed from browser history after use. Public snapshots contain only the selected Curios and pedestal positions, not the owner's full collection or account identity. Gallery layouts remain part of Player Save v8 and move between devices through explicit, version-checked cloud sync, not background sync. The visitor-link flow performs this sync before publishing the selected Curios and pedestal positions. Production still requires the reviewed Neon migrations and a deployed Bot bridge with matching server-only secrets.

The Astral Arcade launcher now opens an embedded browser session backed by the canonical ASTRIX Python engine through the Neon Function and Bot web adapter. Pocket Worlds resolves the linked Discord identity server-side and forwards validated actions; it never accepts client-supplied scores or grants AP/items. The Bot remains authoritative for game-specific validation, checkpoints, anti-repeat rules, progression and reward eligibility. A pending Bot modal may need reopening after a Bot restart. Production browser play still requires Bot PR #482 to be released, matching server-only bridge credentials and authenticated end-to-end verification.

## Security and persistence boundaries

- Daily progress, Garden and Creator Studio metadata are part of Player Save v8. Garden, Creator Studio and Museum expose selective versioned cloud-sync actions that preserve unrelated cloud sections; daily progress still uses the existing Player Save sync flow. None of these systems grants account-wide rewards.
- Player Save v8 adds a bounded `worldSystems` envelope and losslessly migrates v7 plus legacy standalone Garden, Daily Life and Creator Studio records when their unified sections are empty.
- No changes are made to Farm v1, ASTRIX Bot ownership, Bot AP, production Neon data, or deployment configuration. Cloudflare Durable Object code now stores only the bounded, six-hour co-op session/check-in state for its existing room.
- Museum snapshots are read-only and server-signature verified.
- Co-op invite credentials are created by the existing lobby server; no client-generated invite tokens are trusted.
- Co-op participation and check-ins use the authenticated socket's server-derived pseudonymous account ID; the client cannot choose a contributor ID or submit an arbitrary progress count.
- Lobby coordinates are persisted by pseudonymous account ID. During an active co-op meetup, every movement message must advance by at most one isometric tile; a client cannot teleport between objective stations. Each check-in verifies the marked station, required action and a nearby ready teammate.
- Voice remains optional and explicit.

## Implementation/validation status

The current feature branch includes the clock/season profiles, activity ledger and HUD, recurring events, district-aware NPC attendance, Worldseed Garden UI, Creator Studio metadata UI, Character Studio live preview/concept drafts, six internal Nexus realm gates/travel, server-verified station-based Co-op check-ins, Curio Museum owner/public visitor views, Player Save cloud-sync controls and the embedded ASTRIX Arcade browser adapter. NPC runtime source art is now restricted to 24 retained exact/reviewed rigs; 27 residents use native identity redraws and 29 use procedural fallback characters. The 16 legacy supplemental boards with species/face/pose/uniqueness issues are excluded from the city runtime. Identity-by-identity final art and animation QA for all 80 residents remains open.

Validation is tracked against the exact PR head in GitHub Actions; earlier green runs are not used as a substitute for checking the latest commit.
Do not merge or deploy until the complete latest CI run, desktop/mobile smoke tests and screenshot review have passed. The feature is still a draft and the remaining gaps above are explicit.
