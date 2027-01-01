import { createAvatarWalkabilityGrid, isAvatarCellWalkableInGrid } from '../core/world-avatar';
import type { WorldDocument } from '../core/world';
import { getNexusCityDistrict, type NexusCityDistrictId } from './nexus-city-block-plan';
import type { LobbyCityFixture } from './multiverse-lobby';

type Plant = 'flower-bed' | 'shrub' | 'fern' | 'herb-patch' | 'mossy-stone' | 'berry-bush';
const PLANTS: Record<NexusCityDistrictId, readonly Plant[]> = {
  residential:['flower-bed','herb-patch','shrub'],
  commercial:['flower-bed','shrub'],
  creative:['mossy-stone','flower-bed','shrub'],
  nature:['fern','berry-bush','mossy-stone'],
  community:['fern','flower-bed','shrub'],
  heartroot:['flower-bed','shrub','herb-patch']
};

/** Low planted borders fill greenways while leaving roads, doorways and saves unchanged. */
export function getNexusCityLandscapeFixtures(
  world: WorldDocument, existing: readonly LobbyCityFixture[]
): LobbyCityFixture[] {
  if (world.id !== 'astrix-multiverse-lobby') return [];
  const grid=createAvatarWalkabilityGrid(world);
  const occupied=existing.map(({x,y})=>({x,y}));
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
    // A pair of clear market-court planting pockets keeps this district represented.
    [44,5],[76,5]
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
    [44,5],[76,5]                                               // market pocket groves
  ];
  const isClearGrass=(x:number,y:number,radius:number):boolean=>{
    for(let dy=-radius;dy<=radius;dy++)for(let dx=-radius;dx<=radius;dx++){
      if(world.tiles[y+dy]?.[x+dx]!=='grass'||!isAvatarCellWalkableInGrid(grid,{x:x+dx,y:y+dy}))return false;
    }
    return !occupied.some(p=>Math.abs(p.x-x)+Math.abs(p.y-y)<radius+2);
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
  // Six authored pocket-garden chains give each district a readable planted
  // frontage rhythm instead of relying on a few isolated decorative tufts.
  // These are visual-only fixtures: every candidate is clipped to existing
  // grass and the live walkability grid, preserving doors, roads and saves.
  const pocketGardens: Readonly<Record<NexusCityDistrictId, readonly (readonly [number,number])[]>> = {
    residential:[[8,44],[28,58],[18,75],[30,30]],
    commercial:[[44,20],[72,31],[59,40],[45,8]],
    creative:[[88,48],[108,60],[100,77],[112,28]],
    nature:[[90,90],[108,103],[88,112],[110,115]],
    community:[[8,93],[28,105],[40,114],[34,88]],
    heartroot:[[47,51],[73,51],[47,72],[73,72]]
  };
  const districtArtIdentity: Readonly<Record<NexusCityDistrictId,string>> = {
    residential:'meadow-homes', commercial:'market-street',
    creative:'observatory-hill', nature:'whispering-woods',
    community:'riverside', heartroot:'central-atrium'
  };
  const pocketOffsets: readonly (readonly [number,number])[] = [
    [0,0],[2,1],[-2,1],[0,3]
  ];
  for (const district of Object.keys(pocketGardens) as NexusCityDistrictId[]) {
    const anchors=pocketGardens[district];
    let placed=0;
    for (let garden=0;garden<anchors.length&&placed<3;garden++) {
      const [cx,cy]=anchors[garden]!;
      if (getNexusCityDistrict(cx,cy)!==district) continue;
      let clusterSize=0;
      for (let i=0;i<pocketOffsets.length&&clusterSize<3;i++) {
        const [dx,dy]=pocketOffsets[i]!,x=cx+dx,y=cy+dy;
        if (getNexusCityDistrict(x,y)!==district||!isClearGrass(x,y,0)) continue;
        const choices=PLANTS[district];
        const type=choices[(garden+i+placed)%choices.length]!;
        result.push({
          id:'city-pocket-garden-'+district+'-'+garden+'-'+i+'-'+districtArtIdentity[district],
          type,x,y
        });
        occupied.push({x,y});
        clusterSize++;
      }
      if (clusterSize>=2) placed++;
    }
  }

  // Keep a minimum of two readable clusters in every neighborhood even
  // after future building/frontage edits consume one of the authored anchors.
  for (const district of Object.keys(pocketGardens) as NexusCityDistrictId[]) {
    const countPocket=()=>result.filter(item=>
      item.id.startsWith('city-pocket-garden-'+district+'-')
    ).length;
    for(let y=6;y<world.height-6&&countPocket()<4;y+=2){
      for(let x=6;x<world.width-6&&countPocket()<4;x+=2){
        if(getNexusCityDistrict(x,y)!==district||!isClearGrass(x,y,1))continue;
        const fallbackOffsets:readonly (readonly [number,number])[]=[[0,0],[2,1],[-2,1]];
        for(let i=0;i<fallbackOffsets.length&&countPocket()<4;i++){
          const [dx,dy]=fallbackOffsets[i]!,px=x+dx,py=y+dy;
          if(getNexusCityDistrict(px,py)!==district||!isClearGrass(px,py,0))continue;
          const choices=PLANTS[district];
          result.push({
            id:'city-pocket-garden-'+district+'-fallback-'+px+'-'+py+'-'+districtArtIdentity[district],
            type:choices[(countPocket()+i)%choices.length]!,x:px,y:py
          });
          occupied.push({x:px,y:py});
        }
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
  // District streetscape kits add the small civic details that make the
  // neighborhoods feel inhabited at normal gameplay zoom. These are authored
  // placements (not random scatter), remain visual-only, and are clipped by
  // the live walkability grid so doorways, roads, water and saved anchors stay safe.
  const streetscape: Readonly<Record<NexusCityDistrictId, readonly (readonly [number,number,LobbyCityFixture['type']])[]>> = {
    residential:[[9,34,'bench'],[28,34,'planter'],[6,47,'flower-cart'],[33,52,'lamp'],[12,76,'notice-board'],[29,76,'bench'],[6,40,'banner'],[34,58,'planter']],
    commercial:[[44,6,'market-stall'],[58,6,'cafe-table'],[72,6,'market-stall'],[46,39,'notice-board'],[62,39,'flower-cart'],[77,31,'lamp'],[42,28,'banner'],[76,12,'planter']],
    creative:[[86,43,'sign'],[112,43,'banner'],[86,78,'bench'],[113,78,'lamp'],[89,33,'planter'],[110,33,'notice-board'],[88,58,'flower-cart'],[114,58,'lamp']],
    nature:[[87,84,'bench'],[111,84,'sign'],[86,108,'planter'],[112,108,'lamp'],[88,116,'flower-cart'],[110,116,'bench'],[84,94,'banner'],[115,96,'planter']],
    community:[[7,86,'bench'],[34,86,'lamp'],[8,112,'flower-cart'],[34,112,'notice-board'],[39,98,'planter'],[43,116,'bench'],[7,98,'banner'],[36,104,'lamp']],
    heartroot:[[44,55,'bench'],[76,55,'lamp'],[44,65,'planter'],[76,65,'sign'],[52,76,'flower-cart'],[68,76,'notice-board'],[47,47,'banner'],[73,73,'bench']]
  };
  for (const district of Object.keys(streetscape) as NexusCityDistrictId[]) {
    const authored=streetscape[district];
    for (let index=0;index<authored.length;index++) {
      const [x,y,type]=authored[index]!;
      if (getNexusCityDistrict(x,y)!==district || !isClearGrass(x,y,0)) continue;
      result.push({id:'city-streetscape-'+district+'-'+index+'-'+type,type,x,y});
      occupied.push({x,y});
    }
  }
  // Keep at least two readable street details in every district if future
  // building or road edits consume one of the authored display positions.
  const fallbackTypes:Readonly<Record<NexusCityDistrictId,readonly LobbyCityFixture['type'][]>>={
    residential:['bench','planter'],commercial:['market-stall','lamp'],
    creative:['sign','banner'],nature:['bench','planter'],
    community:['lamp','flower-cart'],heartroot:['fountain','banner']
  };
  for(const district of Object.keys(fallbackTypes) as NexusCityDistrictId[]){
    let placed=result.filter(item=>item.id.startsWith('city-streetscape-'+district+'-')).length;
    for(let y=4;y<world.height-4&&placed<2;y++)for(let x=4;x<world.width-4&&placed<2;x++){
      if(getNexusCityDistrict(x,y)!==district||!isClearGrass(x,y,0))continue;
      const type=fallbackTypes[district][placed]!;
      result.push({id:'city-streetscape-'+district+'-fallback-'+x+'-'+y+'-'+type,type,x,y});
      occupied.push({x,y});
      placed++;
    }
  }
  // Landmark micro-scenes give each neighborhood a recognizable public
  // destination at normal camera zoom. These are deliberately composed kits,
  // not random scatter: each uses its district's existing art vocabulary.
  const landmarkKits: Readonly<Record<NexusCityDistrictId, {
    anchors: readonly (readonly [number,number])[];
    props: readonly LobbyCityFixture['type'][];
  }>> = {
    residential: {
      anchors:[[8,44],[27,58],[18,75],[30,30],[10,70],[26,52]],
      props:['flower-arch','songbird','cafe-table','fence','bird-nest','flower-cart']
    },
    commercial: {
      anchors:[[44,20],[72,31],[59,40],[45,8],[43,31],[73,33]],
      props:['festival-bunting','market-stall','flower-cart','notice-board','harvest-crate','cafe-table']
    },
    creative: {
      anchors:[[88,48],[108,60],[100,77],[112,28],[96,72],[105,61]],
      props:['astral-crystal','star-map-table','star-lantern','astral-orrery','sign','festival-bunting']
    },
    nature: {
      anchors:[[90,90],[108,103],[88,112],[110,115],[84,87],[102,94]],
      props:['mushroom-cluster','fallen-log','firefly-cluster','fern','berry-bush','bird-nest']
    },
    community: {
      anchors:[[8,93],[28,105],[40,114],[34,88],[18,99],[31,109]],
      props:['cattails','bird-nest','bench','fountain','lily-pad','flower-cart']
    },
    heartroot: {
      anchors:[[47,51],[73,51],[47,72],[73,72],[52,51],[68,72]],
      props:['flower-arch','fountain','star-lantern','astral-crystal','bench','sign']
    }
  };
  const kitOffsets: readonly (readonly [number,number])[]=[[0,0],[3,1],[-3,1]];
  for(const district of Object.keys(landmarkKits) as NexusCityDistrictId[]){
    const kit=landmarkKits[district];
    let placed=0;
    for(const [anchorIndex,[cx,cy]] of kit.anchors.entries()){
      if(placed>=kit.props.length)break;
      if(getNexusCityDistrict(cx,cy)!==district)continue;
      let clusterPlaced=0;
      for(let index=0;index<kitOffsets.length&&placed<kit.props.length;index++){
        const [dx,dy]=kitOffsets[index]!,x=cx+dx,y=cy+dy;
        if(getNexusCityDistrict(x,y)!==district||!isClearGrass(x,y,0))continue;
        const type=kit.props[placed]!;
        result.push({
          id:'city-landmark-kit-'+district+'-'+anchorIndex+'-'+index+'-'+type,
          type,x,y
        });
        occupied.push({x,y});
        placed++;
        clusterPlaced++;
      }
      if(clusterPlaced===0)continue;
    }
    // A later frontage can consume a hand-authored anchor. Fill only the
    // missing members from safe grass cells in that same district.
    for(let y=5;y<world.height-5&&placed<kit.props.length;y+=2){
      for(let x=5;x<world.width-5&&placed<kit.props.length;x+=2){
        if(getNexusCityDistrict(x,y)!==district||!isClearGrass(x,y,0))continue;
        const type=kit.props[placed]!;
        result.push({id:'city-landmark-kit-'+district+'-fallback-'+x+'-'+y+'-'+type,type,x,y});
        occupied.push({x,y});
        placed++;
      }
    }
  }
  return result;
}
