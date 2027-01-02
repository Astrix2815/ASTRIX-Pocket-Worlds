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
import { PLAYER_SAVE_STORAGE_KEY, createDefaultPlayerSave, serializePlayerSave } from '../src/storage/player-save';
import { withPlayerPosition } from '../src/core/player-profile';
import { ESTATE_PLOTS, HOUSE_STYLES } from '../src/game/estate';

const world = createMultiverseLobbyWorld();
// Residents move during the test. Keep their initial spawn cells out of the static
// route map; live collisions are discovered from the actual movement result below.
const residentIds = new Set(world.decorations.filter(item => item.id.startsWith('city-resident-')).map(item => item.id));
const grid = createAvatarWalkabilityGrid({ ...world, decorations: world.decorations.filter(item => !residentIds.has(item.id)) });
const maxDynamicBlockers = residentIds.size + 1;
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
  // NPCs are live blockers, not permanent map geometry. If their temporary
  // reservations close every cached alternative, retry the static route and
  // let the browser movement step report the next live obstruction.
  if (!visited.has(key(goal))) {
    if (blocked.size) return route(start, goal, new Set<number>());
    throw new Error('No route to building door from '+start.x+','+start.y+' to '+goal.x+','+goal.y);
  }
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
    for (const building of buildings) {
      const blueprint=getNexusBuildingBlueprint(building.id);
      expect(blueprint,building.id).toBeDefined();
      const door=getNexusBuildingDoorstepCandidates(building,blueprint!.footprint)
        .find(point=>isAvatarCellWalkableInGrid(grid,point));
      expect(door,building.id).toBeDefined();
      const blocked=new Set<number>();
      for(let attempt=0;attempt<maxDynamicBlockers&&(position.x!==door!.x||position.y!==door!.y);attempt++){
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
      {
        const output=join(process.env.ASTRIX_EVIDENCE_DIR || testInfo.outputDir,testInfo.project.name,'after');
        await mkdir(output,{recursive:true});
        await page.locator('#game-canvas canvas').screenshot({path:join(output,'nexus-city-interior-'+label+'-'+building.id+'.png')});
      }
      await closeNexusCityInteriorWithEscape(page);
      await expect(page.locator('html')).not.toHaveAttribute('data-nexus-interior');
      const returnedPosition = await readNexusCityPlayerPosition(page);
      expect(returnedPosition, building.id + ' exit preserves the canonical city doorstep').toEqual(door);
      position = returnedPosition;
    }
  });
}


async function readNexusCityPlayerPosition(page: Page): Promise<AvatarPosition> {
  await expect(page.locator('#play-position')).toHaveText(/Position\s+\d+,\s*\d+/i);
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

    for (const building of buildings) {
      const blueprint = getNexusBuildingBlueprint(building.templateId);
      expect(blueprint, building.id + ' canonical room template').toBeDefined();
      const frontageLayout = getNexusInteriorLayout(building.id);
      expect(frontageLayout, building.id + ' frontage room layout').toMatchObject({
        buildingId: building.id, title: building.title
      });
      expect(frontageLayout?.kind, building.id + ' has a purpose-specific room').toMatch(
        /^(shop|workshop|bakery|cottage|townhouse|greenhouse|inn|guild|observatory|clocktower|archive|gallery|boathouse|forest-cabin|herbalist-cabin|garden-house)$/
      );
      expect(frontageLayout?.interactions, building.id + ' has named room fixtures').toHaveLength(3);
      expect(new Set(frontageLayout?.interactions.map(item => item.id)).size, building.id + ' fixture IDs are unique').toBe(3);

      const door = getNexusBuildingDoorstepCandidates(building, blueprint!.footprint)
        .find(point => isAvatarCellWalkableInGrid(grid, point));
      expect(door, building.id + ' has a walkable frontage doorstep').toBeDefined();

      const temporarilyBlocked = new Set<number>();
      for (let attempt = 0; attempt < maxDynamicBlockers && (position.x !== door!.x || position.y !== door!.y); attempt += 1) {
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
          // Give a wandering resident time to leave the attempted cell before
          // the next path is calculated; the obstacle is intentionally transient.
          await page.waitForTimeout(180);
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

      {
        const output = join(process.env.ASTRIX_EVIDENCE_DIR || testInfo.outputDir, testInfo.project.name, 'secondary-' + label);
        await mkdir(output, { recursive: true });
        await page.locator('#game-canvas canvas').screenshot({
          path: join(output, 'nexus-city-secondary-' + label + '-' + building.id + '.png')
        });
      }

      await closeNexusCityInteriorWithEscape(page);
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


test('Market Arcade Hall cabinet opens the connected ASTRIX Arcade launcher from inside Nexus City', async ({ page }, testInfo) => {
  test.setTimeout(240_000);
  expect(['desktop-chromium', 'mobile-chromium']).toContain(testInfo.project.name);
  await page.clock.setFixedTime(SECONDARY_DAYTIME);
  await page.goto('/?preview=city');
  await expect(page.locator('#play-position')).toBeVisible();

  const building = NEXUS_SECONDARY_BUILDINGS.find(item => item.id === 'market-shopfront-row-09')!;
  expect(building.title).toBe('Market Arcade Hall');
  const blueprint = getNexusBuildingBlueprint(building.templateId);
  expect(blueprint, 'Market Arcade Hall template').toBeDefined();
  const layout = getNexusInteriorLayout(building.id);
  expect(layout?.interactions.map(item => item.id)).toEqual([
    'market-shopfront-row-09-arcade-cabinet',
    'market-shopfront-row-09-arcade-scoreboard',
    'market-shopfront-row-09-ticket-counter'
  ]);
  const door = getNexusBuildingDoorstepCandidates(building, blueprint!.footprint)
    .find(point => isAvatarCellWalkableInGrid(grid, point));
  expect(door, 'Market Arcade Hall walkable doorstep').toBeDefined();
  let position = await readNexusCityPlayerPosition(page);
  const temporarilyBlocked = new Set<number>();
  for(let attempt=0;attempt<maxDynamicBlockers &&
      (position.x!==door!.x || position.y!==door!.y);attempt++){
    const path=route(position,door!,temporarilyBlocked);
    const result=await page.evaluate(steps=>{
      const read=():AvatarPosition=>{
        const match=/Position\s+(\d+),\s*(\d+)/i.exec(document.querySelector('#play-position')?.textContent??'');
        if(!match)throw new Error('Nexus Preview did not publish a player position.');
        return {x:Number(match[1])-1,y:Number(match[2])-1};
      };
      const deltas:Record<AvatarDirection,{x:number;y:number}>={
        up:{x:0,y:-1},right:{x:1,y:0},down:{x:0,y:1},left:{x:-1,y:0}
      };
      for(const direction of steps){
        const before=read(),delta=deltas[direction];
        const attempted={x:before.x+delta.x,y:before.y+delta.y};
        window.dispatchEvent(new CustomEvent('astrix:play-move',{detail:direction}));
        const after=read();
        if(after.x===before.x&&after.y===before.y)return {position:after,blocked:attempted};
      }
      return {position:read(),blocked:null};
    },path);
    position=result.position;
    if(result.blocked){
      temporarilyBlocked.add(result.blocked.y*grid.width+result.blocked.x);
      await page.waitForTimeout(150);
    }
  }
  expect(position,'Market Arcade Hall doorstep').toEqual(door);

  await page.evaluate(()=>window.dispatchEvent(new CustomEvent('astrix:play-interact')));
  await expect(page.locator('html')).toHaveAttribute('data-nexus-interior','market-shopfront-row-09');
  await expect(page.locator('html')).toHaveAttribute('data-nexus-interior-layout-kind','shop');

  // From the room spawn, two left steps and one up step put the player next
  // to the authored cabinet, not the scoreboard or prize counter.
  await page.evaluate(()=>{
    for(const direction of ['left','left','up']){
      window.dispatchEvent(new CustomEvent('astrix:play-move',{detail:direction}));
    }
    window.dispatchEvent(new CustomEvent('astrix:play-interact'));
  });
  await expect(page.locator('#play-astrix-arcade-dialog')).toBeVisible();
  await expect(page.locator('#astrix-arcade-title')).toContainText('Astral Arcade');
  const accountDialog = page.locator('#account-dialog');
  if (await accountDialog.evaluate((element) => (element as HTMLDialogElement).open)) {
    await page.locator('#account-close-button').click();
    await expect(accountDialog).toBeHidden();
  }
  await page.locator('#astrix-arcade-close').click();
  await expect(page.locator('#play-astrix-arcade-dialog')).not.toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('html')).not.toHaveAttribute('data-nexus-interior');
  expect(await readNexusCityPlayerPosition(page)).toEqual(door);
});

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
    for (let attempt = 0; attempt < maxDynamicBlockers && (position.x !== door!.x || position.y !== door!.y); attempt += 1) {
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
      if (result.blocked) {
        temporarilyBlocked.add(result.blocked.y * grid.width + result.blocked.x);
        await page.waitForTimeout(180);
      }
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

test('every saved player-built house style renders, opens and returns to its exact doorway', async ({ page }, testInfo) => {
  test.setTimeout(300_000);
  expect(['desktop-chromium', 'mobile-chromium']).toContain(testInfo.project.name);
  const plot = ESTATE_PLOTS.find(item => item.id === 'lot-northwest')!;
  const templates = {
    cottage: { templateId: 'city-building-cottage-01', kind: 'cottage' },
    townhouse: { templateId: 'city-building-townhouse-03', kind: 'townhouse' },
    observatory: { templateId: 'city-building-observatory-09', kind: 'observatory' },
    'forest-cabin': { templateId: 'city-building-forest-cabin-17', kind: 'forest-cabin' },
    'garden-house': { templateId: 'city-building-garden-house-19', kind: 'garden-house' }
  } as const;
  const cases = HOUSE_STYLES.map(style => {
    const entry = templates[style];
    const buildingId = 'estate-house-' + style + '-' + plot.id;
    const template = getNexusBuildingBlueprint(entry.templateId);
    expect(template, entry.templateId + ' authored template').toBeDefined();
    const door = getNexusBuildingDoorstepCandidates(
      { id: buildingId, x: plot.x, y: plot.y }, template!.footprint
    )[0]!;
    const save = createDefaultPlayerSave(new Date('2026-12-31T03:30:00Z'));
    save.estate = {
      schemaVersion: 1,
      coins: 0,
      ownedPlots: [plot.id],
      buildings: [{
        plotId: plot.id,
        style,
        builtAt: '2026-12-31T03:00:00.000Z'
      }]
    };
    save.profile = withPlayerPosition(save.profile, 'astrix-multiverse-lobby', door);
    return {
      style,
      buildingId,
      kind: entry.kind,
      door,
      serialized: serializePlayerSave(save)
    };
  });
  const documents = Object.fromEntries(cases.map(entry => [entry.style, entry.serialized]));
  // Register once: each navigation selects its own save by the URL parameter.
  // Repeated init scripts would all run on every reload and the last one would
  // mask the earlier styles, giving false-positive coverage.
  await page.addInitScript(({ key, savedDocuments }) => {
    const style = new URL(window.location.href).searchParams.get('estate-style') ?? '';
    const value = savedDocuments[style];
    if (typeof value === 'string') window.localStorage.setItem(key, value);
  }, { key: PLAYER_SAVE_STORAGE_KEY, savedDocuments: documents });
  await page.clock.setFixedTime(new Date('2026-12-31T03:30:00Z'));

  for (const entry of cases) {
    await page.goto('/?preview=city&estate-style=' + entry.style);
    await expect(page.locator('#play-position')).toBeVisible();
    await expect.poll(() => readNexusCityPlayerPosition(page)).toEqual(entry.door);

    const opened = await page.evaluate(() => {
      window.dispatchEvent(new CustomEvent('astrix:play-interact'));
      return {
        interior: document.documentElement.dataset.nexusInterior ?? null,
        kind: document.documentElement.dataset.nexusInteriorLayoutKind ?? null
      };
    });
    expect(opened.interior, entry.buildingId + ' interior').toBe(entry.buildingId);
    expect(opened.kind, entry.buildingId + ' room kind').toBe(entry.kind);
    await closeNexusCityInteriorWithEscape(page);
    await expect(page.locator('html')).not.toHaveAttribute('data-nexus-interior');
    expect(await readNexusCityPlayerPosition(page), entry.buildingId + ' return doorway').toEqual(entry.door);
  }
});


async function closeNexusCityInteriorWithEscape(page: Page): Promise<void> {
  // Exercise the documented, platform-independent ESC exit path. Coordinate
  // calculations against the scaled Phaser canvas were brittle on mobile and
  // could leave the player trapped in a room even though the runtime exit works.
  await page.keyboard.press('Escape');
}
