/** The city uses six connected neighborhoods on the existing 120-cell grid. */
export type NexusCityDistrictId = 'residential' | 'commercial' | 'creative' | 'nature' | 'community' | 'heartroot';

export interface NexusCityDistrictPlan {
  id: NexusCityDistrictId;
  center: readonly [number, number];
  /** Existing navigation IDs remain stable for saves and map shortcuts. */
  navigationId: 'meadow-homes' | 'market-street' | 'observatory-hill' | 'whispering-woods' | 'riverside' | 'central-atrium';
  character: string;
  activities: readonly string[];
}

export const NEXUS_CITY_DISTRICT_PLANS: readonly NexusCityDistrictPlan[] = [
  { id:'residential', center:[20,20], navigationId:'meadow-homes', character:'Cottage lanes and shared gardens', activities:['homesteads','visiting'] },
  { id:'commercial', center:[60,20], navigationId:'market-street', character:'Market courts and workshop lanes', activities:['trading','crafting'] },
  { id:'creative', center:[100,20], navigationId:'observatory-hill', character:'Observatory terraces and artisan walks', activities:['creating','stargazing'] },
  { id:'nature', center:[100,100], navigationId:'whispering-woods', character:'Woodland trails and garden clearings', activities:['exploring','gardening'] },
  { id:'community', center:[20,100], navigationId:'riverside', character:'Waterfront walks and gathering terraces', activities:['gathering','resting'] },
  { id:'heartroot', center:[60,60], navigationId:'central-atrium', character:'Civic square and connecting greenways', activities:['meeting','traveling'] }
];

/** Boundary corridors connect the six neighborhoods without moving saved anchors. */
export function getNexusCityDistrict(x: number, y: number): NexusCityDistrictId | undefined {
  if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0 || x >= 120 || y >= 120) return undefined;
  // Curving boundaries follow the greenways rather than a rigid quadrant grid.
  const west = 40 + Math.round(1.5 * Math.sin(y / 9));
  const east = 80 + Math.round(1.5 * Math.sin(y / 11 + 1));
  const north = 40 + Math.round(1.5 * Math.sin(x / 10));
  const south = 80 + Math.round(1.5 * Math.sin(x / 12 + 1));
  if (x >= west && x < east && y >= north && y < south) return 'heartroot';
  if (y >= south) return x < 60 + Math.round(2 * Math.sin(y / 9)) ? 'community' : 'nature';
  if (x < west) return 'residential';
  if (x < east && y < north) return 'commercial';
  return 'creative';
}

export interface NexusStreetSection {
  from: readonly [number, number];
  to: readonly [number, number];
  sidewalk: boolean;
  /** Garden paths use gravel; civic and market alleys use stone. */
  surface?: 'sand' | 'stone';
}

export const NEXUS_STREET_SECTIONS: readonly NexusStreetSection[] = [
  // Residential lanes and paths to the four protected homesteads.
  { from:[5,15], to:[34,15], sidewalk:true },
  { from:[5,27], to:[34,27], sidewalk:true },
  { from:[12,10], to:[12,37], sidewalk:true },
  { from:[31,10], to:[31,37], sidewalk:true },
  { from:[5,38], to:[33,38], sidewalk:false },
  { from:[18,8], to:[18,33], sidewalk:false },
  { from:[17,41], to:[17,54], sidewalk:false },
  { from:[5,46], to:[33,46], sidewalk:false },
  // Residential greenway: garden walks south of the homestead plots.
  { from:[5,56], to:[35,56], sidewalk:false },
  { from:[5,74], to:[35,74], sidewalk:false, surface:'sand' },
  { from:[7,56], to:[7,74], sidewalk:false },
  { from:[32,56], to:[32,74], sidewalk:false },
  { from:[17,62], to:[17,74], sidewalk:false, surface:'sand' },
  { from:[7,68], to:[32,68], sidewalk:false },
  // Commercial blocks, service alleys and market courts.
  { from:[40,16], to:[79,16], sidewalk:true },
  { from:[40,24], to:[79,24], sidewalk:true },
  { from:[53,9], to:[53,34], sidewalk:true },
  { from:[67,9], to:[67,34], sidewalk:true },
  { from:[50,6], to:[64,6], sidewalk:false, surface:'stone' },
  { from:[56,10], to:[56,30], sidewalk:false, surface:'stone' },
  { from:[62,10], to:[62,32], sidewalk:false, surface:'stone' },
  { from:[73,17], to:[73,29], sidewalk:false, surface:'stone' },
  // Creative terraces and observatory walks.
  { from:[93,10], to:[107,10], sidewalk:true },
  { from:[93,30], to:[107,30], sidewalk:true },
  { from:[93,10], to:[93,30], sidewalk:true },
  { from:[107,10], to:[107,30], sidewalk:true },
  { from:[85,43], to:[115,43], sidewalk:false },
  { from:[87,17], to:[113,17], sidewalk:false, surface:'stone' },
  { from:[100,11], to:[100,29], sidewalk:false, surface:'stone' },
  { from:[94,37], to:[94,51], sidewalk:false },
  // Creative greenway links the observatory terrace to the eastern garden.
  { from:[86,55], to:[114,55], sidewalk:false },
  { from:[86,74], to:[114,74], sidewalk:false },
  { from:[88,55], to:[88,74], sidewalk:false },
  { from:[112,55], to:[112,74], sidewalk:false },
  { from:[100,60], to:[100,74], sidewalk:false, surface:'stone' },
  { from:[88,68], to:[112,68], sidewalk:false, surface:'sand' },
  { from:[88,64], to:[114,64], sidewalk:false, surface:'sand' },
  // Heartroot civic square and its north/south approaches.
  { from:[45,48], to:[75,48], sidewalk:true },
  { from:[45,72], to:[75,72], sidewalk:true },
  { from:[45,48], to:[45,72], sidewalk:true },
  { from:[75,48], to:[75,72], sidewalk:true },
  { from:[42,55], to:[78,55], sidewalk:false, surface:'stone' },
  { from:[42,65], to:[78,65], sidewalk:false, surface:'stone' },
  { from:[52,76], to:[52,88], sidewalk:false },
  { from:[68,76], to:[68,88], sidewalk:false },
  { from:[48,82], to:[72,82], sidewalk:false },
  // Community waterfront. Water remains passable only on the authored bridges.
  { from:[6,86], to:[34,86], sidewalk:false },
  { from:[16,86], to:[16,112], sidewalk:false },
  { from:[22,104], to:[48,104], sidewalk:true },
  { from:[24,115], to:[46,115], sidewalk:true },
  { from:[20,98], to:[34,98], sidewalk:false },
  { from:[22,100], to:[22,113], sidewalk:false },
  // South-bank greenway. Both sides connect through the existing bridges.
  { from:[44,98], to:[76,98], sidewalk:false },
  { from:[46,114], to:[76,114], sidewalk:false },
  { from:[48,98], to:[48,114], sidewalk:false, surface:'sand' },
  { from:[73,98], to:[73,114], sidewalk:false, surface:'sand' },
  { from:[60,100], to:[60,114], sidewalk:false, surface:'sand' },
  { from:[48,109], to:[73,109], sidewalk:false },
  // Nature trails and forest clearing. Narrow gravel keeps the canopy green.
  { from:[90,84], to:[110,84], sidewalk:false },
  { from:[91,106], to:[109,106], sidewalk:false },
  { from:[91,84], to:[91,106], sidewalk:false },
  { from:[109,84], to:[109,106], sidewalk:false },
  { from:[86,115], to:[112,115], sidewalk:false },
  { from:[95,90], to:[95,106], sidewalk:false },
  { from:[96,109], to:[96,115], sidewalk:false },
  // Fine-grain pedestrian alleys make the neighbourhood blocks read as streets,
  // not isolated islands. The collision planner clips them around doors and plots.
  { from:[5,32], to:[35,32], sidewalk:false },
  { from:[5,51], to:[35,51], sidewalk:false },
  { from:[25,32], to:[25,54], sidewalk:false },
  { from:[40,36], to:[79,36], sidewalk:true },
  { from:[47,8], to:[47,39], sidewalk:false, surface:'stone' },
  { from:[75,8], to:[75,39], sidewalk:false, surface:'stone' },
  { from:[84,36], to:[115,36], sidewalk:true },
  { from:[84,80], to:[115,80], sidewalk:false },
  { from:[84,12], to:[84,42], sidewalk:false },
  { from:[115,12], to:[115,42], sidewalk:false },
  { from:[42,42], to:[78,42], sidewalk:false },
  { from:[42,78], to:[78,78], sidewalk:false },
  { from:[42,78], to:[42,94], sidewalk:false },
  { from:[78,78], to:[78,94], sidewalk:false },
  { from:[5,80], to:[36,80], sidewalk:false },
  { from:[5,116], to:[36,116], sidewalk:false },
  { from:[5,80], to:[5,116], sidewalk:false },
  { from:[36,80], to:[36,116], sidewalk:false },
  { from:[84,80], to:[84,116], sidewalk:false },
  { from:[115,80], to:[115,116], sidewalk:false },
  { from:[84,116], to:[115,116], sidewalk:false },
  { from:[91,95], to:[109,95], sidewalk:false },
  { from:[91,112], to:[109,112], sidewalk:false },
  // Fine-grain neighbourhood streets: short cross-lanes and pocket connections
  // create walkable blocks with frequent doors, corners and sightline breaks.
  { from:[8,20], to:[34,20], sidewalk:false },
  { from:[8,43], to:[34,43], sidewalk:false },
  { from:[8,62], to:[34,62], sidewalk:false },
  { from:[8,91], to:[34,91], sidewalk:false },
  { from:[8,105], to:[34,105], sidewalk:false },
  { from:[44,12], to:[76,12], sidewalk:false, surface:'stone' },
  { from:[44,30], to:[76,30], sidewalk:false, surface:'stone' },
  { from:[44,39], to:[76,39], sidewalk:false },
  { from:[86,20], to:[114,20], sidewalk:false, surface:'stone' },
  { from:[86,30], to:[114,30], sidewalk:false },
  { from:[86,91], to:[114,91], sidewalk:false },
  { from:[86,101], to:[114,101], sidewalk:false },
  { from:[86,110], to:[114,110], sidewalk:false },
  { from:[44,86], to:[76,86], sidewalk:false },
  { from:[44,92], to:[76,92], sidewalk:false },
  { from:[12,86], to:[12,114], sidewalk:false },
  { from:[28,86], to:[28,114], sidewalk:false },
  { from:[44,102], to:[76,102], sidewalk:false },
  { from:[44,110], to:[76,110], sidewalk:false }
];

export interface NexusCityCourt {
  bounds: readonly [number, number, number, number];
  district: NexusCityDistrictId;
  /** Gardens and clearings keep a planted center and a walkable perimeter. */
  kind: 'garden' | 'market' | 'terrace' | 'square' | 'clearing';
}

export const NEXUS_CITY_COURTS: readonly NexusCityCourt[] = [
  { bounds:[8,56,11,7], district:'residential', kind:'garden' },
  { bounds:[21,65,10,8], district:'residential', kind:'garden' },
  { bounds:[8,17,9,7], district:'residential', kind:'garden' },
  { bounds:[23,17,6,7], district:'residential', kind:'garden' },
  // Small market forecourts sit beside the main trading avenue.
  { bounds:[42,9,11,6], district:'commercial', kind:'market' },
  { bounds:[55,9,10,6], district:'commercial', kind:'market' },
  { bounds:[68,15,10,9], district:'commercial', kind:'market' },
  { bounds:[42,25,11,9], district:'commercial', kind:'market' },
  { bounds:[55,25,11,9], district:'commercial', kind:'market' },
  { bounds:[69,25,9,9], district:'commercial', kind:'market' },
  { bounds:[46,17,12,6], district:'commercial', kind:'market' },
  { bounds:[62,17,12,6], district:'commercial', kind:'market' },
  { bounds:[91,57,8,8], district:'creative', kind:'terrace' },
  { bounds:[102,64,9,8], district:'creative', kind:'garden' },
  { bounds:[88,11,9,6], district:'creative', kind:'terrace' },
  { bounds:[104,11,9,6], district:'creative', kind:'terrace' },
  { bounds:[88,24,9,7], district:'creative', kind:'terrace' },
  { bounds:[104,24,9,7], district:'creative', kind:'terrace' },
  { bounds:[94,41,16,11], district:'creative', kind:'terrace' },
  { bounds:[95,15,10,10], district:'creative', kind:'terrace' },
  // Civic forecourts frame the square and the approaches to the greenway.
  { bounds:[42,44,7,10], district:'heartroot', kind:'terrace' },
  { bounds:[71,45,7,10], district:'heartroot', kind:'terrace' },
  { bounds:[42,66,7,10], district:'heartroot', kind:'terrace' },
  { bounds:[71,66,7,10], district:'heartroot', kind:'terrace' },
  { bounds:[50,74,20,4], district:'heartroot', kind:'terrace' },
  { bounds:[51,41,18,4], district:'heartroot', kind:'terrace' },
  // A compact 18×12 civic square keeps the fountain and World Tree readable
  // while returning the outer ring to planted frontage and pedestrian lanes.
  { bounds:[51,54,18,12], district:'heartroot', kind:'square' },
  { bounds:[50,99,9,9], district:'community', kind:'garden' },
  { bounds:[63,99,9,9], district:'nature', kind:'clearing' },
  { bounds:[18,99,13,8], district:'community', kind:'terrace' },
  { bounds:[35,104,10,9], district:'community', kind:'garden' },
  { bounds:[95,96,10,9], district:'nature', kind:'clearing' },
  { bounds:[52,77,6,7], district:'heartroot', kind:'garden' },
  { bounds:[64,77,6,7], district:'heartroot', kind:'garden' },
  // Micro-plazas and planted pocket courts complete the street block rhythm.
  { bounds:[7,29,7,6], district:'residential', kind:'garden' },
  { bounds:[25,39,8,6], district:'residential', kind:'garden' },
  { bounds:[8,92,8,7], district:'community', kind:'garden' },
  { bounds:[25,107,8,6], district:'community', kind:'garden' },
  { bounds:[44,13,8,6], district:'commercial', kind:'market' },
  { bounds:[69,31,8,6], district:'commercial', kind:'market' },
  { bounds:[87,20,8,6], district:'creative', kind:'terrace' },
  { bounds:[103,38,8,7], district:'creative', kind:'terrace' },
  { bounds:[45,84,8,6], district:'heartroot', kind:'garden' },
  { bounds:[67,88,8,6], district:'heartroot', kind:'garden' },
  { bounds:[88,92,8,7], district:'nature', kind:'clearing' },
  { bounds:[103,107,8,6], district:'nature', kind:'clearing' }
];

export function isNexusHomesteadLot(x: number, y: number): boolean {
  return [10, 24].some(cx => [42, 50].some(cy =>
    x >= cx - 3 && x < cx + 3 && y >= cy - 3 && y < cy + 3
  ));
}
