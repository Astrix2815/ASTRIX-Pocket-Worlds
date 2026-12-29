# Nexus City 2.5D visual system — rebuild specification (29 December 2026)

## Research basis

This is an original ASTRIX visual system, not a copy of another game's sprites or map.

- [Pixpil / Eastward art pipeline](https://www.gamedeveloper.com/art/eastward-s-creators-share-insights-on-making-pixel-art-adventures): hand-authored pixel assets are separated into natural structural pieces (for example roofs and walls), rebuilt with dimensional lighting, and composed with a fixed camera. Pixpil also stresses readable navigation, elevation and planned foreground occlusion.
- [Eastward engine/lighting interview](https://www.redbull.com/mea-en/eastward-interview): a fixed 2D view can combine carefully placed/oriented sprites with 3D-style lighting and shading.
- [Octopath Traveler II / Acquire interview](https://www.unrealengine.com/developer-interviews/octopath-traveler-ii-builds-a-bigger-bolder-world-in-its-stunning-hd-2d-style): pixel characters and dimensional backgrounds need deliberate integration; the team adjusted sprite proportions and map art density and used dynamic day/night lighting.
- [Stardew Valley map layers](https://stardewvalleywiki.com/Modding:Maps): Back, Buildings, Front and AlwaysFront have distinct jobs; foreground canopies should cover the player only when their position requires it.
- [Tiled map orientation and draw order](https://docs.mapeditor.org/en/stable/manual/maps/): map projection, tile dimensions, object alignment and render order are explicit parts of the map contract.
- [Phaser isometric depth tutorial](https://phaser.io/tutorials/game-mechanics/isometric-view): isometric order follows the diagonal grid (i+j); geometry that must occlude actors cannot all be merged into one Graphics object.
- [Phaser depth and Containers](https://docs.phaser.io/phaser/concepts/gameobjects/components): depth sorts scene-level Game Objects; Container children use display-list order and do not independently override their parent's depth.

## Non-negotiable world contract

- Keep the existing world at 120×120 logical cells and 32×32 navigation/collision units.
- Keep all existing resident IDs, resident home/work/social anchors, gateway IDs, estate plot IDs, interaction points, saved player coordinates and save schemas.
- The 64×32 diamond remains the display projection of one logical 32×32 cell. It is not a second movement grid.
- All visual-only additions must remain outside collision, navigation, interaction and save data.

## Shared scale and camera

- A standard city actor stands at 56 world pixels; petite and tall body classes stand at 52 and 64 pixels.
- Observatory Hill uses three terraces at 16px per level (48px peak); Meadow, Market, Riverside and Woods use lower quarter-level rises from 16–24px. Water remains at elevation zero.
- Source rigs are height-normalized from their 100/108/116px authored body crops. Native 26/28/32px body canvases render at 2×, so both paths share 52/56/64px body caps and the same floor contact.
- The native renderer is no longer expanded horizontally. A body may change silhouette by species and costume, but not by accidentally using a different unit scale.
- Desktop camera: 1.0×. Phone camera: 0.65×. Heartroot retains its dedicated landmark framing.
- Names and emotion bubbles are anchored relative to the corrected foot/body scale, not the previous oversized actor envelope.

## Render layers and occlusion

1. Base canvas and ground diamonds: continuous low-frequency material regions; no checkerboard or confetti noise.
2. Surface transitions: roads, banks, paths and water edges use continuous connected silhouettes.
3. Raised terrain: top faces may be batched; every exposed side face that can overlap an actor has its own object and diagonal depth anchor.
4. Buildings: contact shadow and foundation, rear roof/wall structures, body/facade, then front porch/rails/awnings. Large buildings remain independent depth objects.
5. Living props: trees have a ground-anchored trunk/body and separately sortable front canopy/bough; wildlife and furniture use the same pixel step and palette.
6. Actors: source and native rigs share one body-height contract, foot baseline and ground depth. The player, NPCs and remote players use the same coordinate and scale system.
7. Foreground: only elements intentionally above the actor (front foliage, roof overhangs, arch lips) use their own front-plane depth; they must not become a single screen-wide top layer.
8. Atmosphere: season, time-of-day, light and shadow affect world objects consistently without tinting away material readability.

## Six district art identities

- Central Atrium: an open civic heart; readable fountain, gateways, benches, stone paving and restrained ASTRIX violet/cyan accents. Keep clear walking lanes.
- Meadow Homes: cozy houses, greenhouse, homestead plots, connected garden beds, hedgerows and shade trees. Avoid empty uninterrupted lawn.
- Market Street: closely grouped storefronts, varied awnings, stall counters, hanging goods, warm lights and a clear pedestrian spine.
- Riverside: visible river width, layered banks, reeds, docks, bridge decks, fish/lily-pad life and water reflections that follow the actual water cells.
- Observatory Hill: stepped stone terraces, visible retaining faces, telescope/orrery silhouettes, star plants and a higher skyline.
- Whispering Woods: overlapping but readable trunk/canopy layers, darker understory, curved paths, cabins, clearings and occasional mist/light shafts.

## Acceptance checks

- Capture a gameplay frame with player, at least two residents, a building, a tree and a path all visible together.
- Compare source-rig and native-fallback actors at the same ground coordinate; body height must match by archetype and the foot baseline must not drift.
- Walk behind and in front of a tree canopy, a building facade and an elevated terrain edge. Each must occlude by ground position rather than by creation order.
- Review a district-specific gameplay frame for all six districts, plus Heartroot, at desktop and phone dimensions.
- Inspect at actual gameplay zoom, not only enlarged contact sheets.
- Unit tests and browser smoke tests are necessary, but screenshot review is the final visual gate. PR remains Draft until the owner approves.

## Explicitly not claimed

This specification defines the required system and the first architectural corrections. It does not claim that every district asset, animation frame, interior prop or seasonal scene has already been redesigned or visually approved.
