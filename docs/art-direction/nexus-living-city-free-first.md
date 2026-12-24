# Nexus City: free-first living world and chibi art spec

This implementation extends the existing schema-v1 lobby without changing player-save formats, inventory, ownership, or editor documents.

## Visual direction

Use the Silver Wolf LV.999 showcase that the project owner supplied as a **quality reference only**: confident chibi proportions, a readable face, layered hair silhouettes, clean cel-shaded material planes, deliberate highlights, and distinctive futuristic accessory accents. Do not copy the copyrighted character's exact face, outfit, hair arrangement, props, poses, or animation.

The runtime character renderer remains an original, procedural 2.5D fine-voxel renderer (not a full 3D mesh or a hand-painted sprite atlas). Its source canvas is 128×128, head plane 64px, foot pivot (64,116), outline #2A2233, and target in-world display is approximately 32×46px at the 32px navigation tile scale. Rendering uses integer-aligned clusters and existing Phaser Graphics; no new image service, external asset package, or paid pipeline is required.

World navigation and save coordinates remain 32px tiles. The 64px tile source guideline is represented by the art scale contract (64px source to 32px runtime); it does not force a migration of persisted world coordinates. The camera remains top-down with depth sorting; the houses use warm layered roof/facade planes to suggest a 3/4 storybook look, not a true isometric camera.

## Nexus City layout

The built-in city template is 120×120 tiles (the schema validator currently permits up to 128×128) and contains six functional districts:

| District | Residents |
| --- | ---: |
| Central Atrium / Plaza | 15 |
| Market Street | 20 |
| Riverside District | 12 |
| Meadow Homes | 15 |
| Observatory Hill | 8 |
| Whispering Woods | 10 |
| **Total** | **80** |

Resident assignments and spawn points are static TypeScript data. The generated lobby preserves the existing gateway IDs and four home plot IDs. It is generated in memory; NPC motion mutates only the PlayScene's cloned world, never the saved editor world.

## Daily schedules and ambient life

All clients derive NPC schedules from a shared UTC world clock so users in different time zones see the same activity phase. Routines move one tile at a time toward home, work, lunch, or neighborhood social points. Movement respects the existing grid, water, decorations, and nearby player comfort distance. At most four residents start a movement step per routine tick.

Role-based actions include watering/tending gardens, preparing or serving food, using a telescope, fishing or deliveries, crafting/repairing, reading/writing, gathering, resting, and sleeping. Small emote bubbles represent the active behavior. Nearby NPC pairs (Manhattan distance ≤2 tiles) can pause, face one another, and exchange two short localized ambient lines. Pair cooldowns and a one-pair-per-tick limit prevent a chatter storm.

Ambient lines are bundled in the client for English, Vietnamese, Japanese, Simplified Chinese, Hindi, and Korean. They depend on the world's UTC day part, deterministic weather, and season.

## Free-first AI and infrastructure

- Routine movement and ambient conversations are deterministic client-side logic: no model call, cron service, or background AI.
- Interactive NPC chat keeps the existing optional on-device WebGPU model. The player must enable it; otherwise the existing scripted/offline chat is used.
- AI replies are constrained to one or two short sentences and a 320-character output cap. The model is downloaded to the player's device on opt-in; it is not hosted or billed per conversation by ASTRIX.
- Existing multiplayer and voice services are retained as separate opt-in features. This change does not add a provider, database migration, persistent NPC-state table, or always-on paid worker.
- Player profile, inventory, home layout, and quest/save state remain in the existing player-save flow; shared map and NPC templates remain static client code.

## Acceptance checks

- Exactly 80 unique resident IDs and spawn cells across the six districts.
- World template validates at 120×120 under schema v1.
- Routine target steps are deterministic and cannot move into water, occupied props, or the player's cell.
- Every supported locale has a two-line ambient exchange.
- Character source contract remains 128×128 / pivot (64,116) / outline #2A2233 while runtime display stays compact.
- Typecheck, unit tests, production build, and browser tests must pass before requesting visual acceptance.

## Known visual boundary

This is a higher-resolution **procedural** renderer, not an authored 128×128 hand-painted atlas and not true 3D cel shading. The result still needs manual visual review in the Cloudflare Preview at normal zoom and on a narrow phone viewport before the PR can be considered accepted.
