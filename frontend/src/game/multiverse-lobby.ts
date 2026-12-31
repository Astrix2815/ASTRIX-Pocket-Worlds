import { createWorld, type DecorationType, type PlacedDecoration, type WorldDocument } from '../core/world';
import type { CityFixtureType } from './world-art';
import { getNexusCityResidentPositions, type NexusCityFestivalId } from './nexus-city-life';
import { NEXUS_BUILDING_BLUEPRINTS } from './nexus-building-art';
import { NEXUS_CITY_RIVER_ROUTE, NEXUS_CITY_SAND_ROUTES, sampleNexusCitySpline } from './nexus-city-spline-paths';

export interface LobbyGateway {
  id: string;
  title: string;
  subtitle: string;
  zone: 'game' | 'social' | 'creative';
  destinationReady: boolean;
  x: number;
  y: number;
}

export interface LobbyCityFixture {
  id: string;
  type: CityFixtureType;
  x: number;
  y: number;
  /** Existing reviewed building art/blueprint reused by a non-interactive city-front fixture. */
  buildingId?: string;
  /** Seasonal set dressing is rendered only on its matching town festival. */
  festival?: NexusCityFestivalId;
}

export const NEXUS_CITY_SIZE = Object.freeze({ width: 120, height: 120, tileSize: 32 });

/** Legacy saved tree anchors now visually covered by the newer spaced woods perimeter. */
export function isNexusCityLegacyTreeDecorationId(decorationId:string):boolean{
  return /^city-tree-\d+$/.test(decorationId);
}
export const NEXUS_CITY_SPAWN = Object.freeze({ x: 65, y: 65 });

export interface NexusCityPreviewDistrict {
  id:'central-atrium'|'market-street'|'meadow-homes'|'riverside'|'whispering-woods'|'observatory-hill';
  x:number;
  y:number;
  via?:Readonly<{x:number;y:number}>;
}

export const NEXUS_CITY_PREVIEW_DISTRICTS:readonly NexusCityPreviewDistrict[]=Object.freeze([
  {id:'central-atrium',x:61,y:50},
  {id:'market-street',x:65,y:20},
  {id:'meadow-homes',x:20,y:20},
  {id:'riverside',x:20,y:100,via:{x:18,y:100}},
  {id:'whispering-woods',x:100,y:100},
  {id:'observatory-hill',x:100,y:20}
]);

export const MULTIVERSE_GATEWAYS: readonly LobbyGateway[] = [
  { id: 'genshin', title: 'Genshin Impact', subtitle: 'A world of wind, stars and wandering', zone: 'game', destinationReady: false, x: 52, y: 48 },
  { id: 'hsr', title: 'Honkai: Star Rail', subtitle: 'A railway between distant worlds', zone: 'game', destinationReady: false, x: 60, y: 48 },
  { id: 'zzz', title: 'Zenless Zone Zero', subtitle: 'A city full of neon and hidden paths', zone: 'game', destinationReady: false, x: 68, y: 48 },
  { id: 'wuwa', title: 'Wuthering Waves', subtitle: 'A quiet horizon after the echoes', zone: 'game', destinationReady: false, x: 52, y: 60 },
  { id: 'endfield', title: 'Arknights: Endfield', subtitle: 'A frontier waiting to be explored', zone: 'game', destinationReady: false, x: 68, y: 60 },
  { id: 'storybook', title: 'Multiverse Storybook', subtitle: 'Stories shared across the worlds', zone: 'social', destinationReady: true, x: 52, y: 72 },
  { id: 'community', title: 'Community Commons', subtitle: 'Meet, wave and spend time together', zone: 'social', destinationReady: false, x: 60, y: 72 },
  { id: 'voice', title: 'Voice Plaza', subtitle: 'A place for real-time conversations', zone: 'social', destinationReady: false, x: 68, y: 72 },
  { id: 'creator', title: 'Creator Gallery', subtitle: 'Showcase worlds and character art', zone: 'creative', destinationReady: false, x: 60, y: 54 }
] as const;

export const NEXUS_CITY_FIXTURES: readonly LobbyCityFixture[] = [
  { id: 'city-fountain', type: 'fountain', x: 60, y: 60 },
  { id: 'atrium-bench-west', type: 'bench', x: 44, y: 60 },
  { id: 'atrium-bench-east', type: 'bench', x: 76, y: 60 },
  { id: 'atrium-bench-north', type: 'bench', x: 60, y: 42 },
  { id: 'atrium-bench-south', type: 'bench', x: 60, y: 78 },
  { id: 'atrium-lamp-nw', type: 'lamp', x: 46, y: 46 },
  { id: 'atrium-lamp-ne', type: 'lamp', x: 74, y: 46 },
  { id: 'atrium-lamp-sw', type: 'lamp', x: 46, y: 74 },
  { id: 'atrium-lamp-se', type: 'lamp', x: 74, y: 74 },
  { id: 'market-stall-a', type: 'market-stall', x: 48, y: 8 },
  { id: 'market-stall-b', type: 'market-stall', x: 72, y: 8 },
  { id: 'market-stall-c', type: 'market-stall', x: 48, y: 34 },
  { id: 'market-stall-d', type: 'market-stall', x: 72, y: 34 },
  // The unused cells in the sixteen-piece art sheet now become lived-in market props.
  { id: 'market-cafe-table-west', type: 'cafe-table', x: 56, y: 28 },
  { id: 'market-cafe-table-east', type: 'cafe-table', x: 64, y: 28 },
  { id: 'market-flower-cart', type: 'flower-cart', x: 40, y: 24 },
  { id: 'atrium-notice-board', type: 'notice-board', x: 48, y: 84 },
  { id: 'meadow-planter-a', type: 'planter', x: 8, y: 34 },
  { id: 'meadow-planter-b', type: 'planter', x: 32, y: 34 },
  { id: 'river-bridge-west', type: 'bridge', x: 40, y: 92 },
  { id: 'river-bridge-east', type: 'bridge', x: 80, y: 92 },
  { id: 'river-waterfall-west', type: 'waterfall', x: 34, y: 94 },
  { id: 'river-waterfall-east', type: 'waterfall', x: 90, y: 96 },
  { id: 'meadow-plot-fence-north', type: 'fence', x: 10, y: 38 },
  { id: 'meadow-plot-fence-west', type: 'fence', x: 6, y: 43 },
  { id: 'meadow-plot-fence-east', type: 'fence', x: 14, y: 43 },
  { id: 'meadow-plot-fence-south', type: 'fence', x: 10, y: 48 },
  { id: 'river-lamp-a', type: 'lamp', x: 8, y: 112 },
  { id: 'river-lamp-b', type: 'lamp', x: 32, y: 112 },
  { id: 'observatory-sign', type: 'sign', x: 100, y: 8 },
  { id: 'observatory-lamp-a', type: 'lamp', x: 88, y: 32 },
  { id: 'observatory-lamp-b', type: 'lamp', x: 112, y: 32 },
  { id: 'woods-sign', type: 'sign', x: 100, y: 112 },
  { id: 'woods-planter-a', type: 'planter', x: 88, y: 86 },
  { id: 'woods-planter-b', type: 'planter', x: 112, y: 86 },
  { id: 'meadow-district-sign', type: 'sign', x: 20, y: 40 },
  { id: 'market-district-sign', type: 'sign', x: 60, y: 40 },
  { id: 'riverside-district-sign', type: 'sign', x: 20, y: 80 },
  { id: 'central-district-sign', type: 'sign', x: 60, y: 82 },
  // New scenic dressing gives each district its own garden, foliage and landmark rhythm.
  { id: 'meadow-flower-border-a', type: 'flower-bed', x: 10, y: 40 },
  { id: 'meadow-shrub-corner', type: 'shrub', x: 36, y: 42 },
  { id: 'market-entry-banner-west', type: 'banner', x: 40, y: 36 },
  { id: 'market-entry-banner-east', type: 'banner', x: 80, y: 36 },
  { id: 'market-courtyard-flowers', type: 'flower-bed', x: 58, y: 38 },
  { id: 'observatory-forecourt-rock', type: 'rock', x: 84, y: 44 },
  { id: 'observatory-garden-shrub', type: 'shrub', x: 114, y: 42 },
  { id: 'riverside-reeds-west', type: 'reeds', x: 4, y: 100 },
  { id: 'riverside-reeds-east', type: 'reeds', x: 18, y: 114 },
  { id: 'riverside-flower-terrace', type: 'flower-bed', x: 34, y: 82 },
  { id: 'woods-edge-shrub-west', type: 'shrub', x: 84, y: 84 },
  { id: 'woods-edge-shrub-east', type: 'shrub', x: 114, y: 82 },
  { id: 'woods-clearing-rock', type: 'rock', x: 106, y: 114 },
  { id: 'woods-moonflower-bed', type: 'flower-bed', x: 98, y: 82 },
  // Small rest and lighting landmarks make the inter-district greenways feel lived in.
  { id: 'meadow-garden-bench', type: 'bench', x: 36, y: 72 },
  { id: 'meadow-east-lamp', type: 'lamp', x: 38, y: 44 },
  { id: 'market-west-lamp', type: 'lamp', x: 40, y: 40 },
  { id: 'market-east-lamp', type: 'lamp', x: 80, y: 40 },
  { id: 'observatory-overlook-bench', type: 'bench', x: 114, y: 48 },
  { id: 'riverside-garden-lamp', type: 'lamp', x: 36, y: 80 },
  { id: 'riverside-walkway-bench', type: 'bench', x: 40, y: 82 },
  { id: 'woods-entry-lamp', type: 'lamp', x: 84, y: 80 },
  { id: 'woods-clearing-bench', type: 'bench', x: 80, y: 82 },
  // A landscaped ring makes the atrium read as a town square, not an empty paved disk.
  { id: 'atrium-west-flower-border', type: 'flower-bed', x: 38, y: 60 },
  { id: 'atrium-east-flower-border', type: 'flower-bed', x: 92, y: 60 },
  { id: 'atrium-west-garden-shrub', type: 'shrub', x: 40, y: 72 },
  { id: 'atrium-east-garden-shrub', type: 'shrub', x: 90, y: 72 },
  { id: 'atrium-north-planter', type: 'planter', x: 54, y: 38 },
  { id: 'atrium-south-planter', type: 'planter', x: 66, y: 90 },
  { id: 'atrium-west-lantern', type: 'lamp', x: 36, y: 64 },
  { id: 'atrium-east-lantern', type: 'lamp', x: 94, y: 64 },
  // ASTRIX Observatory: a central armillary sphere with four flanking crystal pylons.
  { id: 'observatory-orrery', type: 'astral-orrery', x: 100, y: 20 },
  { id: 'observatory-crystal-northwest', type: 'astral-crystal', x: 88, y: 14 },
  { id: 'observatory-crystal-northeast', type: 'astral-crystal', x: 112, y: 14 },
  { id: 'observatory-crystal-southwest', type: 'astral-crystal', x: 88, y: 26 },
  { id: 'observatory-crystal-southeast', type: 'astral-crystal', x: 112, y: 26 },
  // Star lamps mark the quiet greenway entrances without occupying resident anchors.
  { id: 'market-star-lantern', type: 'star-lantern', x: 84, y: 18 },
  { id: 'meadow-star-lantern', type: 'star-lantern', x: 36, y: 52 },
  { id: 'riverside-star-lantern', type: 'star-lantern', x: 38, y: 112 },

  // Layered planting pockets at district edges make the routes feel cultivated.
  { id:'meadow-shrub-west-entry',type:'shrub',x:2,y:38 },
  { id:'meadow-flower-east-entry',type:'flower-bed',x:38,y:38 },
  { id:'meadow-planter-west-lane',type:'planter',x:2,y:58 },
  { id:'meadow-shrub-east-lane',type:'shrub',x:38,y:58 },
  { id:'market-flower-west-edge',type:'flower-bed',x:40,y:12 },
  { id:'market-shrub-east-edge',type:'shrub',x:82,y:12 },
  { id:'market-planter-west-arc',type:'planter',x:40,y:28 },
  { id:'market-flower-east-arc',type:'flower-bed',x:82,y:28 },
  { id:'atrium-shrub-west-approach',type:'shrub',x:40,y:44 },
  { id:'atrium-shrub-east-approach',type:'shrub',x:82,y:44 },
  { id:'atrium-flower-west-garden',type:'flower-bed',x:44,y:76 },
  { id:'atrium-flower-east-garden',type:'flower-bed',x:82,y:72 },
  { id:'atrium-planter-north-west',type:'planter',x:52,y:38 },
  { id:'atrium-planter-north-east',type:'planter',x:68,y:38 },
  { id:'atrium-planter-south-west',type:'planter',x:52,y:84 },
  { id:'atrium-planter-south-east',type:'planter',x:68,y:84 },
  { id:'observatory-shrub-west-approach',type:'shrub',x:84,y:8 },
  { id:'observatory-flower-east-approach',type:'flower-bed',x:116,y:8 },
  { id:'observatory-planter-west-terrace',type:'planter',x:84,y:48 },
  { id:'observatory-shrub-east-terrace',type:'shrub',x:116,y:48 },
  { id:'observatory-flower-west-walk',type:'flower-bed',x:84,y:64 },
  { id:'observatory-planter-east-walk',type:'planter',x:116,y:64 },
  { id:'riverside-shrub-west-entry',type:'shrub',x:4,y:82 },
  { id:'riverside-flower-east-entry',type:'flower-bed',x:38,y:82 },
  { id:'riverside-planter-west-dock',type:'planter',x:4,y:114 },
  { id:'riverside-shrub-east-promenade',type:'shrub',x:38,y:114 },
  { id:'woods-shrub-west-entry',type:'shrub',x:84,y:88 },
  { id:'woods-flower-east-entry',type:'flower-bed',x:116,y:88 },
  { id:'woods-planter-west-clearing',type:'planter',x:84,y:116 },
  { id:'woods-shrub-east-clearing',type:'shrub',x:116,y:116 },
  // Visual-only understory clusters deepen the districts without adding
  // walk blockers or changing any saved resident, gateway or estate anchor.
  { id:'atrium-northwest-blossoms',type:'flower-bed',x:42,y:48 },
  { id:'atrium-northeast-planter',type:'planter',x:78,y:48 },
  { id:'atrium-southwest-shrub',type:'shrub',x:42,y:72 },
  { id:'atrium-southeast-flowers',type:'flower-bed',x:78,y:72 },
  { id:'meadow-west-herb-planter',type:'planter',x:4,y:18 },
  { id:'meadow-east-flower-border',type:'flower-bed',x:36,y:18 },
  { id:'meadow-west-shrub-border',type:'shrub',x:4,y:30 },
  { id:'meadow-east-stone-garden',type:'rock',x:36,y:30 },
  { id:'market-west-north-flowers',type:'flower-bed',x:38,y:12 },
  { id:'market-east-north-planter',type:'planter',x:86,y:12 },
  { id:'market-west-south-shrub',type:'shrub',x:38,y:28 },
  { id:'market-east-south-rock',type:'rock',x:86,y:28 },
  { id:'observatory-west-star-garden',type:'flower-bed',x:84,y:16 },
  { id:'observatory-east-star-planter',type:'planter',x:116,y:16 },
  { id:'observatory-west-south-rock',type:'rock',x:88,y:52 },
  { id:'observatory-east-south-shrub',type:'shrub',x:116,y:56 },
  { id:'riverside-west-north-reeds',type:'reeds',x:4,y:86 },
  { id:'riverside-east-north-flowers',type:'flower-bed',x:36,y:86 },
  { id:'riverside-west-south-rock',type:'rock',x:4,y:116 },
  { id:'riverside-east-south-shrub',type:'shrub',x:36,y:116 },
  { id:'woods-west-clearing-rock',type:'rock',x:84,y:104 },
  { id:'woods-south-moonflower-bed',type:'flower-bed',x:100,y:116 },
  { id:'woods-north-clearing-shrub',type:'shrub',x:100,y:80 },
  { id:'woods-east-approach-planter',type:'planter',x:116,y:100 },
  // Ten identity-stable pixel trees frame the woods clearing, including two north-edge canopy trees for visible coverage.
  // These remain visual-only decorations and do not create collision or navigation blockers.
  { id:'woods-tree-01',type:'tree',x:92,y:100 },
  { id:'woods-tree-02',type:'tree',x:112,y:100 },
  { id:'woods-tree-03',type:'tree',x:80,y:80 },
  { id:'woods-tree-04',type:'tree',x:116,y:80 },
  { id:'woods-tree-05',type:'tree',x:80,y:96 },
  { id:'woods-tree-06',type:'tree',x:116,y:96 },
  { id:'woods-tree-07',type:'tree',x:88,y:108 },
  { id:'woods-tree-08',type:'tree',x:104,y:112 },
  // North-edge canopy trees frame the clearing without touching paths or resident stations.
  { id:'woods-tree-09',type:'tree',x:92,y:90 },
  { id:'woods-tree-10',type:'tree',x:108,y:90 },
  { id:'meadow-tree-09',type:'tree',x:6,y:14 },
  { id:'market-tree-10',type:'tree',x:90,y:6 },
  { id:'riverside-tree-11',type:'tree',x:6,y:90 },
  { id:'observatory-tree-12',type:'tree',x:116,y:6 },
  // Heartroot belongs to the Central Atrium. Keep the stable fixture IDs,
  // but bring its grounded base into the plaza camera neighborhood.
  { id:'nexus-world-tree',type:'world-tree',x:68,y:68 },
  { id:'world-tree-songbird',type:'songbird',x:68,y:56 },
  { id:'world-tree-bird-nest',type:'bird-nest',x:74,y:60 },
  { id:'world-tree-butterfly-a',type:'butterfly',x:62,y:78 },
  { id:'world-tree-butterfly-b',type:'butterfly',x:78,y:78 },
  { id:'world-tree-squirrel',type:'squirrel',x:72,y:72 },
  { id:'meadow-rabbit',type:'rabbit',x:20,y:30 },
  { id:'riverside-pond-fish',type:'pond-fish',x:20,y:108 },
  { id:'woods-firefly-cluster',type:'firefly-cluster',x:104,y:100 },

  // Heartroot's small wish garden keeps the landmark connected to the civic
  // square; all of these are visual-only fixtures and do not block navigation.
  { id:'heartroot-bench-west',type:'bench',x:52,y:68 },
  { id:'heartroot-bench-east',type:'bench',x:78,y:68 },
  { id:'heartroot-planter-west',type:'planter',x:56,y:76 },
  { id:'heartroot-planter-east',type:'planter',x:72,y:78 },
  { id:'heartroot-flower-bed-west',type:'flower-bed',x:56,y:56 },
  { id:'heartroot-flower-bed-east',type:'flower-bed',x:78,y:56 },
  { id:'heartroot-lantern-north',type:'star-lantern',x:64,y:48 },
  { id:'heartroot-wish-sign',type:'sign',x:68,y:78 },
  { id:'heartroot-garden-rock',type:'mossy-stone',x:52,y:76 },

  // Market Street gains small street furniture at the shop approaches rather
  // than another broad strip of paved ground.
  { id:'market-west-awning-lamp',type:'lamp',x:44,y:20 },
  { id:'market-east-awning-lamp',type:'lamp',x:76,y:20 },
  { id:'market-front-bench-west',type:'bench',x:52,y:36 },
  { id:'market-front-bench-east',type:'bench',x:68,y:36 },
  { id:'market-courtyard-herbs',type:'herb-patch',x:56,y:12 },

  // Meadow Homes, Riverside, Observatory and Woods receive recognisable
  // rest/garden/biome pockets while preserving their current resident anchors.
  { id:'meadow-courtyard-bench',type:'bench',x:20,y:58 },
  { id:'meadow-garden-planter-east',type:'planter',x:32,y:58 },
  { id:'meadow-wildflower-border',type:'flower-bed',x:20,y:12 },
  { id:'riverside-promenade-bench-north',type:'bench',x:20,y:88 },
  { id:'riverside-dock-lantern',type:'lamp',x:32,y:104 },
  { id:'riverside-reed-garden',type:'reeds',x:12,y:96 },
  { id:'observatory-step-lantern-west',type:'lamp',x:96,y:40 },
  { id:'observatory-step-lantern-east',type:'lamp',x:108,y:40 },
  { id:'observatory-overlook-planter',type:'planter',x:108,y:56 },
  { id:'woods-mushroom-clearing-west',type:'mushroom-cluster',x:92,y:116 },
  { id:'woods-mossy-log',type:'fallen-log',x:104,y:84 },
  { id:'woods-firefly-lantern',type:'star-lantern',x:116,y:108 },

  // A light canopy layer in the other districts breaks up long green corridors.
  // These fixtures are visual-only and do not move residents or building footprints.
  { id:'meadow-tree-west-edge',type:'tree',x:2,y:24 },
  { id:'meadow-tree-east-edge',type:'tree',x:38,y:24 },
  { id:'market-tree-west-edge',type:'tree',x:38,y:20 },
  { id:'market-tree-east-edge',type:'tree',x:82,y:20 },
  { id:'atrium-tree-west-edge',type:'tree',x:38,y:52 },
  { id:'atrium-tree-east-edge',type:'tree',x:82,y:52 },
  { id:'observatory-tree-west-approach',type:'tree',x:82,y:56 },
  { id:'observatory-tree-east-approach',type:'tree',x:114,y:68 },
  { id:'riverside-tree-west-bank',type:'tree',x:2,y:96 },
  { id:'riverside-tree-west-south-bank',type:'tree',x:2,y:108 },
  // Four-season town props, layered at the district edges as visual-only dressing.
  { id:'meadow-fern-garden',type:'fern',x:10,y:24 },
  { id:'meadow-bloomlight-arch',type:'flower-arch',x:20,y:56,festival:'bloomlight' },
  { id:'market-harvest-crates',type:'harvest-crate',x:60,y:18,festival:'harvest' },
  { id:'market-festival-bunting',type:'festival-bunting',x:60,y:4,festival:'harvest' },
  { id:'atrium-seasonal-bunting',type:'festival-bunting',x:60,y:96,festival:'snowglow' },
  { id:'observatory-star-map-table',type:'star-map-table',x:100,y:36,festival:'starfall' },
  { id:'riverside-flower-arch',type:'flower-arch',x:20,y:96,festival:'bloomlight' },
  { id:'woods-mushroom-ring',type:'mushroom-cluster',x:100,y:104 },
  { id:'woods-snowglow-snowman',type:'snowman',x:108,y:88,festival:'snowglow' },
  { id:'woods-autumn-pumpkin-crate',type:'pumpkin-crate',x:88,y:112,festival:'harvest'},
  { id:'meadow-herb-patch',type:'herb-patch',x:24,y:14 },
  { id:'meadow-wildflower-island',type:'wildflower-island',x:28,y:28 },
  { id:'market-clover-border',type:'clover-patch',x:88,y:24 },
  { id:'market-berry-bush',type:'berry-bush',x:84,y:30 },
  { id:'riverside-cattails',type:'cattails',x:28,y:108 },
  { id:'riverside-lily-pad',type:'lily-pad',x:12,y:104 },
  { id:'woods-fallen-log',type:'fallen-log',x:96,y:116 },
  { id:'woods-mossy-stone',type:'mossy-stone',x:84,y:96},


  // Compact visual-only infill closes the oversized gaps between canonical
  // landmarks. Each small house uses the district's existing architectural
  // family; it does not add collision, save records or new interior IDs.
  { id:'meadow-townhouse-row-01', type:'residential-house', x:16, y:6, buildingId:'city-building-cottage-01' },
  { id:'meadow-townhouse-row-02', type:'residential-house', x:16, y:34, buildingId:'city-building-townhouse-03' },
  { id:'market-workshop-row-01', type:'residential-house', x:65, y:12, buildingId:'city-building-market-workshop-05' },
  { id:'market-workshop-row-02', type:'residential-house', x:68, y:31, buildingId:'city-building-market-workshop-07' },
  { id:'observatory-rowhouse-01', type:'residential-house', x:96, y:2, buildingId:'city-building-observatory-09' },
  { id:'observatory-rowhouse-02', type:'residential-house', x:96, y:50, buildingId:'city-building-observatory-10' },
  { id:'riverside-inn-row-01', type:'residential-house', x:12, y:80, buildingId:'city-building-riverside-inn-13' },
  { id:'riverside-inn-row-02', type:'residential-house', x:28, y:80, buildingId:'city-building-riverside-inn-15' },
  { id:'forest-cabin-row-01', type:'residential-house', x:99, y:74, buildingId:'city-building-forest-cabin-17' },
  { id:'forest-cabin-row-02', type:'residential-house', x:106, y:70, buildingId:'city-building-forest-cabin-18' },
  { id:'atrium-arcade-north-west', type:'residential-house', x:52, y:46, buildingId:'city-building-artisan-guild-08' },
  { id:'atrium-arcade-north-east', type:'residential-house', x:68, y:44, buildingId:'city-building-market-workshop-05' },
  { id:'atrium-arcade-south-west', type:'residential-house', x:46, y:68, buildingId:'city-building-cottage-14' },
  { id:'atrium-arcade-east-walk', type:'residential-house', x:70, y:50, buildingId:'city-building-garden-house-19' },
  // A second infill pass extends the street-facing blocks with the existing reviewed building atlas.
  // These remain render-only frontage pieces: canonical IDs, interiors, collision and saved world data stay unchanged.
  { id:'meadow-townhouse-row-03', type:'residential-house', x:2, y:6, buildingId:'city-building-cottage-01' },
  { id:'meadow-townhouse-row-04', type:'residential-house', x:10, y:6, buildingId:'city-building-townhouse-03' },
  { id:'meadow-townhouse-row-05', type:'residential-house', x:31, y:7, buildingId:'city-building-cottage-01' },
  { id:'meadow-townhouse-row-06', type:'residential-house', x:27, y:11, buildingId:'city-building-cottage-01' },
  { id:'market-shopfront-row-03', type:'residential-house', x:47, y:4, buildingId:'city-building-market-workshop-05' },
  { id:'market-shopfront-row-04', type:'residential-house', x:69, y:4, buildingId:'city-building-market-workshop-06' },
  { id:'market-shopfront-row-05', type:'residential-house', x:42, y:8, buildingId:'city-building-market-workshop-07' },
  { id:'market-shopfront-row-06', type:'residential-house', x:65, y:8, buildingId:'city-building-market-workshop-06' },
  { id:'market-shopfront-row-07', type:'residential-house', x:70, y:12, buildingId:'city-building-market-workshop-07' },
  { id:'market-shopfront-row-08', type:'residential-house', x:47, y:27, buildingId:'city-building-market-workshop-07' },
  { id:'market-shopfront-row-09', type:'residential-house', x:68, y:27, buildingId:'city-building-market-workshop-05' },
  { id:'market-shopfront-row-10', type:'residential-house', x:43, y:31, buildingId:'city-building-market-workshop-06' },
  { id:'atrium-arcade-west-south', type:'residential-house', x:42, y:67, buildingId:'city-building-cottage-14' },
  { id:'atrium-arcade-east-north', type:'residential-house', x:73, y:42, buildingId:'city-building-cottage-14' },
  { id:'atrium-arcade-north-west-row-02', type:'residential-house', x:49, y:42, buildingId:'city-building-cottage-14' },
  { id:'observatory-rowhouse-03', type:'residential-house', x:104, y:39, buildingId:'city-building-observatory-09' },
  { id:'observatory-rowhouse-04', type:'residential-house', x:89, y:48, buildingId:'city-building-observatory-10' },
  { id:'observatory-rowhouse-05', type:'residential-house', x:110, y:69, buildingId:'city-building-observatory-11' },
  { id:'riverside-inn-row-03', type:'residential-house', x:24, y:82, buildingId:'city-building-cottage-14' },
  { id:'riverside-inn-row-04', type:'residential-house', x:26, y:113, buildingId:'city-building-cottage-14' },
  { id:'forest-cabin-row-03', type:'residential-house', x:82, y:111, buildingId:'city-building-forest-cabin-18' },
  { id:'forest-cabin-row-04', type:'residential-house', x:92, y:110, buildingId:'city-building-forest-cabin-18' },
  { id:'forest-cabin-row-05', type:'residential-house', x:96, y:111, buildingId:'city-building-forest-cabin-17' },
  { id:'forest-cabin-row-06', type:'residential-house', x:104, y:91, buildingId:'city-building-forest-cabin-17' }
] as const;

function paintRect(
  world: WorldDocument,
  x: number,
  y: number,
  width: number,
  height: number,
  tile: 'grass' | 'water' | 'stone' | 'sand'
): void {
  for (let row = y; row < y + height; row += 1) {
    for (let column = x; column < x + width; column += 1) {
      if (world.tiles[row]?.[column] !== undefined) world.tiles[row]![column] = tile;
    }
  }
}

function paintEllipse(
  world: WorldDocument,
  centerX: number,
  centerY: number,
  radiusX: number,
  radiusY: number,
  tile: 'grass' | 'water' | 'stone' | 'sand'
): void {
  const left = Math.max(0, Math.floor(centerX - radiusX));
  const right = Math.min(world.width - 1, Math.ceil(centerX + radiusX));
  const top = Math.max(0, Math.floor(centerY - radiusY));
  const bottom = Math.min(world.height - 1, Math.ceil(centerY + radiusY));
  for (let y = top; y <= bottom; y += 1) {
    for (let x = left; x <= right; x += 1) {
      const dx = (x - centerX) / radiusX;
      const dy = (y - centerY) / radiusY;
      if (dx * dx + dy * dy <= 1 && world.tiles[y]?.[x] !== 'water') {
        world.tiles[y]![x] = tile;
      }
    }
  }
}

function paintPath(
  world: WorldDocument,
  points: readonly (readonly [number, number])[],
  width: number,
  tile: 'stone' | 'sand' | 'water'
): void {
  if (points.length < 2 || !Number.isInteger(width) || width < 1) return;
  const minOffset = -Math.floor((width - 1) / 2);
  const maxOffset = minOffset + width - 1;
  for (let index = 1; index < points.length; index += 1) {
    const [startX, startY] = points[index - 1]!;
    const [endX, endY] = points[index]!;
    const steps = Math.max(Math.abs(endX - startX), Math.abs(endY - startY));
    for (let step = 0; step <= steps; step += 1) {
      const progress = steps === 0 ? 0 : step / steps;
      const x = Math.round(startX + (endX - startX) * progress);
      const y = Math.round(startY + (endY - startY) * progress);
      for (let offsetY = minOffset; offsetY <= maxOffset; offsetY += 1) {
        for (let offsetX = minOffset; offsetX <= maxOffset; offsetX += 1) {
          const cellX = x + offsetX;
          const cellY = y + offsetY;
          const current = world.tiles[cellY]?.[cellX];
          if (tile === 'water' ? current !== undefined && current !== 'water' : current === 'grass' || current === 'sand') {
            world.tiles[cellY]![cellX] = tile;
          }
        }
      }
    }
  }
}

function paintSplinePath(
  world: WorldDocument,
  points: readonly (readonly [number, number])[],
  width: number,
  tile: 'stone' | 'sand' | 'water'
): void {
  const samples=sampleNexusCitySpline(points,12).map(({x,y})=>[Math.round(x),Math.round(y)] as const);
  paintPath(world,samples,width,tile);
}

function addDecoration(
  world: WorldDocument,
  id: string,
  type: DecorationType,
  x: number,
  y: number,
  rotation: 0 | 90 | 180 | 270 = 0
): void {
  world.decorations.push({ id, type, x, y, rotation, scale: 1, locked: true } satisfies PlacedDecoration);
}

/**
 * Static world template only. The map remains schema v1 and keeps the 32px
 * navigation grid; the 64px design source is rendered at half scale.
 */
export function createMultiverseLobbyWorld(): WorldDocument {
  const world = createWorld({
    id: 'astrix-multiverse-lobby',
    name: 'ASTRIX Nexus City',
    width: NEXUS_CITY_SIZE.width,
    height: NEXUS_CITY_SIZE.height
  });

  // The land is a continuous meadow first. Roads and plazas are deliberately
  // narrower than the gardens around them, so the city reads as a lived-in town
  // rather than giant blocks of sand and stone.
  paintRect(world, 0, 0, 120, 120, 'grass');
  paintRect(world, 0, 0, 120, 2, 'water');
  paintRect(world, 0, 118, 120, 2, 'water');
  paintRect(world, 0, 0, 2, 120, 'water');
  paintRect(world, 118, 0, 2, 120, 'water');

  // Main avenues, district branches and garden promenades share one authored
  // spline source with the continuous isometric road overlay. The map is still
  // rasterized to the original one-cell-wide walkability paths.
  for(const route of NEXUS_CITY_SAND_ROUTES)paintSplinePath(world,route,1,'sand');

  // Compact civic courts: the plaza, market forecourt and observatory terrace.
  paintEllipse(world, 60, 60, 5.5, 4.6, 'stone');
  // Compact market court leaves room for planted edges and clear storefront approaches.
  paintEllipse(world, 60, 20, 3.5, 2.0, 'stone');
  paintEllipse(world, 100, 20, 5.2, 5.2, 'stone');
  paintEllipse(world, 20, 100, 4.8, 2.8, 'sand');

  // Riverside pond with a pale stone lip; its eastern edge stays clear of the
  // original resident anchors at x=14 and the waterfront footpath.
  paintEllipse(world, 8.5, 102, 5.2, 8.4, 'sand');
  paintEllipse(world, 8.5, 102, 4.4, 7.4, 'stone');
  paintEllipse(world, 8.5, 102, 3.6, 6.3, 'water');
  paintRect(world, 12, 101, 3, 2, 'stone');

  // The Riverside pond feeds a continuous one-cell creek through the south
  // greenway. Both bridge fixtures sit directly on water and are the only
  // walkable crossings, so the scenery and collision map describe the same river.
  paintSplinePath(world,NEXUS_CITY_RIVER_ROUTE,1,'water');
  for (const gateway of MULTIVERSE_GATEWAYS) {
    addDecoration(world, 'lobby-portal-' + gateway.id, 'portal', gateway.x, gateway.y);
  }

  // Permanent landmarks. These occupy only the outer edges of each district;
  // NPC home/work anchors stay on clear walkable cells.
  const buildings: ReadonlyArray<readonly [string, number, number]> = [
    // Meadow Homes: a clear residential row behind the four buildable plots.
    ['cottage', 6, 6], ['greenhouse', 26, 6], ['townhouse', 6, 34], ['cottage', 26, 34],
    // Market Street: four distinct shop/workshop silhouettes on either side
    // of the central avenue; no building footprint covers a stall or road.
    ['market-workshop', 42, 4], ['market-workshop', 74, 4], ['market-workshop', 42, 27], ['artisan-guild', 74, 27],
    // Observatory Hill: four raised landmarks frame the orrery and crystal garden.
    ['observatory', 86, 2], ['observatory', 106, 2], ['observatory', 86, 34], ['artisan-guild', 106, 34],
    // Riverside homes sit below the creek, leaving the pond, bridge decks and walks open.
    ['riverside-inn', 44, 102], ['cottage', 30, 102], ['riverside-inn', 44, 110], ['townhouse', 30, 112],
    // Whispering Woods keeps its four buildings around the forest clearing.
    ['forest-cabin', 86, 86], ['forest-cabin', 112, 86], ['garden-house', 86, 112], ['cottage', 112, 112]
  ];
  buildings.forEach(([style, x, y], index) =>
    addDecoration(world, 'city-building-' + style + '-' + String(index + 1).padStart(2, '0'), 'house', x, y)
  );

  // Retain four 6×6 player-owned homestead lots in the Meadow Homes area.
  const plots: ReadonlyArray<readonly [string, number, number]> = [
    ['lot-northwest', 10, 42], ['lot-northeast', 24, 42],
    ['lot-southwest', 10, 50], ['lot-southeast', 24, 50]
  ];
  for (const [id, x, y] of plots) {
    paintRect(world, x - 3, y - 3, 6, 6, 'grass');
    addDecoration(world, id, 'land-plot', x, y);
  }

  const trees: ReadonlyArray<readonly [number, number]> = [
    // Meadow Homes: clustered tree lines frame, rather than cover, the homesteads.
    [4,12],[34,12],[4,26],[34,26],[40,8],[80,8],[40,34],[80,34],
    [16,4],[38,6],[4,44],[38,46],[4,66],[36,72],
    // Market and central greenway: sparse shade trees at the edges of the footpaths.
    [42,5],[82,5],[40,42],[82,42],[40,78],[82,78],
    // Observatory Hill: taller trees frame the terrace and the outer approach.
    [90,42],[114,42],[90,78],[114,78],[84,5],[116,12],[84,42],[116,56],[86,64],[114,70],
    // Riverside and Whispering Woods: dense woodland edges, kept outside the house footprints.
    [4,90],[34,90],[4,116],[36,116],[84,90],[116,90],[82,116],[116,116],
    [44,94],[4,78],[38,80],[82,82],[114,82],[94,72],[108,72],[82,100],[114,104]
  ];
  const buildingRects=world.decorations.filter((item)=>item.id.startsWith('city-building-')).map((item)=>{
    const blueprint=NEXUS_BUILDING_BLUEPRINTS.find((entry)=>entry.id===item.id);
    return {x:item.x,y:item.y,width:blueprint?.footprint[0]??1,height:blueprint?.footprint[1]??1};
  });
  const nearBuilding=(x:number,y:number,margin:number):boolean=>buildingRects.some((rect)=>
    x>=rect.x-margin&&x<rect.x+rect.width+margin&&y>=rect.y-margin&&y<rect.y+rect.height+margin
  );
  trees.filter(([x,y])=>!nearBuilding(x,y,1))
    .forEach(([x,y],index)=>addDecoration(world,'city-tree-'+index,'tree',x,y));

  const flowers: ReadonlyArray<readonly [number, number]> = [
    [8,36],[32,36],[42,40],[78,40],[42,80],[78,80],
    [24,76],[28,82],[90,82],[110,82],[40,54],[80,64],
    [12,38],[30,40],[36,50],[40,58],[84,46],[96,38],[108,46],
    [48,44],[72,44],[48,76],[72,76],[56,36],[64,36],[56,84],[64,84],
    [12,88],[28,86],[40,90],[30,114],[14,112],[92,88],[108,88],[80,104],[110,108]
  ];
  flowers.filter(([x,y])=>!nearBuilding(x,y,0))
    .forEach(([x,y],index)=>addDecoration(world,'city-flower-'+index,'flower',x,y));

  // Every resident appears exactly once, grouped by the six authored districts.
  for (const resident of getNexusCityResidentPositions()) {
    addDecoration(world, 'city-resident-' + resident.id, resident.id as DecorationType, resident.x, resident.y);
  }

  return world;
}


export const MULTIVERSE_DESTINATION_IDS = ['genshin','hsr','zzz','wuwa','endfield'] as const;
export type MultiverseDestinationId = (typeof MULTIVERSE_DESTINATION_IDS)[number];

export interface MultiverseDestinationDefinition {
  id:MultiverseDestinationId;
  worldId:string;
  name:string;
  description:string;
  primaryNpcIds:readonly DecorationType[];
}

export const MULTIVERSE_DESTINATIONS:Readonly<Record<MultiverseDestinationId,MultiverseDestinationDefinition>>=Object.freeze({
  genshin:{
    id:'genshin',worldId:'astrix-destination-genshin',name:'Windward Isles',
    description:'A breezy archipelago of gardens, waterfalls and ancient stone paths.',
    primaryNpcIds:['npc_mira','npc_lumi','npc_fern','npc_pip']
  },
  hsr:{
    id:'hsr',worldId:'astrix-destination-hsr',name:'Astral Transit Garden',
    description:'A quiet starport garden with a long rail promenade and observatory terrace.',
    primaryNpcIds:['npc_comet','npc_moonie','npc_sol','npc_orbit']
  },
  zzz:{
    id:'zzz',worldId:'astrix-destination-zzz',name:'Neon Echo District',
    description:'A compact night-market quarter with bright plazas and tucked-away gardens.',
    primaryNpcIds:['npc_echo','npc_soda','npc_momo','npc_fizz']
  },
  wuwa:{
    id:'wuwa',worldId:'astrix-destination-wuwa',name:'Echoing Tide Reach',
    description:'A coastal meadow where winding waterways meet quiet ruins.',
    primaryNpcIds:['npc_marina','npc_mistral','npc_nori','npc_ripple']
  },
  endfield:{
    id:'endfield',worldId:'astrix-destination-endfield',name:'Frostglass Frontier',
    description:'A remote green frontier with a weather station and mineral terraces.',
    primaryNpcIds:['npc_thistle','npc_aster','npc_cinder','npc_maple']
  }
});

export function isMultiverseDestinationId(value:string):value is MultiverseDestinationId{
  return (MULTIVERSE_DESTINATION_IDS as readonly string[]).includes(value);
}

/**
 * Original, offline-only destination previews. They deliberately do not embed
 * licensed game maps, character art or external service data; each is a small
 * ASTRIX-authored exploration space behind its named gateway.
 */
export function createMultiverseDestinationWorld(gatewayId:string):WorldDocument|null{
  if(!isMultiverseDestinationId(gatewayId))return null;
  const definition=MULTIVERSE_DESTINATIONS[gatewayId];
  const world=createWorld({id:definition.worldId,name:definition.name,width:64,height:48});
  paintRect(world,0,0,64,48,'grass');
  // A narrow water boundary gives every preview a clear, readable edge.
  paintRect(world,0,0,64,1,'water');
  paintRect(world,0,47,64,1,'water');
  paintRect(world,0,0,1,48,'water');
  paintRect(world,63,0,1,48,'water');
  paintSplinePath(world,[[4,24],[14,22],[24,24],[32,24],[42,22],[52,24],[60,22]],2,'sand');
  paintEllipse(world,32,24,6,4,'stone');

  switch(gatewayId){
    case 'genshin':
      paintEllipse(world,49,12,8,9,'water');
      paintEllipse(world,49,12,5,6,'stone');
      paintSplinePath(world,[[5,10],[16,14],[25,18],[32,24],[44,28],[58,35]],1,'stone');
      paintEllipse(world,12,34,9,5,'sand');
      break;
    case 'hsr':
      paintSplinePath(world,[[4,12],[18,12],[32,12],[46,12],[60,12]],3,'stone');
      paintSplinePath(world,[[6,12],[18,16],[32,16],[46,16],[58,12]],1,'sand');
      paintEllipse(world,32,12,8,4,'stone');
      paintEllipse(world,52,34,8,6,'water');
      break;
    case 'zzz':
      paintRect(world,6,6,52,36,'stone');
      paintRect(world,10,10,44,28,'sand');
      paintEllipse(world,32,24,9,6,'stone');
      paintSplinePath(world,[[4,24],[16,24],[32,24],[48,24],[60,24]],2,'sand');
      paintEllipse(world,12,12,5,4,'grass');
      paintEllipse(world,52,36,5,4,'grass');
      break;
    case 'wuwa':
      paintEllipse(world,12,24,8,17,'water');
      paintSplinePath(world,[[12,5],[18,12],[20,20],[28,26],[38,30],[50,34],[60,40]],2,'water');
      paintEllipse(world,44,13,10,7,'sand');
      paintEllipse(world,44,13,6,4,'stone');
      break;
    case 'endfield':
      paintRect(world,8,6,48,36,'sand');
      paintEllipse(world,32,24,12,8,'grass');
      paintSplinePath(world,[[4,24],[16,24],[24,24],[32,24],[44,24],[60,24]],2,'stone');
      paintEllipse(world,50,12,7,6,'water');
      paintEllipse(world,12,36,7,5,'water');
      break;
  }

  const buildingSpots:ReadonlyArray<readonly [string,number,number]>=[
    ['north-cabin',12,9],['east-workshop',50,9],['west-cottage',11,36],['south-hall',51,36]
  ];
  for(const [id,x,y] of buildingSpots)addDecoration(world,'destination-'+gatewayId+'-'+id,'house',x,y);

  const trees:ReadonlyArray<readonly [number,number]>=[
    [5,7],[7,15],[6,34],[18,7],[24,7],[40,7],[57,7],[57,17],
    [57,34],[44,40],[27,40],[5,40]
  ];
  trees.forEach(([x,y],index)=>addDecoration(world,'destination-'+gatewayId+'-tree-'+index,'tree',x,y));

  const flowers:ReadonlyArray<readonly [number,number]>=[
    [17,9],[20,36],[42,9],[47,39],[24,30],[40,30],[9,26],[55,26]
  ];
  flowers.forEach(([x,y],index)=>addDecoration(world,'destination-'+gatewayId+'-flower-'+index,'flower',x,y));

  const residentPositions:ReadonlyArray<readonly [number,number]>=[
    [20,18],[44,18],[20,32],[44,32]
  ];
  definition.primaryNpcIds.forEach((npcId,index)=>{
    const [x,y]=residentPositions[index]!;
    addDecoration(world,'destination-'+gatewayId+'-'+npcId,npcId,x,y);
  });

  // The return gate is always beside the central path and uses a stable ID.
  addDecoration(world,'multiverse-return-to-nexus-city','portal',32,31);
  return world;
}

