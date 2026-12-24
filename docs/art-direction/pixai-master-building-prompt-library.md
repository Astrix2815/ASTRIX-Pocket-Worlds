# ASTRIX Pocket Worlds — PixAI Master Architecture Sprite Library

**Version:** 1.0  
**Purpose:** a long-term, expandable production prompt library for current and future buildings. This is intentionally much larger than the first 20 Nexus City buildings.

## 0. Important: how to batch this correctly in PixAI

PixAI's generation settings include a batch of **4 images for one prompt**. Those four images are variations of the same building brief; they are not four different buildings. Leave HiRes / expensive quality enhancement off during bulk exploration, because some workflows limit HiRes to one image at a time. See PixAI's official generation guide and model parameters:
- https://support.pixai.art/en/articles/11822691-generation
- https://docs.pixai.art/docs/models/model-params
- https://docs.pixai.art/docs/tools/panel-tools

**Recommended production loop**
1. Generate one 4-image batch for one building brief.
2. Pick the best silhouette and material treatment. Do not keep four near-identical houses.
3. Save the approved image as a style/camera reference.
4. Use it as a reference for later assets, with the instruction to preserve camera and rendering language but never copy the previous building's silhouette or facade.
5. Repeat for the next building brief. For high-value landmarks, generate another batch after changing only the architectural details.
6. Download all selected originals. Keep them as separate PNGs; do not use a contact sheet as a runtime asset.

For the first test, generate only 4 different building briefs (one batch each) and inspect the results at game scale before spending credits on the whole library.

## 1. PixAI setup

- **Model starting point:** use **Tsubaki 3.5, Model Focus = Default** as the first test for architecture. PixAI currently identifies it as its newest flagship, with sharper details, stronger lighting/contrast, longer prompt comprehension and style-reference support. Use **Tsubaki 3.5 Flash** for fast rough exploration if available, then Tsubaki 3.5 for selected finals. If you prefer tag-based prompting and a broad LoRA ecosystem, compare Haruka v2 (SDXL). The same prompt can behave differently across models, so test one 4-image batch before committing to a large run.
- **Prompt language:** use the English prompts below. PixAI supports natural-language prompts on DiT and comma-separated tags on SDXL.
- **Batch:** Multiple / ×4.
- **HiRes:** OFF during batch exploration; use it only for a chosen single image if needed.
- **Priority:** OFF if you want to conserve credits and can wait.
- **Resolution:** square, medium/1k-equivalent for initial batch; use a higher tier only for approved landmark art if the credit preview is acceptable. Tsubaki 3.5 offers quality tiers; use the higher tier only on selected single-image finals because it costs more.
- **Reference images:** for Tsubaki 3.5 style reference, start with one approved building image and explicitly request its rendering style, color blocking and texture only. If the current model UI supports multiple references, use up to three: (1) approved game screenshot for camera/projection, (2) approved building sprite for material/edge quality, (3) map screenshot for scale and palette. Tell PixAI exactly what each reference controls. Never ask it to copy a reference building.
- **Seed:** record the seed for selected results; a fixed seed can help reproduce a visual direction, but does not guarantee identical geometry across different prompts.
- **Style/LoRA:** avoid stacking random LoRAs. First establish a consistent baseline with one model and one art direction. Add a style LoRA only if it improves the approved look without turning buildings into character illustrations.

## 2. MASTER PROMPT — paste this before ONE building brief

Create ONE isolated, production-ready environment-art sprite of a complete fantasy town building for the ASTRIX Pocket Worlds game. The building must be a believable, functional piece of architecture with a distinctive silhouette and a readable purpose.

**Camera and game projection:** match a consistent elevated three-quarter oblique game camera, isometric-inspired but not a strict diamond projection. Show the front facade and the right side wall, with enough roof visible to understand the roof construction. Keep the same view direction, camera height, horizon-free composition and object orientation across the entire asset library. No camera roll, no fisheye, no dramatic perspective convergence, no straight-on elevation, no bird's-eye plan view.

**Art direction:** premium hand-crafted 2.5D fantasy environment game art, polished stylized 3D forms, refined cozy storybook atmosphere, high-definition cel-shaded material separation, beautiful sculpted architectural details, crisp clean anti-aliased edges, carefully controlled texture, rich but harmonious colors, strong readable shapes. The result should look like a finished asset from a premium cozy adventure game, not a rough concept sketch.

**Construction and detail quality:** the structure must look architecturally buildable. Show clear roof thickness, eaves, ridge caps, gutters, downpipes, wall thickness, foundation, corners, structural beams, joints, door frames, window frames, glass panes, hinges, handles, stairs, railings and supports wherever appropriate. Roof tiles or shingles must read as individual overlapping pieces. Stone must have separate masonry courses. Timber must show beams and joinery. Metal must have believable seams and fittings. Glass must have controlled reflections and visible mullions. Avoid random decorative noise: every detail should belong to the building's function.

**Coherent shared material family:** warm ivory and cream plaster, honey oak and dark stained timber, carved limestone and fieldstone foundations, slate / terracotta / cedar roof materials, aged copper and brass fittings, leaded or clear glass, muted sage foliage, warm amber interior lighting. Each building may introduce its own accent colors and regional materials while staying inside the same polished game-art universe.

**Composition:** exactly ONE building, centered, full structure visible from its tallest roof ornament to its ground-contact point, no cropped roof, no cropped chimney, no clipped tower, no neighboring buildings, no duplicate building, no people, no characters, no animals, no vehicles unless the brief explicitly makes a vehicle part of the building, no landscape, no street, no city background, no scenery, no floating detached props, no collage, no turnaround sheet, no multiple views.

**Background and output:** isolated asset on a perfectly uniform flat pure magenta background (#FF00FF), edge-to-edge, with no gradient, no texture, no floor plane and no background shadow. If the selected PixAI model supports true transparent output, use transparent background instead. Keep only a very subtle contact shadow immediately under the building if it does not contaminate the background. The building must have a clean, separable silhouette for background removal.

**Ground anchor and scale:** the bottom-center ground-contact point should sit around 90% of the canvas height; leave enough margin above the tallest roof, spire or chimney. No large display pedestal. Keep the apparent scale consistent with the other game buildings. The building may have a footprint-specific silhouette but must not become a tiny toy or a huge cinematic structure unless the brief says it is a landmark.

**Lighting and finish:** soft neutral daylight with a slight warm storybook bounce, readable front and side planes, crisp details, controlled highlights, soft contact occlusion, no blown-out glow, no heavy bloom, no motion blur, no depth-of-field blur. Every major architectural feature must remain readable when the sprite is scaled down in the game.

**Originality:** design a new building from the supplied architectural brief. Do not copy a known game, film, anime, real-world landmark or copyrighted building. Do not reuse the same generic cottage silhouette across different prompts.

## 3. MASTER NEGATIVE PROMPT

Use this negative prompt where the selected PixAI model allows it:

photorealistic photograph, real estate photography, flat 2D icon, pixel art, voxel art, low-poly cube house, primitive geometry, rough sketch, unfinished concept art, blurry, low resolution, noisy texture, excessive tiny details, muddy colors, oversaturated colors, harsh bloom, strong depth of field, motion blur, fisheye, extreme perspective, straight front elevation, top-down floor plan, wrong camera angle, inconsistent orientation, floating building, tilted building, leaning walls, impossible roof structure, melted geometry, broken perspective, cropped building, cut off roof, cut off chimney, cut off tower, hidden facade, hidden side wall, multiple buildings, building collage, multiple views, turnaround sheet, miniature diorama, large terrain base, landscape, city background, street scene, sky, clouds, trees, mountains, river, water backdrop, people, person, human, character, animal, car, vehicle, text, letters, numbers, typography, watermark, signature, logo, border, frame, gradient background, textured background, cast shadow on background, green spill, magenta objects on building

If the model produces bad geometry, add only the relevant terms. Do not keep adding dozens of unrelated negatives; over-constraining can reduce quality.

## 4. BUILDING BRIEF LIBRARY — 100 distinct concepts

For each item: paste the MASTER PROMPT, then paste exactly ONE brief below. Keep the asset name as the output filename. The footprint is a planning suggestion, not a reason to distort the building. Runtime collision and anchor values must be set by the game manifest, not inferred from the AI image.

### A. Residential — cottages, homes and townhouses

**A01 — Meadow Cottage**  
Filename: `res-meadow-cottage-01.png`  
A compact asymmetrical cottage with an offset main gable, a small eyebrow dormer, deep teal slate shingles, pale plaster walls over a carved stone base, exposed dark-oak half-timber framing, one tall irregular stone chimney, deep front porch with carved posts and balusters, arched oak door, two large leaded-glass windows, flower boxes and ivy physically attached to the facade.

**A02 — Riverside Cottage**  
Filename: `res-riverside-cottage-02.png`  
A waterside home with intersecting cross-gables, a round attic window, a long low veranda, pale blue-green roof tiles, a stone foundation and a small timber landing integrated into one side. No water backdrop.

**A03 — Willow Bell-Roof Cottage**  
Filename: `res-willow-bell-cottage-03.png`  
A small cottage with a distinctive bell-curved roof and visibly upturned eaves, curved shingle courses following the roof, a round attic light, hanging willow vines attached to the eaves, a covered porch and an arched timber door.

**A04 — Whisperwood Moss Cottage**  
Filename: `res-whisperwood-cottage-04.png`  
A low broad woodland cottage with a wide hipped roof, restrained moss patches, a deep-set circular timber front door, irregular leaded windows, heavy carved stone base, tiny copper lantern and warm forest-green accents.

**A05 — Meadow Rowhouse**  
Filename: `res-meadow-rowhouse-05.png`  
A tall narrow two-storey rowhouse with a clearly projecting jettied upper floor, exposed half-timber frame, three aligned upper windows, a small carved balcony, two roof dormers, steep gable roof and recessed arched entry.

**A06 — Canal Corner House**  
Filename: `res-canal-corner-house-06.png`  
A corner townhouse with two offset gables facing different directions, a projecting upper bay window, a wraparound second-floor balcony turning the corner, a small ground-floor shopfront, corner awning and carved supports.

**A07 — Alpine Chalet**  
Filename: `res-alpine-chalet-07.png`  
A sturdy alpine home with a broad overhanging roof, carved timber balcony, stacked stone ground floor, steep snow-ready roof, paired dormers, decorative gable brackets and a large masonry chimney. No snow landscape.

**A08 — Cliffside House**  
Filename: `res-cliffside-house-08.png`  
A narrow multi-level stone house designed for a steep slope, with stepped foundations, a cantilevered timber upper room, exterior stair, retaining-wall masonry integrated into the building and a small roof terrace. Isolated, no cliff background.

**A09 — Courtyard Family House**  
Filename: `res-courtyard-house-09.png`  
A U-shaped family residence organized around a small open inner courtyard visible from the elevated three-quarter camera, with covered arcades, timber columns, a tiled roof and a clear main entrance. Keep the whole footprint compact and readable.

**A10 — Stilted Marsh House**  
Filename: `res-marsh-stilt-house-10.png`  
A raised timber home on sturdy structural stilts, with a steep rain-shedding roof, covered stair, wraparound balcony, shutters, rope-tied supports and a small integrated landing. No marsh or water scenery.

### B. Shops, food and commerce

**B01 — Three-Bay Market Hall**  
Filename: `shop-market-hall-01.png`  
A public market building with twin front-facing gables and exactly three distinct arched retail bays. Each bay has a timber service counter and its own visible display of produce, baskets or fabric. One continuous striped awning and a hanging emblem sign; no readable text.

**B02 — Village Bakery**  
Filename: `shop-village-bakery-02.png`  
A warm bakery with a rounded oven-like roof mass, prominent brick oven chimney, large display window with visible bread and pastries, recessed arched customer door, terracotta roof tiles and striped fabric awning.

**B03 — Tea House**  
Filename: `shop-tea-house-03.png`  
A serene tea house with a low layered roof, deep eaves, timber lattice screens, a raised veranda, sliding-panel windows, a small serving hatch and a delicate copper rain chain. Distinct from a western cottage.

**B04 — Potion Apothecary**  
Filename: `shop-apothecary-04.png`  
A narrow two-storey apothecary with a round stained-glass window, arched entry, built-in shelves of colored potion bottles visible through the front window, hanging herb racks, copper pipes and a distinctive small rooftop vent.

**B05 — Bookshop**  
Filename: `shop-bookshop-05.png`  
A compact bookshop with a tall pointed bay window, carved book-shaped stone relief, two floors of mullioned windows, a narrow balcony, a deep recessed door and a steep roof with one dormer. No readable lettering.

**B06 — Tailor and Textile House**  
Filename: `shop-tailor-06.png`  
A narrow artisan shop with a broad upper window displaying mannequins and folded textiles, projecting fabric awnings, a timber sign bracket with a spool emblem, colorful cloth rolls visible inside and a small rooftop drying rail.

**B07 — Flower Shop**  
Filename: `shop-florist-07.png`  
A greenhouse-fronted flower shop with a curved glass bay, brass mullions, built-in exterior flower troughs, a half-glazed arched door, a small copper roof lantern and abundant but orderly potted flowers attached to the facade.

**B08 — General Store**  
Filename: `shop-general-store-08.png`  
A broad-fronted village store with a recessed double entrance, two large display windows, a timber canopy, a loading side door, stacked crates integrated into the covered entry and a clear striped awning.

**B09 — Fishmonger**  
Filename: `shop-fishmonger-09.png`  
A coastal market shop with a blue-grey tiled roof, wide tiled service counter, arched display windows, carved fish emblem, washable stone lower facade, rope details and a small side cold-storage door. No fish market scene.

**B10 — Blacksmith Shop**  
Filename: `shop-blacksmith-10.png`  
A robust smithy with a tall forge chimney, large open arched workshop entrance, heavy timber lintel, stone fireproof lower walls, visible anvil silhouette and hanging metalwork inside, roof ventilator and iron brackets.

### C. Civic, education and community buildings

**C01 — Artisan Guildhall**  
Filename: `civic-artisan-guildhall-01.png`  
A civic guildhall with a tall central gable and an offset bell tower. The open belfry has arched openings and a clearly visible bronze bell; add a large arched entry, stone supports, timber roof framing and an abstract guild crest.

**C02 — Town Hall**  
Filename: `civic-town-hall-02.png`  
A symmetrical but richly detailed town hall with a broad central staircase, three arched entry doors, a raised clock pavilion, a small rooftop cupola, stone pilasters, a formal balcony and a clear civic crest without letters.

**C03 — Public Library**  
Filename: `civic-public-library-03.png`  
A broad scholarly building with a central arched entrance, tall repeated reading-room windows, a raised central roof lantern, carved stone book motifs, side wings and a layered slate roof. No readable text.

**C04 — Academy**  
Filename: `civic-academy-04.png`  
A multi-wing academy with a central entrance tower, two lower classroom wings, repeated tall windows, a covered arcade, steep roofs and a small observatory-like rooftop classroom. The wings must form one coherent building.

**C05 — Community Centre**  
Filename: `civic-community-centre-05.png`  
A welcoming low civic hall with a large timber truss roof, a broad glazed entrance, covered porch, side meeting-room wing, accessible ramp and a small roof garden integrated into the architecture.

**C06 — Museum**  
Filename: `civic-museum-06.png`  
A prestigious museum with a broad stone facade, monumental central stair, a large circular skylight dome, tall display windows, sculpted cornice and two distinct side galleries. No statues or scenery outside the building.

**C07 — Theatre**  
Filename: `civic-theatre-07.png`  
A dramatic theatre with a curved front facade, tall arched entrance doors, a prominent marquee structure without text, a raised stage-tower volume, decorative copper roof trim and side exit doors.

**C08 — Music Conservatory**  
Filename: `civic-music-conservatory-08.png`  
An elegant music school with a central glass atrium, curved acoustic roof forms, tall arched rehearsal-room windows, a small rooftop bell/chime feature and carved instrument motifs integrated into the stone facade.

**C09 — Hospital / Infirmary**  
Filename: `civic-infirmary-09.png`  
A calm two-wing infirmary with a clear central entrance, covered patient drop-off porch, many evenly spaced windows, a small rooftop ventilation tower, pale stone and warm timber, plus a simple medical emblem without text.

**C10 — Fire and Rescue Station**  
Filename: `civic-rescue-station-10.png`  
A practical civic station with two tall arched vehicle bays, a small upper watch tower, roof siren platform, robust brick-and-stone construction, side personnel entrance and a clear bell/emblem panel. No vehicles.

### D. Workshops, industry and production

**D01 — Clockwork Workshop**  
Filename: `ind-clockwork-workshop-01.png`  
A sturdy workshop with a pronounced sawtooth roof and three glazed roof monitors, tall masonry flue, reinforced stone-and-timber walls, wide heavy double doors, high work windows, iron brackets and a circular gear emblem.

**D02 — Carpenter Workshop**  
Filename: `ind-carpenter-workshop-02.png`  
A long timber workshop with a broad side loading door, open covered work porch, visible stacked timber behind a slatted screen, roof sawtooth vents, a sturdy stone base and a small upper loft.

**D03 — Pottery Kiln House**  
Filename: `ind-pottery-kiln-03.png`  
A pottery works with a large rounded kiln chamber integrated into one side, a tall exhaust chimney, a broad arched loading door, small glazed drying windows, clay-colored roof tiles and a covered side work area.

**D04 — Glassworks**  
Filename: `ind-glassworks-04.png`  
A tall industrial glasshouse with a high arched furnace hall, multiple brick chimneys, repeated narrow clerestory windows, metal roof trusses, a wide loading door and glowing furnace windows. No smoke cloud or industrial landscape.

**D05 — Textile Mill**  
Filename: `ind-textile-mill-05.png`  
A long multi-bay mill with repeated tall factory windows, a distinctive sawtooth roof, a square brick chimney, a raised water-tank structure and a covered loading entrance. Clear horizontal industrial massing.

**D06 — Windmill Workshop**  
Filename: `ind-windmill-workshop-06.png`  
A compact stone windmill building with a tall tapered tower, four large timber sails attached to the roof hub, a conical cap, small arched windows and a lower attached workshop wing. Sails fully visible and not cropped.

**D07 — Watermill**  
Filename: `ind-watermill-07.png`  
A timber-and-stone mill house with a large side-mounted wooden waterwheel integrated into its structure, a steep roof, loading loft doors, a stone channel outlet and visible mechanical gearing. No river background.

**D08 — Foundry**  
Filename: `ind-foundry-08.png`  
A heavy foundry with a broad arched furnace hall, two tall industrial chimneys, iron roof trusses, reinforced stone walls, a large double loading gate and small orange-lit furnace windows.

**D09 — Airship Repair Hangar**  
Filename: `ind-airship-hangar-09.png`  
A tall elongated hangar with a huge ribbed arched roof, enormous segmented sliding doors, a side engineering tower, overhead gantry rails and a small attached workshop. No airship or sky.

**D10 — Inventor Laboratory**  
Filename: `ind-inventor-lab-10.png`  
A whimsical but believable laboratory with an asymmetrical roof, glass rooftop apparatus, copper pipes, a tall exhaust stack, reinforced workshop doors, circular porthole windows and a small side annex.

### E. Gardens, nature and animal care

**E01 — Glasshouse Conservatory**  
Filename: `nature-glasshouse-01.png`  
A stone-and-timber conservatory with a large curved glass-vault wing, slender aged-brass ribs, many individual glass panes, visible planting benches, a ridge ventilator, copper gutters and an arched glazed entrance. It must read as a greenhouse, not a cottage with big windows.

**E02 — Sunroom Garden House**  
Filename: `nature-sunroom-house-02.png`  
A small stone garden house joined to a tall curved glazed conservatory wing, visible structural ribs and indoor plants, an integrated raised masonry planter and a flower box beneath a cottage window.

**E03 — Botanical Research Centre**  
Filename: `nature-botanical-centre-03.png`  
A larger botanical building with a central glass dome, two attached curved greenhouse wings, a stone entrance pavilion, metal structural ribs and a rooftop ventilation lantern. Keep all wings joined into one coherent complex.

**E04 — Ranger Lodge**  
Filename: `nature-ranger-lodge-04.png`  
A sturdy forest lodge with a broad timber porch, steep cedar roof, stone chimney, elevated lookout balcony, log-store wing and carved leaf emblem. No forest background.

**E05 — Herbalist Cabin**  
Filename: `nature-herbalist-cabin-05.png`  
A rustic cottage with a clearly attached lower drying lean-to, drying rail fixed to the wall, hanging herb bundles, round apothecary window, built-in plant shelves, vine-covered timber and stone chimney.

**E06 — Animal Sanctuary**  
Filename: `nature-animal-sanctuary-06.png`  
A calm sanctuary building with a central reception house, two attached low care wings, large arched ventilated windows, covered outdoor pen integrated into the structure and a green tiled roof. No animals.

**E07 — Beekeeper House**  
Filename: `nature-beekeeper-house-07.png`  
A small apiary workshop with a broad covered veranda, honey-colored timber, ventilated upper loft, integrated honey extraction room, multiple hive-storage alcoves built into the side wing and a bee emblem. No bees or landscape.

**E08 — Seed Bank**  
Filename: `nature-seed-bank-08.png`  
A secure botanical archive with a compact stone core, a glazed seed-vault wing, copper roof vents, narrow high windows, a circular seed-pattern window and a sturdy double entry door.

**E09 — Orchard Packing House**  
Filename: `nature-orchard-packing-house-09.png`  
A long rustic packing house with a broad covered loading porch, upper ventilated drying loft, large sliding timber doors, stone lower walls and an attached cold-storage room.

**E10 — Mushroom Conservatory**  
Filename: `nature-mushroom-conservatory-10.png`  
A low arched glass-and-stone conservatory with opaque shaded roof panels, curved glass side walls, humidifying copper pipes, tiered growing shelves visible inside and a small service annex.

### F. Astral, magical and multiverse landmarks

**F01 — Astral Dome Observatory**  
Filename: `magic-astral-observatory-01.png`  
A large octagonal stone observatory with a broad faceted drum and dominant ribbed astronomical dome, visible brass orbit ring, projecting telescope platform, narrow arched windows, engraved star details and layered copper trim.

**F02 — Meridian Clocktower**  
Filename: `magic-meridian-clocktower-02.png`  
A tall slender astronomical clocktower with a narrow stone shaft, large circular star-clock face with decorative marks only, upper window gallery, copper onion-shaped cap and fine finial. Much taller and narrower than a dome observatory.

**F03 — Moon Archive**  
Filename: `magic-moon-archive-03.png`  
A monumental archive with stepped hipped roof masses, raised clerestory, large circular moon-rose window, stone buttresses and a carved constellation frieze wrapping the upper facade. Pale limestone and deep-indigo roof details.

**F04 — Portal Gatehouse**  
Filename: `magic-portal-gatehouse-04.png`  
A substantial stone gatehouse built around one enormous circular portal frame, flanked by two asymmetrical towers, layered carved arch stones, brass inlays, stairs and a small control chamber. The portal opening is empty and transparent; no glowing blob or landscape inside.

**F05 — Rune Observatory**  
Filename: `magic-rune-observatory-05.png`  
A compact magical observatory with a hexagonal base, six narrow arched windows, a faceted crystal-like roof lantern, engraved geometric rune bands and a small side telescope turret. Architectural, not a floating crystal.

**F06 — Enchanter's Tower**  
Filename: `magic-enchanter-tower-06.png`  
A tall asymmetrical stone tower with a spiral exterior stair, small projecting study rooms, a steep segmented roof, one glowing stained-glass window and restrained brass arcane instruments integrated into the facade.

**F07 — Elemental Shrine**  
Filename: `magic-elemental-shrine-07.png`  
A small monumental shrine with four distinct stone corner pillars, a layered floating-looking but structurally supported roof, a central arched sanctuary opening and carved motifs for four natural elements. No characters or energy effects.

**F08 — Multiverse Embassy**  
Filename: `magic-multiverse-embassy-08.png`  
A prestigious embassy with a central circular atrium, four attached architectural wings representing different worlds through distinct roof forms and materials, a grand stair, four entry arches and a unified central dome. The wings must feel like one planned building.

**F09 — Crystal Resonance Hall**  
Filename: `magic-crystal-hall-09.png`  
A broad ceremonial hall with a stone foundation, tall faceted translucent crystal roof lanterns integrated into the structure, ribbed side windows, a large central entry and restrained violet-blue metal accents. No floating crystals.

**F10 — Celestial Conservatory**  
Filename: `magic-celestial-conservatory-10.png`  
A glass-roofed star research pavilion with a circular central dome, radial copper ribs, four small corner lanterns, arched stone entry and an integrated rooftop observation deck.

### G. Coastal, river, canal and transport buildings

**G01 — Harbour Boathouse**  
Filename: `transport-harbour-boathouse-01.png`  
A waterside boathouse with an oversized boat-shaped arched opening occupying most of the lower facade, two guest-room windows above, robust timber lintels, a projecting dock built into its base, visible dock planks and mooring cleats. No boat or water backdrop.

**G02 — Riverside Ferry Terminal**  
Filename: `transport-ferry-terminal-02.png`  
A long waterside terminal with a broad covered passenger arcade, repeated timber columns, a raised clock pavilion, a side ticket hall and an integrated low boarding platform. No boats, water or people.

**G03 — Canal Lock House**  
Filename: `transport-canal-lock-house-03.png`  
A compact stone lock-keeper's house with a small upper lookout room, steep tiled roof, timber balcony, heavy water-control gate machinery integrated into the side wall and a stone platform base. No canal scenery.

**G04 — Lighthouse**  
Filename: `transport-lighthouse-04.png`  
A tall tapered coastal lighthouse with a broad stone base, narrow vertical windows, a prominent glazed lantern room, copper gallery railing and a small attached keeper's cottage. The lantern room and gallery must be fully visible.

**G05 — Mountain Cable Station**  
Filename: `transport-cable-station-05.png`  
A mountain transit station with a broad timber-and-stone terminal hall, large glazed gable, elevated cable machinery tower, covered passenger platform and roof braces. No cable cars or mountains.

**G06 — Airship Dock Tower**  
Filename: `transport-airship-dock-06.png`  
A tall mooring tower with a reinforced stone shaft, upper circular docking platform, multiple metal anchor arms, a small glazed control room and a lower service building attached to the base. No airship.

**G07 — Railway Station**  
Filename: `transport-railway-station-07.png`  
A charming station with a long platform canopy, central clock gable, brick-and-timber ticket hall, repeated arched windows, roof trusses and a side baggage wing. No train or tracks.

**G08 — Wayfarer Rest Stop**  
Filename: `transport-wayfarer-rest-stop-08.png`  
A small roadside waystation with a broad covered porch, stable-like side wing, upper hayloft doors, stone trough integrated into the facade, timber sign bracket and a sturdy tiled roof. No road or animals.

### H. Hospitality, leisure and visitor facilities

**H01 — Willowbank Inn**  
Filename: `leisure-willowbank-inn-01.png`  
A welcoming two-storey inn with a broad hipped roof and exactly three prominent guest-room dormers, deep continuous social veranda, substantial timber posts and balusters, paired warm lanterns, a hanging willow-leaf emblem and distinct guest-room windows.

**H02 — Riverside Bathhouse**  
Filename: `leisure-bathhouse-02.png`  
A tranquil bathhouse with a low layered roof, two small steam-vent towers, a central arched entrance, screened side bathing wings, timber veranda and stone foundation. No steam cloud or water scenery.

**H03 — Grand Hotel**  
Filename: `leisure-grand-hotel-03.png`  
A large elegant hotel with a central entrance pavilion, symmetrical side wings, a projecting multi-level balcony, repeated guest windows, a rooftop cupola and a broad covered arrival porch. Must look larger and more formal than a village inn.

**H04 — Restaurant**  
Filename: `leisure-restaurant-04.png`  
A distinctive restaurant with a wide glazed dining facade, deep covered terrace integrated into the building, a tall kitchen chimney, a roof lantern and warm interior lighting. No outdoor scenery or dining characters.

**H05 — Festival Pavilion**  
Filename: `leisure-festival-pavilion-05.png`  
An open-sided but structurally complete festival pavilion with a dramatic layered roof, carved timber columns, raised central stage, side dressing-room wing and decorative hanging lantern brackets. No people or festival scene.

**H06 — Bathing and Spa House**  
Filename: `leisure-spa-house-06.png`  
A refined spa building with a central domed relaxation hall, two low side wings, arched privacy windows, a covered entrance porch and restrained stone water motifs integrated into the facade.

**H07 — Adventure Lodge**  
Filename: `leisure-adventure-lodge-07.png`  
A rugged two-storey lodge with a huge timber gable, stone hearth chimney, covered gear-storage wing, upper lookout balcony and broad porch with heavy structural beams.

**H08 — Observatory Guesthouse**  
Filename: `leisure-observatory-guesthouse-08.png`  
A small guesthouse attached to a compact rooftop star-viewing cupola, with a curved roof dormer, arched upper windows, a covered porch and copper telescope slit. It is hospitality architecture, not a major observatory.

### I. Utility, storage and infrastructure

**I01 — Warehouse**  
Filename: `utility-warehouse-01.png`  
A broad rectangular stone-and-timber warehouse with a tall central loading door, upper hoist beam and pulley, small clerestory windows, a side service door, deep roof eaves and reinforced corner stones.

**I02 — Granary**  
Filename: `utility-granary-02.png`  
A raised timber granary with a stone pier foundation, ventilated wall slats, a steep rain-shedding roof, a small loading loft door and external grain chute integrated into the side.

**I03 — Water Tower**  
Filename: `utility-water-tower-03.png`  
A tall stone-and-timber utility tower supporting a large enclosed water tank beneath a steep protective roof, with a visible support frame, maintenance balcony, ladder and pipework.

**I04 — Pump House**  
Filename: `utility-pump-house-04.png`  
A compact stone utility building with a tall vent stack, visible copper pipework, a large arched machinery door, small inspection windows and a raised service platform.

**I05 — Power Generator Hall**  
Filename: `utility-generator-hall-05.png`  
A sturdy industrial utility hall with a central roof monitor, two side exhaust stacks, reinforced double doors, narrow ventilation windows and a clearly attached transformer/service annex. No cables stretching into a scene.

**I06 — Recycling and Craft Depot**  
Filename: `utility-recycling-depot-06.png`  
A practical depot with a broad covered sorting bay, three distinct arched storage openings, a small office facade, timber loading platform and a segmented roof with clerestory vents. No loose piles of trash.

**I07 — Archive Storage Vault**  
Filename: `utility-storage-vault-07.png`  
A secure stone vault with thick buttressed walls, a heavy circular metal door, narrow high windows, a layered defensive roof and a small attached records office.

**I08 — Maintenance Depot**  
Filename: `utility-maintenance-depot-08.png`  
A functional workshop depot with two large vehicle-height service bays, an upper parts loft, a side tool room, a roof ventilator and reinforced stone corner piers. No vehicles.

### J. Future expansion — exotic regional and world-specific architecture

**J01 — Desert Caravanserai**  
Filename: `region-desert-caravanserai-01.png`  
A desert inn built around a central open courtyard, with thick sun-washed sandstone walls, a monumental pointed entry arch, shaded arcades, small upper balconies, a stepped parapet and a low domed corner pavilion. No desert landscape.

**J02 — Oasis Water Court**  
Filename: `region-oasis-water-court-02.png`  
A refined oasis public house with a central arched hall, four shaded corner loggias, patterned stone screens, a shallow roof dome and integrated water-channel details carved into the base. No water backdrop.

**J03 — Snowbound Lodge**  
Filename: `region-snowbound-lodge-03.png`  
A large cold-region lodge with a steep multi-layered roof, heavy timber braces, stone hearth chimney, enclosed upper walkway, snow-shedding eaves and a covered entrance tunnel. No snow landscape.

**J04 — Volcanic Forge Temple**  
Filename: `region-volcanic-forge-04.png`  
A monumental basalt-and-copper forge with angular buttresses, a tall heat chimney, a broad arched furnace entrance, ribbed roof vents and glowing narrow furnace windows. No lava landscape.

**J05 — Floating-Island Anchor House**  
Filename: `region-sky-anchor-house-05.png`  
A sturdy fantasy building with a broad stone-and-timber main house, a tall central anchor mast, four structural tether pylons attached to the roofline and a reinforced lower platform. The structure must stand on a normal isolated ground contact; no floating island base.

**J06 — Cloud Observatory**  
Filename: `region-cloud-observatory-06.png`  
An elegant high-altitude observatory with a white stone circular base, a pale-blue glass dome, four slim corner towers, brass telescope fittings and a ring-shaped rooftop walkway. No clouds or sky.

**J07 — Ancient Tree Sanctuary**  
Filename: `region-tree-sanctuary-07.png`  
A sanctuary architecturally integrated around a massive stylized tree trunk, with a stone circular lower hall, timber balconies wrapping the trunk, small roofed side chambers and root-like structural buttresses. The tree is part of the building, not a background.

**J08 — Deep-Forest Canopy Hall**  
Filename: `region-canopy-hall-08.png`  
A multi-level woodland hall with elevated timber platforms, covered bridges attached to the structure, curved cedar roofs, a central lookout pavilion and thick structural columns resembling grown timber. Isolated, no forest background.

**J09 — Crystal Cavern Research Hall**  
Filename: `region-crystal-research-hall-09.png`  
A subterranean research building with a low stone main hall, faceted crystal skylights embedded into the roof, reinforced arch supports, glowing mineral display windows and a compact side laboratory. No cavern background.

**J10 — Ancient Ruin Reclaimed**  
Filename: `region-reclaimed-ruin-10.png`  
A restored ancient stone complex combining broken old masonry with new timber supports, a partially open roof, a clear functioning entrance, a small attached workshop and carefully integrated climbing plants. The building remains structurally readable and complete.

## 5. Extra variation modifiers — append ONE per reroll

Use one modifier at a time to create controlled diversity without losing the shared art direction:

- **V1 — More ornate:** add carved lintels, shaped brackets, decorative ridge tiles, detailed ironwork and subtle stained glass; preserve the building's silhouette.
- **V2 — More rustic:** emphasize hand-hewn timber, irregular fieldstone, handmade roof shingles and practical repairs; keep construction believable.
- **V3 — More elegant:** use refined stone courses, slender columns, delicate metal railings, precise window rhythm and restrained ornament.
- **V4 — More ancient:** add weathered masonry, repaired stone patches, old carved reliefs and layered historical additions; keep the building maintained and usable.
- **V5 — More botanical:** integrate trellises, attached planters, roof vines, flower boxes and green copper details without hiding doors or windows.
- **V6 — More coastal:** use salt-worn timber, pale stone, blue-grey roof accents, rope fittings and weather-protected shutters; no sea backdrop.
- **V7 — More alpine:** use heavy timber braces, steep roofs, stone plinths and deep eaves; no snow scenery.
- **V8 — More celestial:** add subtle star geometry, brass instruments, moon motifs and dark-blue metal accents; no giant magical effects.
- **V9 — More industrial:** expose structural trusses, riveted metal plates, vents, flues and loading mechanisms; retain a coherent architectural silhouette.
- **V10 — More compact gameplay version:** compress secondary wings and reduce decorative overhang while preserving the main signature silhouette and all functional openings.
- **V11 — Landmark scale:** make the building more monumental, with a taller central mass, stronger roof profile and a more elaborate entrance; still one isolated sprite.
- **V12 — Weathered lived-in:** add subtle age, patched roof tiles, worn steps, repaired plaster and varied wood tones, but no damage that makes the building look abandoned.

## 6. Controlled regional style families

Keep one shared rendering style, but vary the architecture by region. Append one family to a building brief only when that region needs it:

1. **Meadow Storybook Tudor:** half-timber, plaster, steep asymmetrical gables, stone chimneys, leaded windows, flower boxes.
2. **Riverside Canal Craft:** pale stone, painted timber, balconies, docks, arched openings, copper rain chains.
3. **Alpine Timbercraft:** broad eaves, heavy beams, stone lower floors, steep roof planes, carved brackets.
4. **Coastal Merchant:** salt-worn timber, pale masonry, blue-grey roofs, rope hardware, sheltered galleries.
5. **Botanical Conservatory:** curved glass, brass ribs, glazed lanterns, attached planters, integrated growing rooms.
6. **Astral Collegiate:** octagonal drums, domes, clock faces, telescope housings, copper rings, engraved star patterns.
7. **Industrial Artisan:** sawtooth roofs, clerestories, brick chimneys, iron trusses, loading bays and workshop doors.
8. **Ancient Multiverse:** layered stone, unusual but buildable roof profiles, portal frames, geometric motifs and carefully controlled accent colors.

## 7. Asset naming and production rules

- Keep one building per file. Never use a four-building collage or sprite sheet as the final asset.
- Suggested filename pattern: `<region>-<category>-<building-name>-<variant>.png`.
- The first approved image in a style family becomes a camera/material reference, not a silhouette template.
- Create at least two genuinely different silhouette options for important landmarks; select one before generating detail variants.
- Do not make every building a cottage. The brief must control massing: tall tower, long hall, twin wings, courtyard, dome, sawtooth factory, glass vault, stilt structure, broad pavilion, etc.
- Keep roofs, chimneys, domes, antennae and sails inside the canvas. Do not let the model crop the highest feature.
- Keep signs symbolic; image models often produce broken text.
- If the output uses a flat magenta background, remove it carefully and inspect anti-aliased edges around leaves, railings, glass and thin metal details. Prefer a clean alpha if available.
- Do not resize all buildings to the same visual height. Preserve the relative scale of cottages, halls, towers and landmarks.
- Store original full-resolution masters. Create optimized game derivatives separately.
- AI images are visual assets only. Do not let the model invent collision, navigation, interaction, door coordinates, NPC anchors or gameplay logic.

## 8. Game integration contract

The existing world uses a 120×120 tile Nexus City; world-art guideline is 64px source tile art and runtime navigation/collision is 32px. The game camera is elevated three-quarter / isometric-inspired, not a flat top-down map. Keep the visual anchor at the bottom-center of each isolated building and align it to the building's existing world anchor.

For the first 20 fixed Nexus City buildings, preserve the existing stable IDs and collision footprints. Do not change spawn (65,65), NPC IDs/anchors, gateway IDs, estate plot IDs, world schema, player saves or player-built estate renderer to accommodate art. New future buildings should receive new stable IDs and explicit footprint/collision definitions only when they are added to the world map.

**Important:** the first 20 Nexus buildings are the initial city set, not the full asset library. This 100-concept catalog is a design pool for future districts and worlds. Do not add all 100 to the live map automatically; select, name and assign footprints when each district is actually designed.


### K. Additional future civic, spiritual and dimensional structures

**K01 — Monastery of the Four Winds**  
Filename: `future-monastery-four-winds-01.png`  
A peaceful monastery complex formed as one connected building with a central prayer hall, four low cloister wings, a small bell pavilion, repeated timber columns, layered tiled roofs and a central raised lantern. The courtyard is visible from the elevated camera; no monks or landscape.

**K02 — Grand Bank and Treasury**  
Filename: `future-grand-bank-02.png`  
A secure merchant bank with a monumental arched stone entrance, heavy bronze double doors, a broad symmetrical facade, upper counting-room windows, a small domed roof pavilion and reinforced corner masonry. No readable signage or currency symbols.

**K03 — Postal Exchange**  
Filename: `future-postal-exchange-03.png`  
A lively civic post house with a tall central clock gable, two attached sorting wings, repeated parcel-counter windows, a covered loading porch, rooftop signal mast and a distinctive pigeon-free courier emblem. No people, letters or text.

**K04 — Court of Elements**  
Filename: `future-court-of-elements-04.png`  
A ceremonial elemental court with four connected pavilions arranged around a central circular hall, each pavilion having a different roof silhouette and material accent, unified by a continuous stone arcade and a central faceted roof lantern. One coherent building complex, no floating effects.

**K05 — Grand Bridge Gatehouse**  
Filename: `future-bridge-gatehouse-05.png`  
A fortified bridge gatehouse designed as a standalone architectural asset, with two unequal stone towers connected by a broad arched passage, upper timber gallery, small roof turrets, heavy portcullis housing and decorative river-stone masonry. No bridge span or water scenery.

**K06 — Memory Conservatory**  
Filename: `future-memory-conservatory-06.png`  
A quiet archive pavilion with a circular glass roof, four stone buttress piers, a ring of tall narrow windows, a recessed arched entrance and delicate brass frames holding abstract memory-crystal shapes inside the windows. No floating crystals or magical energy beams.
