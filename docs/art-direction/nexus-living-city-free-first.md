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


## Production rig and three body archetypes (2026-12-24 spec refinement)

- Source canvas: 128×128; face/cheek plane spans the source region near y=20–74; torso and legs terminate at the (64,116) foot pivot.
- The three stable modular body bases are assigned by an explicit character-ID list, not by random palette or roster order: 48 Standard, 16 Petite, 16 Tall/Broad. Petite and Tall alter the lower-body vertical proportion while the transformed foot pivot stays on y=116, so every resident stands on the same ground line. Player placeholder Mira is Standard.
- All 80 resident IDs cover 16 structural outfit families, 16 hairstyle profiles, 16 accessory families, 8 face silhouettes and 4 eye styles; garment families add distinct capes, coats, robes, aprons, skirts, scout cloaks and travel jackets instead of relying on recoloring.
- The head renderer uses an off-white sclera (#F7F5F2), a two-tone vertical iris, dark pupil, upper lash, two catchlights and translucent blush. Cool outlines use #2A2233; warm wood/leather outfits use #3A2921.
- The rig accepts idle, blink, walk, wave, sit, work_craft, chat_npc and emote pose states. Idle breathing, 120ms blinking, foot-anchored walk steps, sit compression, wave arm motion and work particles are code-driven. Emote labels use a short overshoot and fade.
- Cold Afternoon/Cloudy/Winter applies a procedural hat/scarf overlay to the character renderer.

## Three-quarter building families and collision footprint

- The city template now assigns stable building-family IDs to every static landmark; style selection does not depend on a random seed.
- Core families: 4×4 cottage (oak/red tile, chimney, flower boxes, barrel); 5×6 townhouse (brown roof and upper balcony); 5×5 greenhouse (moss frame and visible plants); 5×4 market/workshop (blue-gray roof and outdoor counter/anvil); 6×5 riverside inn (moss roof, projecting dock, tables and lanterns); 7×7 observatory (slate dome and telescope). Additional guild and forest-cabin variants remain available.
- Roof planes, alternating shingle rows, overhanging eaves, eaves shadow, timber facade seams, warm glass, two-course stone foundations and a right-offset contact shadow are drawn by the same Phaser renderer.
- Winter snow is a transparent-style procedural overlay on roof ridges, window ledges and chimney caps. It avoids redrawing the full house or downloading a PNG. Warm window emission uses #F5D487 at 0.85 alpha only for cloudy winter afternoons.
- Player collision uses the same authored family footprints, so the player cannot walk through the footprint of a large landmark. Benches, fountain, lights, stalls, signs and planters occupy their anchor cells; the river bridges remain walkable.

## NPC state machine and social behavior

- Routines and all ambient exchanges run client-side on the shared UTC world clock. The world schema and Player Save do not store transient NPC pose, blink, emote, cooldown or movement state.
- Routine phases map to idle, walk, sit, work_craft or sleep poses. NPCs react to a stationary player within 2.5 tiles with a wave, and mirror a nearby player wave/heart/dance/cheer after a 400ms response delay.
- NPC–NPC barks require an explicit authored friend/coworker/rival relationship, a distance of at most two tiles and a 60-second pair cooldown. Both NPCs face each other and pause for four seconds.
- On cloudy winter afternoons, each district's residents move toward a local warm gathering/work point and use a coffee emote. The routine does not call an LLM.
- AI chat remains opt-in and local to the player's device; NPC-to-NPC social, weather, schedule, blinking and movement have zero API cost.

## Camera and scale boundary

The current renderer is procedural 2.5D/oblique sprite artwork on the existing top-down 32px navigation grid. The source-art scale contract is 64px per tile rendered at 0.5×. It is not a full 3D mesh renderer or a set of hand-painted PNG atlases. Persistent map/player coordinates remain schema v1 and are not migrated.
