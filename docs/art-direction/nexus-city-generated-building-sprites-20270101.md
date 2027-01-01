# Nexus City — generated building sprite integration (2027-01-01)

## Result

Sixteen individually generated building renders were produced for the twenty stable Nexus City building identities. After the full cohesion pass, all twenty exteriors now use distinct hand-authored Phaser code blueprints as the single runtime renderer. The sixteen generated renders remain archived references and are not mixed into live gameplay. This removes the raster-versus-code style split and guarantees one 32-colour ASTRIX palette, 2px source grid, lighting grammar and ground-contact treatment across every building.

All twenty identities retain their dedicated silhouettes and architectural signatures: Meadow Cottage, Glasshouse Conservatory, Meadow Rowhouse, Riverside Cottage, Market Hall, Clockwork Workshop, Village Bakery, Artisan Guildhall, Astral Dome Observatory, Meridian Clocktower, Moon Archive, Creator Gallery, Willowbank Inn, Willow Cottage, Harbour Boathouse, Canal Corner House, Pinecrest A-Frame, Herbalist Cabin, Sunroom Garden House and Whisperwood Cottage.

## Runtime integration

- All twenty stable building IDs resolve through NEXUS_BUILDING_BLUEPRINTS and drawNexusBuilding.
- Generated building renders remain in frontend/public/images/nexus-city/buildings/generated/ as non-runtime visual references.
- Market Hall, Clockwork Workshop and Village Bakery use exact 2px bitmap lettering: MARKET HALL, CLOCKWORK / WORKSHOP and VILLAGE / BAKERY.
- The exterior renderer quantizes every material to the shared 32-colour palette and snaps drawing geometry to the 2px source grid across spring, summer, autumn and winter atmosphere inputs.
- The 20 stable building IDs, footprints, entrances, interiors, collision and save data are unchanged.

## Visual review notes

Automated renderer tests now cover all twenty unique silhouettes, palette membership and 2px geometry across all four seasons. Desktop/mobile gameplay-zoom screenshots still need human inspection for placement, visual density, landmark readability, and how each exterior reads against its district.

The 80-resident artwork pass is separate: 80 source/build mappings exist, 51 residents have native identity redraws, and Aster, Orbit and Postmark now have role-specific native fallback details while their unverified source rigs remain blocked. Full identity-by-identity contact-sheet review and owner sign-off remain pending.

## Compatibility

This is an artwork-only integration. It does not alter the 120×120 map, 32px logical grid, 64×32 projection, resident IDs or schedules, gateways, estate plots, interiors, Player Save v8, backend, multiplayer state or production deployment. PR #216 remains Draft pending fresh desktop/mobile visual review.
