# Nexus City — generated building sprite integration (2027-01-01)

## Result

Sixteen individually generated building sprites were produced for the twenty stable Nexus City building identities. Thirteen remain connected as dedicated runtime raster sprites; the three storefronts now use code-drawn 2px ASTRIX lettering to remove generated gibberish. The other four legacy atlas-only buildings also use distinct code blueprints. All twenty retain the same elevated 3/4 isometric direction, 64×32 ground-plane projection, upper-left lighting and shared palette contract.

Dedicated generated art covers Meadow Cottage, Glasshouse Conservatory, Meadow Rowhouse, Riverside Cottage, Market Hall, Clockwork Workshop, Village Bakery, Artisan Guildhall, Astral Dome Observatory, Meridian Clocktower, Creator Gallery, Willowbank Inn, Harbour Boathouse, Canal Corner House, Herbalist Cabin and Sunroom Garden House.

Moon Archive, Willow Cottage, Pinecrest A-Frame and Whisperwood Cottage intentionally retain their prior reviewed atlas sources. Their new generations were not accepted because the silhouette/identity did not meet the brief; no weak replacements were forced into runtime.

## Runtime integration

- New source files live in `frontend/public/images/nexus-city/buildings/generated/`.
- Each new file is a dedicated 1×1 source image and is loaded only in Nexus City Play Mode.
- Border-connected magenta flood fill removes the generated background while preserving enclosed sprite details.
- Existing alpha trim, 32-colour palette quantization, 2px pixel snap, visual scale, bottom-center anchor, depth sorting, foundation and ground-shadow logic remain in place.
- The 20 stable building IDs, footprints, entrances, interiors, collision and save data are unchanged.

## Visual review notes

The generated sprites were inspected individually. Their silhouettes and camera are suitable for a first runtime integration, but the small sign areas on Market Hall, Clockwork Workshop and Village Bakery contain generated lettering and remain flagged for cleanup. The gallery and inn still need a close gameplay-zoom review to confirm that their silhouettes read distinctly from surrounding houses.

The remaining 45 resident rigs still require the separate source-mapping and visual-QA pass; this building-art batch does not claim to complete the 80-resident artwork backlog.

## Compatibility

This is an artwork-only integration. It does not alter the 120×120 map, 32px logical grid, 64×32 projection, resident IDs or schedules, gateways, estate plots, interiors, Player Save v8, backend, multiplayer state or production deployment. PR #216 remains Draft pending fresh desktop/mobile visual review.
