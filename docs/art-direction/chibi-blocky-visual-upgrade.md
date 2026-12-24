# ASTRIX Pocket Worlds — Nexus City & Homestead Art Direction

## Visual identity

ASTRIX Nexus City is an original cozy multiverse neighbourhood: warm residential streets, friendly readable residents, pocket gardens, a lively market and astral gateways. Cozy pixel-life games are a broad mood reference only. Do not copy another game's character designs, maps, house silhouettes, interface, or exact palette.

Keep the 32px world grid and ASTRIX's indigo / violet / cyan identity (#10111B, #191B2B, #9B7BFF, #55C8E8). Use chunky, legible pixel clusters, clear contact shadows, layered roof and foliage silhouettes, and restrained highlights.

## Character scale and animation

- The standard world character is now **42×66 logical pixels**, derived by scaling the original 28×44 hand-clustered artwork by 1.5× around its ground centre.
- Apply the same world scale to the player, NPCs and remote players. UI avatars remain separate from world sprites.
- Keep faces, hair silhouettes, outfits and signature accents readable at normal camera zoom. Do not claim to have extracted native source dimensions from the Silver Wolf Lv.999 video; it is a screen-scale reference.
- A walk cycle alternates left and right feet while the held-direction simulation moves continuously. Idle uses frame 0. NPCs use interpolated walks rather than instant grid jumps.
- Keep overhead names close to residents and show the contextual interaction prompt only when the player is within reach.

## Houses and districts

- Increase house art to approximately 1.45× the existing house drawing scale, with layered roof tiles, wall trim, windows, doors, chimneys, signs, porches and visible shadows.
- Use multiple original silhouettes: cozy cottage, taller townhouse, astral observatory, forest cabin and garden house. Vary roof, wall and trim color in addition to silhouette and frontage details.
- A house occupies its visual ground footprint for collision and NPC pathing. Keep enough walking space around homes so paths do not feel cramped.
- Preserve the ring canal, walkable bridges, main boulevard, central plaza, fountain, market stalls, gardens and multiverse gateways.

## Player-owned homesteads

- Nexus City reserves four empty six-by-six residential plots. Empty land is visible before purchase and remains walkable.
- The loop is: buy an empty plot with coins, buy material packs, then build one selected house style once the recipe is satisfied.
- Built houses are rendered from the individual player's Estate section in Player Save. Never write an individual's land ownership or house into the shared city/world document.
- Inventory, plot purchases, coins and building recipes remain in the player-owned save. Existing Player Save v3 migrates to v4 by retaining all existing sections and adding an empty Estate section.

## Interface

- Collapsible mini-map at the top-left shows terrain, houses, portals, residents and the current player marker.
- Keep the current Pocket Inventory / chest interaction intact.
- Use contextual, touch-accessible interaction prompts and a focused estate panel. Keep desktop and mobile controls usable without covering the central character.

## Owner access and safety

- Owner status is resolved only by the authenticated backend using the `OWNER_USER_IDS` allowlist of verified Neon Auth subject IDs.
- The Owner badge and admin controls are hidden unless the server verifies the current account. Never grant Owner by display name, email typed into the browser, client storage, or a client-supplied role flag.
- Do not configure the production Owner subject ID from a guess. Set it only after confirming the exact Neon Auth user ID in the Neon Auth users screen.

## Performance and acceptance

- Keep rendering deterministic and use integer-aligned pixel rectangles.
- Do not add paid runtime dependencies or move player-specific data into shared world JSON.
- Validate typecheck, unit tests, production build, API tests and desktop/mobile preview flows before promoting the branch.
- No production deployment or merge is part of this feature branch.
