# Nexus World Life Systems v1

Scope: non-art world systems for ASTRIX Pocket Worlds. This implementation is stacked on the validated Nexus Town Calendar snapshot. It does not alter main, player saves, Neon, Cloudflare, production services or artwork.

## Design rules

1. A shared simulation source, different world clocks. The saved Nexus WorldClock remains the master simulated instant. Each Universe Pack projects it through its own fixed UTC offset and season offset. This gives each realm its own local date, day part and seasonal feel without trusting the player's device clock or creating unsynchronised wall clocks.
2. A living schedule, not only annual holidays. The agenda combines weekly gatherings, weather- and season-dependent activities, and the four existing annual festivals. Every occurrence has a stable event ID plus town date.
3. Activities are opt-in and varied. Daily activity sets are deterministic for a world and town date, spread across categories, and are suggestions rather than mandatory grind.
4. Progress is separate from rewards. The bounded activity ledger records distinct gameplay action IDs and optionally distinct target IDs. It does not mint currency, friendship, items or premium rewards. A future cloud reward claim must be validated and granted by the server against a server-authoritative clock and idempotency key.
5. Universe Packs are data. Each pack declares regions, clock profile, activity IDs, resource vocabulary, event references and progression pillars. Shared systems can be extended without writing a new engine per universe.

## World clocks

The world clock view returns a deterministic local date, time, weekday, day part and season. Clock profiles currently cover Nexus City, Astral Garden, Urban Anomaly, Resonance Wilds, Industrial Enclave, Celestial Archive and Dreaming Frontier.

The saved WorldClock is still the only authority. The per-world UTC offsets and seasonal month offsets are display/simulation projections; they are not seven separately persisted clocks. This is intentional until the server save contract supports versioned per-world clocks.

## Event cadence

Weekly events include:
- Market Stroll (Wednesday and Saturday)
- Gardeners' Circle (Saturday morning, seasonal)
- Riverside Open Mic (Friday evening, weather permitting)
- Stargazing Circle (Tuesday and Saturday night, clear enough weather)
- Neighbourhood Photo Walk (Sunday afternoon)
- Arcade Social Night (Friday evening)
- Little Acts, Lovely Town (Sunday morning, spring/summer/autumn)
- Companion Book Club (Tuesday evening)

The existing Bloomlight, Starfall, Harvest and Snowglow dates retain their established dates and districts. Each festival now has a four-step optional programme made from reusable activities. No festival depends on combat.

## Shared activity catalogue

The activity catalogue spans social dates and conversations, cafés and errands, transit and shops, home cooking/decor/pets, photography and short-clip remixes, outfits/lookbooks, gardening and crossbreeding, creature care, fishing, astronomy, arcade/rhythm/karaoke/board games, scavenger hunts, collections, community help and crafting.

Short-video/trend activities are in-world creation tools. They do not upload to TikTok or any third-party service. Players can stage a pose or dance, select a sound/scene template, create a clip, and save/share it through a future creator-gallery flow.

## Worldseed and cross-world progression

The catalogue uses shared resource IDs such as astral dew, lumen petals, resonance shards, memory thread, gear scrap and glass beads. Cross-world recipe definitions deliberately consume materials from different packs. Example: the Star Lantern requires stardust, lumen petals and memory thread; the Resonance Terrarium combines resonance shards, wild blooms and glass beads.

The current repository Farm v1 is intentionally not overwritten: it only knows one planter and one crop, and its Player Save/Neon validation is coupled to the current schema. A future Worldseed Garden persistence feature should introduce a versioned garden state with multiple planter IDs, species, growth stages, watering/ambient conditions, hybrid lineage, storage bounds and a lossless migration. Do not shoehorn new crops into the existing single-crop validator.

## Activity progress and security boundary

The activity progress module supplies a serializable, size-bounded, idempotent mission progress reducer. It rejects invalid IDs, duplicate action IDs, repeated targets for distinct-target missions, stale town dates and oversized state. It does not expose a reward-claim API.

Before using this ledger for cloud rewards, add a server-side save/API version and persist the current authoritative world date on the server. The existing daily board correctly has reward claims disabled while the client clock is editable. Local-only progress may be used for preview tasks, but must not grant cloud currency or account-wide rewards.

## Next implementation slices

- Extend the existing Town Calendar and Daily Board with player-visible event details, sign-up/attendance and event-specific task links, without expanding the HUD by default. Weekly gatherings are now included in the calendar.
- Add an actual multi-plot Worldseed Garden state, hybrid recipes and resident tending actions; migrate old Farm v1 data losslessly.
- Add event task completion to the activity ledger and persist it only through the server-validated player-save contract.
- Add event visitors and NPC attendance as deterministic schedule overlays that preserve all stable resident IDs and current home/work routines.
- Wire the Creator Studio photo albums, short-clip storyboards, lookbooks and reusable venue templates into actual capture/share UI (local metadata only; no external uploads).
- Connect the co-op activity contracts to the existing Cloudflare lobby/presence invite and room lifecycle, then enable 2–8 player activities only after the multiplayer release checks pass.

## Creator Studio and cooperative play

The Creator Studio data layer now supports bounded photo assets, albums, in-world short-clip storyboards and fashion lookbooks. It stores scene/pose/outfit/template IDs and visibility metadata; it does not upload to external social platforms or contain raw video blobs. The next UI slice must capture actual in-game scene references and render local preview assets.

Co-op contracts define six 2–8 player activities and reuse the existing 32-player Central Lobby and 8-participant voice capacity. Voice is optional and must remain explicit opt-in. The current module defines and validates sessions; it does not yet start Cloudflare Durable Object sessions or award multiplayer rewards.

## Research-inspired mechanics

- Animal Crossing: time/season-gated discoveries and relaxed daily loops.
- The Sims: recurring weekly schedules and configurable gatherings.
- Neverness to Everness: living city errands, seasonal shop stock and social bonds.
- Genshin Serenitea Pot: personal realm, furnishings and companion move-in.
- Infinity Nikki: outfit-driven collection and photography / creative actions.
- Arknights: Endfield: cross-region production chains and resource routing.

These are abstract design inspirations only; no game assets, source code, character likenesses, trademarked story text or proprietary mechanics are copied.
