/** Shared logical routes for Nexus City. These points remain map/collision data. */
export type NexusCitySplinePoint = readonly [x:number,y:number];
export type NexusCitySplineRoute = readonly NexusCitySplinePoint[];
export interface NexusCitySplineSample { x:number; y:number; }

export type NexusCitySplineSurface='grass'|'sand'|'stone'|'water';

/** Roads may cross meadow/sand displays; river highlights stay strictly on water. */
export function canDrawNexusCitySplineOnSurface(
  routeKind:'sand'|'water',
  surface:NexusCitySplineSurface|undefined
):boolean{
  return routeKind==='sand'
    ? surface==='grass'||surface==='sand'||surface==='stone'
    : surface==='water';
}

export const NEXUS_CITY_SAND_ROUTES:readonly NexusCitySplineRoute[]=[
  [[60,2],[58,14],[60,27],[59,40],[60,52],[60,60],[62,73],[59,87],[61,103],[60,118]],
  [[2,60],[15,58],[29,60],[43,62],[60,60],[76,58],[90,60],[104,62],[118,60]],
  [[20,2],[22,13],[20,24],[26,34],[37,43],[48,52],[60,60]],
  [[44,20],[50,18],[60,20],[70,18],[78,20]],
  [[100,2],[98,12],[100,22],[95,32],[88,42],[77,52],[60,60]],
  [[12,108],[22,106],[31,101],[37,96],[40,92],[44,86],[52,74],[60,60]],
  [[118,108],[106,108],[94,104],[86,98],[80,92],[76,86],[68,76],[60,60]],
  [[8,32],[14,30],[22,31],[30,30],[36,26]],
  [[84,32],[92,30],[104,31],[112,28]],
  [[8,88],[18,90],[30,88],[38,82]],
  [[84,82],[94,84],[104,86],[114,84]],
  [[32,40],[37,43],[40,49],[41,56],[45,60]],
  [[88,40],[83,44],[80,50],[79,56],[75,60]],
  [[34,82],[39,87],[41,94],[39,101],[34,106]],
  [[86,82],[81,87],[79,94],[81,101],[86,106]]
] as const;

export const NEXUS_CITY_RIVER_ROUTE:NexusCitySplineRoute=[
  [8,94],[16,96],[25,96],[34,94],[40,92],[50,90],[60,90],
  [70,92],[80,92],[90,96],[100,99],[110,98],[118,94]
] as const;

/** Catmull–Rom samples for continuous display paths and quantized map rasterization. */
export function sampleNexusCitySpline(
  points:NexusCitySplineRoute,
  stepsPerSegment=24
):NexusCitySplineSample[]{
  if(points.length===0)return [];
  if(points.length===1)return [{x:points[0]![0],y:points[0]![1]}];
  const steps=Math.max(2,Math.min(64,Math.floor(Number.isFinite(stepsPerSegment)?stepsPerSegment:24)));
  const samples:NexusCitySplineSample[]=[];
  for(let index=0;index<points.length-1;index+=1){
    const p0=points[Math.max(0,index-1)]!;
    const p1=points[index]!;
    const p2=points[index+1]!;
    const p3=points[Math.min(points.length-1,index+2)]!;
    for(let step=0;step<=steps;step+=1){
      if(index>0&&step===0)continue;
      const t=step/steps,t2=t*t,t3=t2*t;
      const catmull=(a:number,b:number,c:number,d:number):number=>
        0.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t2+(-a+3*b-3*c+d)*t3);
      samples.push({x:catmull(p0[0],p1[0],p2[0],p3[0]),y:catmull(p0[1],p1[1],p2[1],p3[1])});
    }
  }
  return samples;
}
