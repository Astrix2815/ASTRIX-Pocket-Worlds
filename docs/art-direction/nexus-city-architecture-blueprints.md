# Nexus City — 20 individually authored architecture blueprints

This is the implementation sheet for the 20 fixed buildings in the 120×120 Nexus City.
The renderer is procedural Phaser 2.5D artwork, not a scale transform of the old shared facade.
Every listed building has its own roof mass, wall composition, opening placement and signature
landmark. Shared primitives (stone courses, timber joints, arched windows, dormers, glazing,
chimneys and lanterns) keep the neighbourhood coherent without repeating full silhouettes.

## Scale and camera contract

- Runtime navigation/collision remains 32×32 px per cell.
- 64×64 px is the source-art guideline per tile; it is rendered at 0.5×.
- Source construction uses a 160×160 detail canvas and is fitted to the declared 4×4, 5×4,
  5×5, 5×6, 6×5 or 7×7 tile visual envelope.
- Building art may overhang its anchor cell. It must not change the saved world coordinate,
  pathing grid, player save, estate ownership, NPC anchors or schema-v1 map.
- The ground contact edge stays consistent so depth sorting can place a resident in front of
  foreground eaves and behind north-side structures.
- The declared visual footprint must match the existing collision footprint policy in
  frontend/src/core/world-avatar.ts: observatory 7×7, riverside-inn 6×5, townhouse 5×6,
  greenhouse/garden-house/artisan-guild 5×5, market-workshop 5×4, cottage/forest-cabin 4×4.
  Do not enlarge or relocate collision cells as part of this visual pass.

## Design principles taken from environment-art references

1. **Compose the silhouette first.** Build the main mass, side plane, roof profile, porch/tower
   and extension before adding shingles, mullions, signs, plant pots or lanterns.
2. **Share construction parts, not complete houses.** Reuse window, door, beam, roof-tile,
   chimney and foundation modules, but vary proportions, roof direction, massing, dormers,
   entrances and secondary wings. This prevents repetition while retaining a coherent town kit.
3. **Show material depth.** Use a dark outline/contact shadow, a lit face, a shaded side plane,
   visible foundation courses, timber beams, roof edge/eaves, glass reflections and warm
   interior light. Do not rely on a larger sprite or random recolouring.
4. **Tell the building's job through the facade.** A market must read as several selling bays;
   a workshop needs an industrial roof and work doors; the bakery needs an oven/chimney and
   product display; an observatory needs a distinct dome/telescope/clock; the inn needs guest
   dormers and a deep social veranda.
5. **Control detail density.** Keep large forms readable at gameplay zoom and reserve fine
   brick joints, shingles, mullions, bolts, door panels, signage emblems, flower boxes and
   moss for the close-up visual pass.

Reference reading:
- 80 Level, Vertical Slice: Building a Medieval City — separates roofs, doors, windows,
  trims, shutters, dormers and chimneys into reusable modules, then varies the silhouette:
  https://80.lv/articles/vertical-slice-building-a-medieval-city
- 80 Level, Creating a Festive Italian Village in UE4 — modular roof, gutter, chimney,
  door, window, shutter and balcony construction with different sides/storefronts:
  https://80.lv/articles/creating-a-festive-italian-village-in-ue4
- Annilee B. Waterman, Storybook Style Homes — asymmetrical massing, swept/curved roofs,
  eyebrow dormers, deep-set arched openings, timber/plaster/stone and climbing ivy:
  https://www.designerannilee.com/storybook-style-homes/
- Animpic Studio, POLY — Fantasy House & Builder — roof tiles, timber, brickwork, arched
  entrances, windows and chimneys:
  https://animpic.store/shop/poly-fantasy-house-builder/

## The 20 implemented buildings

| # | Building / ID suffix | Footprint | Main silhouette | Distinctive visible construction |
|---:|---|---:|---|---|
| 01 | Meadow Cottage / cottage-01 | 4×4 | Offset gable and eyebrow dormer | Deep porch, exposed timber, stone chimney, flower boxes and vines |
| 02 | Glasshouse Conservatory / greenhouse-02 | 5×5 | Curved glass-vault wing | Separate glass wing, copper/brass ribs, mullions and visible planting benches |
| 03 | Meadow Rowhouse / townhouse-03 | 5×6 | Jettied two-storey gable | Projecting upper floor, three upper windows, dormers and balcony balusters |
| 04 | Riverside Cottage / cottage-04 | 4×4 | Cross-gable | Round attic window, low veranda, chimney, water-side lantern and small dock |
| 05 | Market Hall / market-workshop-05 | 5×4 | Twin gables | Three arched sales bays, striped awning, goods display and hanging sign |
| 06 | Clockwork Workshop / market-workshop-06 | 5×4 | Sawtooth industrial roof | Three glazed roof monitors, tall hot flue, heavy double doors and gear sign |
| 07 | Village Bakery / market-workshop-07 | 5×4 | Rounded oven roof | Curved roof mass, oven chimney, bakery display windows and warm awning |
| 08 | Artisan Guildhall / artisan-guild-08 | 5×5 | High gable with offset bell tower | Clock/bell tower, arched entrance, buttress-like supports and guild emblem |
| 09 | Astral Dome Observatory / observatory-09 | 7×7 | Octagonal stone drum and dome | Faceted walls, dome ribs, brass orbit ring and projecting telescope |
| 10 | Meridian Clocktower / observatory-10 | 7×7 | Slender clock tower and onion cap | Tall shaft, detailed star dial, upper window gallery and copper dome |
| 11 | Moon Archive / observatory-11 | 7×7 | Stepped hip roof | Moon rose window, raised clerestory, stone buttresses and star-map frieze |
| 12 | Creator Gallery / artisan-guild-12 | 5×5 | Long glazed gallery | Two roof lanterns, large mullioned display front and pennants |
| 13 | Willowbank Inn / riverside-inn-13 | 6×5 | Broad hip roof with three dormers | Guest-floor dormers, large veranda, inn sign, paired lanterns |
| 14 | Willow Cottage / cottage-14 | 4×4 | Bell-curved roof and upturned eaves | Round attic light, curved shingle rows, hanging willow vines and small porch |
| 15 | Harbour Boathouse / riverside-inn-15 | 6×5 | Boat-arch opening and upper rooms | Oversized waterside arch, two upper windows, projecting dock and mooring posts |
| 16 | Canal Corner House / townhouse-16 | 5×6 | Two offset gables | Wraparound balcony, projecting windows, corner shop awning and lantern |
| 17 | Pinecrest A-Frame / forest-cabin-17 | 4×4 | Full-height steep A-frame | Roof planes descend near the ground, exposed logs, hearth chimney and porch |
| 18 | Herbalist Cabin / forest-cabin-18 | 4×4 | Cottage plus drying lean-to | Attached herb shed, drying rail, hanging herb bundles, round apothecary window |
| 19 | Sunroom Garden House / garden-house-19 | 5×5 | Stone cottage plus curved conservatory | Tall glazed side wing, roof ribs, interior plants, raised bed and flower box |
| 20 | Whisperwood Cottage / cottage-20 | 4×4 | Low broad hip roof | Mossed roof planes, deep-set round door, ivy, woodland lantern and soft garden edge |

## Technical acceptance

- NEXUS_BUILDING_BLUEPRINTS contains exactly 20 stable building IDs, 20 names, 20 family IDs
  and 20 distinct silhouette labels.
- drawWorldDecoration(..., 'house', ..., identity) selects the dedicated renderer for these
  static city-building-* identities. Player-built estate houses remain on the independent
  estate house renderer.
- Each building emits layered geometry: polygons for roof/wall/side mass, several rounded or
  elliptical components, and detail lines for materials, joints, roof courses or mullions.
- Validate all numeric geometry, uniqueness of each rendered design, source-footprint bounds,
  warm windows, seasonal snow details and no regression to player-save/world schema.
- The 80 NPC anchors, all gateway IDs, spawn (65,65), four estate plot IDs and route/collision
  coordinates remain unchanged.
- Review at normal gameplay camera zoom on desktop and mobile. The smallest window/brick detail
  must remain readable without increasing the tile/collision scale.
- Do not merge or promote to Production until the preview is visually approved.
