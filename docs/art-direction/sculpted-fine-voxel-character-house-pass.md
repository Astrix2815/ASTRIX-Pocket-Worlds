# ASTRIX Pocket Worlds — Sculpted Character and Architecture Pass

## Why this pass replaces the previous art
The earlier renderer enlarged a shared chibi construction and painted identity variants over it. Houses likewise reused a common facade. That approach could make assets bigger without giving them the volume, silhouette and material separation expected from the Silver Wolf LV.999 presentation reference.

## Original ASTRIX visual target
Use the official Silver Wolf LV.999 showcase as a quality reference for model polish, expressive movement, readable material separation, silhouette and coherent lighting—not as a design to copy. Every ASTRIX resident, outfit, accessory, house and environment remains original.

- Official presentation reference: https://www.youtube.com/watch?v=2vBqwjl5KPs
- Official HoYoLAB character showcase: https://www.hoyolab.com/article/4946106

## Character renderer
- Replace the 28×44 shared construction with a 64×100 fine-voxel source silhouette, grounded at the feet.
- Build separate rear hair, fringe, facial volume, eyes, lashes, pupils, catchlights, blush, mouth, neck, torso, sleeves, hands, legs, boots, clothing trims and ground-contact shadow.
- Give the roster deterministic but independent hair contours, garment structures, face proportions, accessory placements and cloth motifs. Palette is only one part of identity.
- Preserve stable character IDs, names, roles, palettes, greetings, dialogue, avatar save representation and all Player Save/world formats.
- Use one renderer for local default avatar, NPC and remote character visuals so the model scale is consistent.
- Four walk phases alter foot placement and counter-swing while preserving the ground anchor; directional views remain integer-aligned.

## Architecture renderer
- Replace the old shared house facade with independent layered 2.5D families.
- Current families: asymmetrical meadow cottage; workshop/market-front; steep forest A-frame/log cabin; two-storey townhouse with balcony; garden house with projecting glass conservatory; riverside inn; faceted astral observatory; artisan guild.
- Compose each from its own silhouette and structure: roof planes and shingle rhythm, side walls, foundation masonry, timber, doors, windows/mullions, porches, chimneys, signs, glazing, garden props and ground shadow.
- Keep the 32px navigation grid and the six-by-six player-owned plots. Visual overhang does not change the collision or ownership footprint.

## Acceptance gates
- Renderer geometry differs per resident even when palettes are ignored.
- Character drawing uses a substantially richer source layout, not a scale transform of the earlier 28×44 body.
- Front/back/profile facing and four walk phases remain deterministic and use integer-aligned drawing commands.
- Five required house families are distinct in geometry, bounds and silhouette, and retain doors/windows/foundations/roof layers at normal game scale.
- Existing city IDs, NPC dialogue, position restoration, Player Save, Estate ownership, inventory and world documents stay compatible.
- Run full typecheck, unit tests, production build, desktop/mobile browser tests and Cloudflare Preview before any merge or Production promotion.

## Explicit non-goals
- Do not reproduce Silver Wolf's face, clothes, weapon, accessories, animation frames or proprietary assets.
- Do not migrate or rewrite Player Save data, shared world JSON or estate ownership.
- Do not promote this art pass to Production before the Preview is visually accepted.
