import { expect, test } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { createAvatarWalkabilityGrid, isAvatarCellWalkableInGrid, type AvatarDirection, type AvatarPosition } from '../src/core/world-avatar';
import { createMultiverseLobbyWorld } from '../src/game/multiverse-lobby';
import { getNexusBuildingBlueprint } from '../src/game/nexus-building-art';
import { getNexusBuildingDoorstepCandidates } from '../src/game/nexus-building-access';
import { getNexusCityBusinessHours } from '../src/game/nexus-city-life';

const world = createMultiverseLobbyWorld();
const grid = createAvatarWalkabilityGrid(world);
const directions: readonly { direction: AvatarDirection; dx: number; dy: number }[] = [
  { direction:'right',dx:1,dy:0 }, { direction:'down',dx:0,dy:1 },
  { direction:'left',dx:-1,dy:0 }, { direction:'up',dx:0,dy:-1 }
];

function route(start: AvatarPosition, goal: AvatarPosition, blocked: ReadonlySet<number>): AvatarDirection[] {
  const key = (p: AvatarPosition) => p.y * grid.width + p.x;
  const queue = [start], parents = new Map<number, { from: number; direction: AvatarDirection }>();
  const visited = new Set([key(start)]);
  for (let i=0; i<queue.length && !visited.has(key(goal)); i++) {
    const current=queue[i]!;
    for (const step of directions) {
      const next={x:current.x+step.dx,y:current.y+step.dy}, nextKey=key(next);
      if (visited.has(nextKey)||blocked.has(nextKey)||!isAvatarCellWalkableInGrid(grid,next)) continue;
      visited.add(nextKey);
      parents.set(nextKey,{from:key(current),direction:step.direction});
      queue.push(next);
    }
  }
  if (!visited.has(key(goal))) throw new Error('No route to building door');
  const path: AvatarDirection[]=[];
  for (let at=key(goal); at!==key(start);) {
    const link=parents.get(at);
    if (!link) throw new Error('Incomplete building route');
    path.push(link.direction); at=link.from;
  }
  return path.reverse();
}

for (const [label, instant] of [
  ['daytime','2026-12-31T03:30:00Z'], ['evening','2026-12-31T11:30:00Z']
] as const) {
  test('canonical interiors open and return during '+label, async ({ page }, testInfo) => {
    test.setTimeout(900_000);
    const date=new Date(instant);
    await page.clock.setFixedTime(date);
    await page.goto('/?preview=city');
    await expect(page.locator('#play-position')).toBeVisible();
    let position={x:65,y:65};
    const buildings=world.decorations.filter(item=>item.id.startsWith('city-building-')).filter(item=>{
      const hours=getNexusCityBusinessHours(item.id,date);
      return label==='daytime' ? !hours||hours.open : Boolean(hours?.open&&!getNexusCityBusinessHours(item.id,new Date('2026-12-31T03:30:00Z'))?.open);
    });
    expect(buildings.length).toBeGreaterThan(0);
    for (const [index,building] of buildings.entries()) {
      const blueprint=getNexusBuildingBlueprint(building.id);
      expect(blueprint,building.id).toBeDefined();
      const door=getNexusBuildingDoorstepCandidates(building,blueprint!.footprint)
        .find(point=>isAvatarCellWalkableInGrid(grid,point));
      expect(door,building.id).toBeDefined();
      const blocked=new Set<number>();
      for(let attempt=0;attempt<40&&(position.x!==door!.x||position.y!==door!.y);attempt++){
        const path=route(position,door!,blocked);
        const result=await page.evaluate(steps=>{
          const read=()=>{
            const match=/Position\s+(\d+),\s*(\d+)/i.exec(document.querySelector('#play-position')?.textContent??'');
            if(!match)throw Error('Missing player position');
            return {x:Number(match[1])-1,y:Number(match[2])-1};
          };
          const delta={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]} as const;
          for(const direction of steps){
            const before=read();
            window.dispatchEvent(new CustomEvent('astrix:play-move',{detail:direction}));
            const after=read();
            if(before.x===after.x&&before.y===after.y){
              const [dx,dy]=delta[direction];
              return {position:after,blocked:{x:before.x+dx,y:before.y+dy}};
            }
          }
          return {position:read(),blocked:null};
        },path);
        position=result.position;
        if(result.blocked)blocked.add(result.blocked.y*grid.width+result.blocked.x);
      }
      expect(position,building.id+' reachable door').toEqual(door);
      const result=await page.evaluate(()=>{
        let message='';
        const listen=(event:Event)=>{message=String((event as CustomEvent<{message:string}>).detail?.message??'');};
        window.addEventListener('astrix:play-interaction',listen);
        window.dispatchEvent(new CustomEvent('astrix:play-interact'));
        window.removeEventListener('astrix:play-interaction',listen);
        return {interior:document.documentElement.dataset.nexusInterior,nearby:document.documentElement.dataset.nearbyInteractionId,message};
      });
      expect(result.interior,building.id+' '+JSON.stringify(result)).toBe(building.id);
      if(process.env.ASTRIX_EVIDENCE_DIR && [0,Math.floor(buildings.length/2),buildings.length-1].includes(index)){
        const output=join(process.env.ASTRIX_EVIDENCE_DIR,testInfo.project.name,'after');
        await mkdir(output,{recursive:true});
        await page.locator('#game-canvas canvas').screenshot({path:join(output,'interior-'+label+'-'+building.id+'.png')});
      }
      await page.keyboard.press('Escape');
      await expect(page.locator('html')).not.toHaveAttribute('data-nexus-interior');
      position=door!;
    }
  });
}
