import { expect, test, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { createAvatarWalkabilityGrid, isAvatarCellWalkableInGrid, type AvatarDirection, type AvatarPosition } from '../src/core/world-avatar';
import { createMultiverseLobbyWorld } from '../src/game/multiverse-lobby';
import { getNexusBuildingBlueprint } from '../src/game/nexus-building-art';
import { getNexusBuildingDoorstepCandidates } from '../src/game/nexus-building-access';
import { getNexusCityBusinessHours } from '../src/game/nexus-city-life';
import { NEXUS_SECONDARY_BUILDINGS } from '../src/game/nexus-secondary-buildings';
import { getNexusInteriorLayout } from '../src/game/nexus-city-interiors';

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
    expect(['desktop-chromium', 'mobile-chromium']).toContain(testInfo.project.name);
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
      await closeNexusCityInteriorWithPointer(page, testInfo.project.name);
      await expect(page.locator('html')).not.toHaveAttribute('data-nexus-interior');
      const returnedPosition = await readNexusCityPlayerPosition(page);
      expect(returnedPosition, building.id + ' exit preserves the canonical city doorstep').toEqual(door);
      position = returnedPosition;
    }
  });
}


async function readNexusCityPlayerPosition(page: Page): Promise<AvatarPosition> {
  await expect(page.locator('#play-position')).toHaveText(/Position\\s+\\d+,\\s*\\d+/i);
  const text = await page.locator('#play-position').textContent();
  const match = /Position\s+(\d+),\s*(\d+)/i.exec(text ?? '');
  if (!match) throw new Error('Nexus Preview did not publish a player position.');
  return { x: Number(match[1]) - 1, y: Number(match[2]) - 1 };
}

const SECONDARY_DAYTIME = new Date('2026-12-31T03:30:00Z');
const SECONDARY_EVENING = new Date('2026-12-31T11:30:00Z');
const SECONDARY_DAYTIME_BUILDINGS = NEXUS_SECONDARY_BUILDINGS.filter(building => {
  const hours = getNexusCityBusinessHours(building.templateId, SECONDARY_DAYTIME);
  return !hours || hours.open;
});
const SECONDARY_EVENING_ONLY_BUILDINGS = NEXUS_SECONDARY_BUILDINGS.filter(building => {
  const daytime = getNexusCityBusinessHours(building.templateId, SECONDARY_DAYTIME);
  const evening = getNexusCityBusinessHours(building.templateId, SECONDARY_EVENING);
  return Boolean(evening?.open && !daytime?.open);
});

test('all secondary frontage IDs are covered by deterministic open-hour windows', () => {
  const covered = new Set([
    ...SECONDARY_DAYTIME_BUILDINGS.map(building => building.id),
    ...SECONDARY_EVENING_ONLY_BUILDINGS.map(building => building.id)
  ]);
  expect(SECONDARY_DAYTIME_BUILDINGS.length).toBeGreaterThan(0);
  expect(SECONDARY_EVENING_ONLY_BUILDINGS.length).toBeGreaterThan(0);
  expect(covered).toEqual(new Set(NEXUS_SECONDARY_BUILDINGS.map(building => building.id)));
  expect(covered.size).toBe(38);
});

for (const [label, instant, buildings] of [
  ['daytime', SECONDARY_DAYTIME, SECONDARY_DAYTIME_BUILDINGS],
  ['evening', SECONDARY_EVENING, SECONDARY_EVENING_ONLY_BUILDINGS]
] as const) {
  test('secondary frontages open and return to their exact city doorstep during ' + label, async ({ page }, testInfo) => {
    test.setTimeout(900_000);
    expect(['desktop-chromium', 'mobile-chromium']).toContain(testInfo.project.name);
    await page.clock.setFixedTime(instant);
    await page.goto('/?preview=city');
    await expect(page.locator('#play-position')).toBeVisible();

    let position = await readNexusCityPlayerPosition(page);
    expect(buildings.length, 'secondary frontages assigned to ' + label).toBeGreaterThan(0);
    const openedFrontageIds = NEXUS_SECONDARY_BUILDINGS.map(building => building.id);
    expect(openedFrontageIds).toHaveLength(38);
    expect(new Set(openedFrontageIds).size).toBe(openedFrontageIds.length);
    const openedFrontages: string[] = [];

    for (const [index, building] of buildings.entries()) {
      const blueprint = getNexusBuildingBlueprint(building.templateId);
      expect(blueprint, building.id + ' canonical room template').toBeDefined();
      const frontageLayout = getNexusInteriorLayout(building.id);
      const templateLayout = getNexusInteriorLayout(building.templateId);
      expect(frontageLayout, building.id + ' frontage room layout').toMatchObject({
        buildingId: building.id, title: building.title, kind: templateLayout?.kind
      });

      const door = getNexusBuildingDoorstepCandidates(building, blueprint!.footprint)
        .find(point => isAvatarCellWalkableInGrid(grid, point));
      expect(door, building.id + ' has a walkable frontage doorstep').toBeDefined();

      const temporarilyBlocked = new Set<number>();
      for (let attempt = 0; attempt < 40 && (position.x !== door!.x || position.y !== door!.y); attempt += 1) {
        const path = route(position, door!, temporarilyBlocked);
        const result = await page.evaluate(steps => {
          const read = (): AvatarPosition => {
            const text = document.querySelector('#play-position')?.textContent ?? '';
            const match = /Position\s+(\d+),\s*(\d+)/i.exec(text);
            if (!match) throw new Error('Nexus Preview did not publish a player position.');
            return { x: Number(match[1]) - 1, y: Number(match[2]) - 1 };
          };
          const deltas: Record<AvatarDirection, { x: number; y: number }> = {
            up: { x: 0, y: -1 }, right: { x: 1, y: 0 },
            down: { x: 0, y: 1 }, left: { x: -1, y: 0 }
          };
          for (const direction of steps) {
            const before = read();
            const delta = deltas[direction];
            const attempted = { x: before.x + delta.x, y: before.y + delta.y };
            window.dispatchEvent(new CustomEvent('astrix:play-move', { detail: direction }));
            const after = read();
            if (after.x === before.x && after.y === before.y) {
              return { position: after, blocked: attempted };
            }
          }
          return { position: read(), blocked: null };
        }, path);
        position = result.position;
        if (result.blocked) {
          temporarilyBlocked.add(result.blocked.y * grid.width + result.blocked.x);
        }
      }
      expect(position, building.id + ' reachable doorstep').toEqual(door);

      const opened = await page.evaluate(() => {
        window.dispatchEvent(new CustomEvent('astrix:play-interact'));
        return {
          interior: document.documentElement.dataset.nexusInterior ?? null,
          layoutKind: document.documentElement.dataset.nexusInteriorLayoutKind ?? null
        };
      });
      expect(opened.interior, building.id + ' opens its own frontage interior').toBe(building.id);
      expect(opened.layoutKind, building.id + ' resolves its mapped room layout').toBe(frontageLayout?.kind);

      if (process.env.ASTRIX_EVIDENCE_DIR &&
        [0, Math.floor(buildings.length / 2), buildings.length - 1].includes(index)) {
        const output = join(process.env.ASTRIX_EVIDENCE_DIR, testInfo.project.name, 'secondary-' + label);
        await mkdir(output, { recursive: true });
        await page.locator('#game-canvas canvas').screenshot({
          path: join(output, building.id + '.png')
        });
      }

      await closeNexusCityInteriorWithPointer(page, testInfo.project.name);
      await expect(page.locator('html')).not.toHaveAttribute('data-nexus-interior');
      const returnedPosition = await readNexusCityPlayerPosition(page);
      expect(returnedPosition, building.id + ' exit preserves the exact city doorstep').toEqual(door);
      position = returnedPosition;
      openedFrontages.push(building.id);
    }
    expect(openedFrontages).toHaveLength(buildings.length);
    expect(new Set(openedFrontages)).toEqual(new Set(buildings.map(building => building.id)));
  });
}


const SECONDARY_AFTER_HOURS = new Date('2026-12-31T16:30:00Z');
const SECONDARY_AFTER_HOURS_BUILDINGS = [
  ...new Map(
    NEXUS_SECONDARY_BUILDINGS
      .filter(building => getNexusCityBusinessHours(building.templateId, SECONDARY_AFTER_HOURS))
      .map(building => [building.templateId, building])
  ).values()
];

test('every secondary business template prevents entry after closing', async ({ page }) => {
  test.setTimeout(900_000);
  await page.clock.setFixedTime(SECONDARY_AFTER_HOURS);
  await page.goto('/?preview=city');
  await expect(page.locator('#play-position')).toBeVisible();

  expect(SECONDARY_AFTER_HOURS_BUILDINGS.length).toBeGreaterThan(0);
  const testedTemplates: string[] = [];
  let position = await readNexusCityPlayerPosition(page);

  for (const building of SECONDARY_AFTER_HOURS_BUILDINGS) {
    const hours = getNexusCityBusinessHours(building.templateId, SECONDARY_AFTER_HOURS);
    expect(hours, building.templateId + ' has a venue schedule').not.toBeNull();
    expect(hours!.open, building.templateId + ' is closed at 23:30 Nexus time').toBe(false);

    const blueprint = getNexusBuildingBlueprint(building.templateId);
    expect(blueprint, building.templateId + ' canonical room template').toBeDefined();
    const door = getNexusBuildingDoorstepCandidates(building, blueprint!.footprint)
      .find(point => isAvatarCellWalkableInGrid(grid, point));
    expect(door, building.id + ' has a reachable doorstep').toBeDefined();

    const temporarilyBlocked = new Set<number>();
    for (let attempt = 0; attempt < 40 && (position.x !== door!.x || position.y !== door!.y); attempt += 1) {
      const path = route(position, door!, temporarilyBlocked);
      const result = await page.evaluate(steps => {
        const read = (): AvatarPosition => {
          const text = document.querySelector('#play-position')?.textContent ?? '';
          const match = /Position\s+(\d+),\s*(\d+)/i.exec(text);
          if (!match) throw new Error('Nexus Preview did not publish a player position.');
          return { x: Number(match[1]) - 1, y: Number(match[2]) - 1 };
        };
        const deltas: Record<AvatarDirection, { x: number; y: number }> = {
          up: { x: 0, y: -1 }, right: { x: 1, y: 0 },
          down: { x: 0, y: 1 }, left: { x: -1, y: 0 }
        };
        for (const direction of steps) {
          const before = read();
          const delta = deltas[direction];
          const attempted = { x: before.x + delta.x, y: before.y + delta.y };
          window.dispatchEvent(new CustomEvent('astrix:play-move', { detail: direction }));
          const after = read();
          if (after.x === before.x && after.y === before.y) return { position: after, blocked: attempted };
        }
        return { position: read(), blocked: null };
      }, path);
      position = result.position;
      if (result.blocked) temporarilyBlocked.add(result.blocked.y * grid.width + result.blocked.x);
    }
    expect(position, building.id + ' reachable closed venue doorstep').toEqual(door);

    const result = await page.evaluate(() => {
      let message = '';
      const onInteraction = (event: Event) => {
        message = String((event as CustomEvent<{ message?: string }>).detail?.message ?? '');
      };
      window.addEventListener('astrix:play-interaction', onInteraction);
      window.dispatchEvent(new CustomEvent('astrix:play-interact'));
      window.removeEventListener('astrix:play-interaction', onInteraction);
      return { interior: document.documentElement.dataset.nexusInterior ?? null, message };
    });
    expect(result.interior, building.id + ' does not open while closed').toBeNull();
    expect(result.message, building.id + ' explains the next opening time')
      .toContain(String(hours!.opensAt).padStart(2, '0') + ':00');
    testedTemplates.push(building.templateId);
  }

  expect(new Set(testedTemplates)).toEqual(new Set(SECONDARY_AFTER_HOURS_BUILDINGS.map(building => building.templateId)));
  expect(new Set(testedTemplates).size).toBe(SECONDARY_AFTER_HOURS_BUILDINGS.length);
});

async function closeNexusCityInteriorWithPointer(page: Page, projectName: string): Promise<void> {
  const canvas = page.locator('#game-canvas canvas');
  const target = await canvas.evaluate(element => {
    const rect = element.getBoundingClientRect();
    const dataset = document.documentElement.dataset;
    const panelWidth = Number(dataset.nexusInteriorPanelWidth);
    const panelHeight = Number(dataset.nexusInteriorPanelHeight);
    const uiScale = Number(dataset.nexusInteriorUiScale);
    const cameraZoom = Number(dataset.nexusInteriorCameraZoom);
    if (![panelWidth, panelHeight, uiScale, cameraZoom].every(Number.isFinite) ||
        panelWidth <= 0 || panelHeight <= 0 || uiScale <= 0 || cameraZoom <= 0) {
      throw new Error('Interior close-button geometry was not published.');
    }
    // PlayScene uses a 1024×768 logical canvas. The fixed-scroll interior
    // container is scaled by 1/cameraZoom, cancelling the camera zoom.
    const logicalX = 1024 / 2 + (panelWidth / 2 - 26) * uiScale * cameraZoom;
    const logicalY = 768 / 2 + (-panelHeight / 2 + 25) * uiScale * cameraZoom;
    return { x: logicalX * rect.width / 1024, y: logicalY * rect.height / 768 };
  });
  if (projectName === 'mobile-chromium') {
    await canvas.tap({ position: target });
  } else {
    await canvas.click({ position: target });
  }
}
