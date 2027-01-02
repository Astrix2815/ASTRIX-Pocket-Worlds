import { createAvatarWalkabilityGrid, isAvatarCellWalkableInGrid } from '../core/world-avatar';
import type { WorldDocument } from '../core/world';
import { getNexusCityDistrict, type NexusCityDistrictId } from './nexus-city-block-plan';
import type { LobbyCityFixture } from './multiverse-lobby';

type Plant = 'flower-bed' | 'shrub' | 'fern' | 'herb-patch' | 'mossy-stone' | 'berry-bush' | 'mushroom-cluster' | 'fallen-log' | 'cattails' | 'clover-patch';
const PLANTS: Record<NexusCityDistrictId, readonly Plant[]> = {
  residential:['flower-bed','herb-patch','shrub','clover-patch'],
  commercial:['flower-bed','shrub','herb-patch'],
  creative:['mossy-stone','flower-bed','shrub','clover-patch'],
  nature:['fern','berry-bush','mossy-stone','mushroom-cluster','fallen-log'],
  community:['fern','flower-bed','shrub','cattails'],
  heartroot:['flower-bed','shrub','herb-patch','clover-patch']
};

/** Low planted borders fill greenways while leaving roads, doorways and saves unchanged. */
export function getNexusCityLandscapeFixtures(
  world: WorldDocument, existing: readonly LobbyCityFixture[]
): LobbyCityFixture[] {
  if (world.id !== 'astrix-multiverse-lobby') return [];
  const grid=createAvatarWalkabilityGrid(world);
  // Keep a soft-spacing list for larger planting/trees, plus a strict blocker
  // list for resident/building/portal anchors. Small ground-cover details may
  // sit beside existing benches and pots, but never on top of them.
  const strictBlockers=world.decorations
    .filter(item=>item.type==='npc'||item.type==='house'||item.type==='portal')
    .map(({x,y})=>({x,y}));
  const occupied=[
    ...existing.map(({x,y})=>({x,y})),
    ...strictBlockers
  ];
  const result:LobbyCityFixture[]=[];
  const beds:readonly (readonly [number,number])[]=[
    [5,58],[16,62],[29,58],[35,70],[7,74], // residential lanes
    [43,37],[58,36],[76,37],               // market edges
    [87,53],[99,59],[111,67],[88,73],       // artisan terraces
    [45,91],[56,94],[70,95],[75,107],[51,112],[61,116], // civic greenway
    [48,50],[72,50],[48,70],[72,70],[60,84],[60,92],[60,100],
    [5,88],[25,93],[32,111],[39,103],[28,116],[7,102], // waterfront banks
    [84,97],[100,89],[104,110],[89,112],[114,102],[82,116], // woodland
    [4,61],[23,48],[30,62],[35,80],          // additional residential greenways
    [42,20],[78,28],[58,40],[76,38],         // market pocket gardens
    [84,64],[114,64],[88,80],[110,78],       // observatory terraces
    [39,78],[80,80],[43,86],[76,88],         // civic and river approaches
    [10,43],[24,43],[34,49],[6,80],            // meadow-to-river transitions
    [45,12],[70,12],[47,31],[74,34],           // market side courts
    [85,14],[112,22],[115,38],[83,42],         // observatory approach gardens
    [42,96],[70,96],[34,100],[8,108],          // riverside pocket gardens
    [84,91],[108,86],[114,112],[78,108],       // woodland edge clearings
    // New infill beds occupy the edges of the added pedestrian lanes.
    [6,34],[18,34],[30,34],[6,53],[29,53],[42,39],
    [58,39],[76,39],[86,39],[100,39],[113,39],[86,82],
    [100,82],[113,82],[43,80],[58,80],[76,80],[6,82],
    [20,82],[34,82],[6,114],[30,114],[86,114],[101,114],
    [113,114],[91,93],[109,93],
    // Market-court breathing pockets: low planting beds soften vendor aisles
    // and visually connect shopfronts instead of leaving paved voids.
    [49,12],[60,12],[73,19],[49,29],[60,29],[73,29],[52,20],[68,20],
    [44,5],[76,5],
    // Full-city infill: additional small planted pockets at block corners and
    // along district connectors. These are deliberately staggered, not grids.
    [12,22],[28,25],[9,39],[30,45],[14,59],[27,76],[34,89],[12,96],
    [24,107],[33,114],[46,17],[63,18],[71,31],[43,26],[77,34],[54,44],
    [65,45],[82,20],[91,27],[106,31],[113,48],[88,59],[105,70],[93,77],
    [47,60],[55,73],[66,75],[74,68],[57,88],[69,91],[80,103],[94,101],
    [107,108],[97,116],[18,84],[29,95]
  ];
  // Small public groves give the broad greenway parcels a clear use. Trees
  // occupy grass clearings and benches sit beside them, away from doorsteps.
  const groves:readonly (readonly [number,number])[]=[
    [8,49],[26,52],[10,70],[26,71],             // residential gardens
    [43,31],[73,33],                           // market courtyards
    [86,48],[105,61],[96,72],                 // artisan gardens
    [43,92],[55,103],[68,111],[31,109],       // waterfront parks
    [84,87],[102,94],[86,110],                 // woodland clearings
    [52,51],[64,51],[78,62],[46,77],                            // civic gardens
    [22,48],[30,62],[4,62],[35,82],                             // residential infill groves
    [42,20],[78,28],[58,40],[76,38],                            // market infill groves
    [84,64],[114,64],[88,80],[110,78],                          // observatory infill groves
    [30,104],[38,108],[114,102],[82,116],                       // river and woodland infill
    [39,78],[80,80],[43,86],[76,88],                            // civic greenway infill
    [8,35],[28,35],[8,52],[28,52],                              // meadow infill courts
    [43,38],[76,38],[86,38],[112,38],                           // shopfront green pockets
    [86,81],[112,81],[44,81],[74,81],                           // civic/observatory walks
    [8,83],[32,83],[8,113],[32,113],[86,113],[112,113],         // river and forest edges
    [44,5],[76,5],                                              // market pocket groves
    // Additional compact groves make each district feel inhabited while
    // preserving sightlines, paths and the reserved building/plot grid.
    [13,24],[29,27],[10,41],[30,47],[14,61],[28,76],[34,91],[12,98],
    [25,108],[33,115],[46,18],[63,19],[71,32],[44,27],[77,35],[54,45],
    [65,46],[82,21],[92,28],[106,32],[113,49],[89,60],[105,71],[94,78],
    [47,61],[55,74],[66,76],[74,69],[57,89],[69,92],[80,104],[95,102],
    [107,109],[97,116],[18,85],[29,96]
  ];
  const isClearGrass=(x:number,y:number,radius:number,minimumGap=radius+2):boolean=>{
    for(let dy=-radius;dy<=radius;dy++)for(let dx=-radius;dx<=radius;dx++){
      if(world.tiles[y+dy]?.[x+dx]!=='grass'||!isAvatarCellWalkableInGrid(grid,{x:x+dx,y:y+dy}))return false;
    }
    return !occupied.some(p=>Math.abs(p.x-x)+Math.abs(p.y-y)<minimumGap);
  };
  const groveOffsets:readonly (readonly [number,number])[]=[
    [0,0],[3,1],[-3,1],[1,3],[-1,-3],[4,-2],[-4,-2],[2,-4],[-2,4]
  ];
  for(let grove=0;grove<groves.length;grove++){
    const [cx,cy]=groves[grove]!;
    let trees=0,bench=false;
    for(const [dx,dy] of groveOffsets){
      const x=cx+dx,y=cy+dy;
      if(trees<3&&isClearGrass(x,y,1)){
        result.push({id:'city-grove-'+grove+'-tree-'+trees,type:'tree',x,y});
        occupied.push({x,y});trees++;
      }else if(trees>0&&!bench&&isClearGrass(x,y,0)){
        result.push({id:'city-grove-'+grove+'-bench',type:'bench',x,y});
        occupied.push({x,y});bench=true;
      }
    }
  }
  const offsets:readonly (readonly [number,number])[]=[
    [0,0],[2,0],[-2,1],[1,2],[-1,-2],[3,2],[-3,-1]
  ];
  for (let bed=0;bed<beds.length;bed++) {
    const [cx,cy]=beds[bed]!;
    for (let i=0;i<offsets.length;i++) {
      const [dx,dy]=offsets[i]!,x=cx+dx,y=cy+dy;
      if (!isAvatarCellWalkableInGrid(grid,{x,y})||world.tiles[y]?.[x]!=='grass') continue;
      if (occupied.some(p=>Math.abs(p.x-x)+Math.abs(p.y-y)<2)) continue;
      const district=getNexusCityDistrict(x,y);
      if (!district) continue;
      const choices=PLANTS[district],type=choices[(bed+i)%choices.length]!;
      result.push({id:'city-greenway-'+bed+'-'+i,type,x,y});
      occupied.push({x,y});
    }
  }
  // Guarantee that every district receives visible public greenery even when
  // later street/building edits consume one of the hand-authored planting beds.
  for(const district of Object.keys(PLANTS) as NexusCityDistrictId[]){
    if(result.some(item=>getNexusCityDistrict(item.x,item.y)===district&&item.id.startsWith('city-greenway-')))continue;
    let placed=false;
    for(let y=4;y<world.height-4&&!placed;y++)for(let x=4;x<world.width-4&&!placed;x++){
      if(getNexusCityDistrict(x,y)!==district||!isClearGrass(x,y,0))continue;
      const choices=PLANTS[district];
      const type=choices[result.length%choices.length]!;
      result.push({id:'city-greenway-fallback-'+district,type,x,y});
      occupied.push({x,y});
      placed=true;
    }
  }
  // Apply the same safety net to public groves: one small grove per district
  // is guaranteed without placing trees on roads, water, plots or doorsteps.
  for(const district of Object.keys(PLANTS) as NexusCityDistrictId[]){
    if(result.some(item=>item.type==='tree'&&getNexusCityDistrict(item.x,item.y)===district))continue;
    let groveIndex=0;
    for(let y=4;y<world.height-4&&groveIndex<1;y++)for(let x=4;x<world.width-4&&groveIndex<1;x++){
      if(getNexusCityDistrict(x,y)!==district||!isClearGrass(x,y,1))continue;
      let trees=0;
      for(const [dx,dy] of groveOffsets){
        if(trees>=3)break;
        const tx=x+dx,ty=y+dy;
        if(!isClearGrass(tx,ty,1))continue;
        result.push({id:'city-grove-fallback-'+district+'-tree-'+trees,type:'tree',x:tx,y:ty});
        occupied.push({x:tx,y:ty});
        trees++;
      }
      if(trees>0){
        for(const [dx,dy] of groveOffsets){
          const bx=x+dx,by=y+dy;
          if(!isClearGrass(bx,by,0))continue;
          result.push({id:'city-grove-fallback-'+district+'-bench',type:'bench',x:bx,y:by});
          occupied.push({x:bx,y:by});
          break;
        }
      }
      if(trees>0)groveIndex++;
    }
  }
  // Neighbourhood infill: fill the empty grass parcels with small, clustered
  // botanical details. The 8-cell sampling grid is staggered by a stable hash,
  // so gardens feel hand-placed rather than stamped in a regular checkerboard.
  const detailOffsets:readonly (readonly [number,number])[]=[
    [0,0],[2,1],[-2,1],[1,2],[-1,-2],[3,-1],[-3,-1],[2,3],[-2,3]
  ];
  for(let cy=7;cy<world.height-7;cy+=7){
    for(let cx=7;cx<world.width-7;cx+=7){
      const district=getNexusCityDistrict(cx,cy);
      if(!district)continue;
      const seed=((cx*73856093)^(cy*19349663)^(district.length*83492791))>>>0;
      if(seed%5===0)continue;
      const choices=PLANTS[district];
      const offsetStart=(seed>>>9)%detailOffsets.length;
      // Find the first clear tile in the seeded micro-cluster. A single-tile
      // test plus a two-cell gap from critical anchors allows natural dense
      // ground cover without paving/props or regular checkerboard repetition.
      for(let attempt=0;attempt<detailOffsets.length;attempt++){
        const offset=detailOffsets[(offsetStart+attempt)%detailOffsets.length]!;
        const x=cx+offset[0],y=cy+offset[1];
        if(!isClearGrass(x,y,0,1))continue;
        if(strictBlockers.some(p=>Math.abs(p.x-x)+Math.abs(p.y-y)<2))continue;
        const type=choices[((seed>>>13)+attempt)%choices.length]!;
        const id='city-district-detail-'+district+'-'+cx+'-'+cy;
        result.push({id,type,x,y});
        // Ground-cover pieces can be adjacent; only exact occupancy is blocked
        // for the next macro-cell so flower/fern/moss patches read as clusters.
        occupied.push({x,y});
        break;
      }
    }
  }

  return result;
}
