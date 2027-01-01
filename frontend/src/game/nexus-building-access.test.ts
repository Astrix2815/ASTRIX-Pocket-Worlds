import { ESTATE_PLOTS, HOUSE_STYLES } from './estate';
import { getNexusEstateHouseIdentity } from './nexus-building-identity';
import { NEXUS_SECONDARY_BUILDINGS } from './nexus-secondary-buildings';
import { getNexusBuildingBlueprint, getNexusBuildingFootprint } from './nexus-building-art';
import { getNexusCityBuildingArtMode, getNexusCityBuildingPixelCanvasSize, getNexusCityBuildingTextureKey, getNexusCityInteriorTextureKey } from './nexus-building-sprites';
import { describe, expect, it } from 'vitest';
import { createAvatarWalkabilityGrid, isAvatarCellWalkableInGrid } from '../core/world-avatar';
import { NEXUS_BUILDING_BLUEPRINTS } from './nexus-building-art';
import { getNexusBuildingDoorDistance, getNexusBuildingDoorstepCandidates, getNexusBuildingDoorThreshold } from './nexus-building-access';
import { createMultiverseLobbyWorld, NEXUS_CITY_SPAWN } from './multiverse-lobby';
import { getNexusInteriorAction, getNexusInteriorLayout, moveNexusInteriorPosition, type NexusInteriorDirection } from './nexus-city-interiors';

const directions: NexusInteriorDirection[] = ['up', 'right', 'down', 'left'];
const key = (point: { x: number; y: number }) => point.x + ',' + point.y;

describe('Nexus City building access', () => {
  it('connects every canonical doorway to the city spawn outside its collision footprint', () => {
    const world = createMultiverseLobbyWorld();
    const grid = createAvatarWalkabilityGrid(world);
    const queue: Array<{ x: number; y: number }> = [NEXUS_CITY_SPAWN];
    const visited = new Set([key(NEXUS_CITY_SPAWN)]);
    for (let cursor = 0; cursor < queue.length; cursor++) {
      const current = queue[cursor]!;
      for (const [dx, dy] of [[0,-1],[1,0],[0,1],[-1,0]] as const) {
        const next = { x: current.x + dx, y: current.y + dy };
        if (visited.has(key(next)) || !isAvatarCellWalkableInGrid(grid, next)) continue;
        visited.add(key(next)); queue.push(next);
      }
    }
    for (const blueprint of NEXUS_BUILDING_BLUEPRINTS) {
      const building = world.decorations.find(item => item.id === blueprint.id);
      expect(building, blueprint.id).toBeDefined();
      const door = getNexusBuildingDoorstepCandidates(building!, blueprint.footprint)[0];
      expect(isAvatarCellWalkableInGrid(grid, door!), blueprint.id + ' central entrance is open').toBe(true);
      expect(door, blueprint.id + ' has an open doorstep').toBeDefined();
      expect(visited.has(key(door!)), blueprint.id + ' has a connected doorstep').toBe(true);
      expect(getNexusBuildingDoorDistance(door!, building!)).toBe(0);
      expect(isAvatarCellWalkableInGrid(grid, building!)).toBe(false);
    }
  });

  it('provides connected, enterable interiors for the existing secondary street fronts', () => {
    const world = createMultiverseLobbyWorld();
    const grid = createAvatarWalkabilityGrid(world);
    const queue: Array<{ x: number; y: number }> = [NEXUS_CITY_SPAWN];
    const visited = new Set([key(NEXUS_CITY_SPAWN)]);
    for (let cursor = 0; cursor < queue.length; cursor++) {
      const current = queue[cursor]!;
      for (const [dx,dy] of [[0,-1],[1,0],[0,1],[-1,0]] as const) {
        const next = {x:current.x+dx,y:current.y+dy};
        if (visited.has(key(next)) || !isAvatarCellWalkableInGrid(grid,next)) continue;
        visited.add(key(next)); queue.push(next);
      }
    }
    expect(NEXUS_SECONDARY_BUILDINGS.length).toBeGreaterThan(0);
    expect(new Set(NEXUS_SECONDARY_BUILDINGS.map(item => item.id)).size).toBe(NEXUS_SECONDARY_BUILDINGS.length);
    for (const building of NEXUS_SECONDARY_BUILDINGS) {
      const blueprint = getNexusBuildingBlueprint(building.templateId)!;
      const door = getNexusBuildingDoorstepCandidates(building,blueprint.footprint)[0]!;
      expect(isAvatarCellWalkableInGrid(grid,door),building.id+' central door is open').toBe(true);
      expect(visited.has(key(door)),building.id+' door connects to spawn').toBe(true);
      expect(getNexusBuildingDoorDistance(door,building),building.id+' door distance').toBe(0);
      const interior=getNexusInteriorLayout(building.id);
      expect(interior,building.id+' interior').toMatchObject({buildingId:building.id,title:building.title});
      expect(interior!.interactions.length,building.id+' has usable frontage fixtures').toBeGreaterThanOrEqual(3);
      expect(interior!.interactions.every(item=>item.id.startsWith(building.id+'-')),building.id+' has frontage-specific fixture IDs').toBe(true);
      expect(getNexusCityInteriorTextureKey(building.id),building.id+' room artwork')
        .toBe(getNexusCityInteriorTextureKey(building.templateId));
    }
  });

  it('places visible thresholds on the exact collision edge of each entrance', () => {
    const world = createMultiverseLobbyWorld();
    const grid = createAvatarWalkabilityGrid(world);
    const entries = [
      ...NEXUS_BUILDING_BLUEPRINTS.map(item => ({
        ...world.decorations.find(decoration => decoration.id === item.id)!, footprint: item.footprint
      })),
      ...NEXUS_SECONDARY_BUILDINGS.map(item => ({
        ...item, footprint: getNexusBuildingBlueprint(item.templateId)!.footprint
      }))
    ];
    const doors = new Set<string>();
    for (const item of entries) {
      const {side,door,edge} = getNexusBuildingDoorThreshold(item,item.footprint);
      expect(doors.has(key(door)),item.id+' has a unique entrance').toBe(false);
      doors.add(key(door));
      const left = item.x - Math.floor(item.footprint[0] / 2);
      const top = item.y - Math.floor(item.footprint[1] / 2);
      for (let y = top; y < top + item.footprint[1]; y++) {
        for (let x = left; x < left + item.footprint[0]; x++) {
          expect(isAvatarCellWalkableInGrid(grid,{x,y}),item.id+' collision at '+x+','+y).toBe(false);
        }
      }
      if (side === 'south') {
        expect(door.y).toBe(top + item.footprint[1]);
        expect(edge[0].y).toBe(door.y);
        expect(edge[1].y).toBe(door.y);
      } else {
        expect(door.x).toBe(left + item.footprint[0]);
        expect(edge[0].x).toBe(door.x);
        expect(edge[1].x).toBe(door.x);
      }
    }
  });

  it('requires proximity to a front door instead of a rear wall or a misplaced top-left origin', () => {
    const building = { id: 'city-building-observatory-09', x: 86, y: 2 };
    expect(getNexusBuildingDoorstepCandidates(building, [7,7])[0]).toEqual({ x: 86, y: 6 });
    expect(getNexusBuildingDoorDistance({x:86,y:6}, building)).toBe(0);
    expect(getNexusBuildingDoorDistance({x:86,y:-2}, building)).toBe(8);
    expect(getNexusBuildingDoorDistance({x:0,y:0}, {id:'city-tree-1',x:0,y:0})).toBeUndefined();
  });

  it('makes every interior action and exit usable from its spawn', () => {
    for (const blueprint of NEXUS_BUILDING_BLUEPRINTS) {
      const layout = getNexusInteriorLayout(blueprint.id)!;
      const queue = [layout.spawn];
      const visited = new Set([key(layout.spawn)]);
      const actions = new Set<string>();
      let canExit = false;
      for (let cursor = 0; cursor < queue.length; cursor++) {
        const current = queue[cursor]!;
        const action = getNexusInteriorAction(current, layout);
        if (action.kind === 'interact') actions.add(action.id);
        if (action.kind === 'exit') canExit = true;
        for (const direction of directions) {
          const next = moveNexusInteriorPosition(current, direction, layout);
          if (visited.has(key(next))) continue;
          visited.add(key(next)); queue.push(next);
        }
      }
      expect(canExit, blueprint.id + ' exit').toBe(true);
      for (const item of layout.interactions) {
        expect(actions.has(item.id), blueprint.id + ' action ' + item.id).toBe(true);
      }
    }
  });

  it('gives every player-built home a stable template, entrance, reviewed art and enterable room', () => {
    for (const plot of ESTATE_PLOTS) {
      for (const style of HOUSE_STYLES) {
        const buildingId = 'estate-house-' + style + '-' + plot.id;
        const identity = getNexusEstateHouseIdentity(buildingId);
        expect(identity, buildingId + ' identity').toMatchObject({ style, plotId: plot.id });
        const template = getNexusBuildingBlueprint(identity!.templateId)!;
        expect(getNexusBuildingFootprint(buildingId), buildingId + ' footprint').toEqual(template.footprint);
        expect(getNexusCityInteriorTextureKey(buildingId), buildingId + ' room art')
          .toBe(getNexusCityInteriorTextureKey(identity!.templateId));
        expect(getNexusCityBuildingTextureKey(buildingId), buildingId + ' exterior art')
          .toBe(getNexusCityBuildingTextureKey(identity!.templateId));
        expect(getNexusCityBuildingPixelCanvasSize(buildingId), buildingId + ' exterior canvas')
          .toEqual(getNexusCityBuildingPixelCanvasSize(identity!.templateId));
        expect(getNexusCityBuildingArtMode(buildingId), buildingId + ' exterior art mode')
          .toBe(getNexusCityBuildingArtMode(identity!.templateId));
        const layout = getNexusInteriorLayout(buildingId);
        expect(layout, buildingId + ' interior').toMatchObject({
          buildingId,
          title: identity!.title,
          kind: getNexusInteriorLayout(identity!.templateId)?.kind
        });
        expect(layout!.interactions.length, buildingId + ' interactions').toBeGreaterThan(0);
        expect(getNexusInteriorLayout('estate-house-unknown-' + plot.id)).toBeUndefined();

        const world = createMultiverseLobbyWorld();
        world.decorations = world.decorations.filter(item => item.id !== plot.id);
        const { x: originX, y: originY } = {
          x: plot.x - Math.floor(template.footprint[0] / 2),
          y: plot.y - Math.floor(template.footprint[1] / 2)
        };
        const clearGrid = createAvatarWalkabilityGrid(world);
        for (let y = originY; y < originY + template.footprint[1]; y++) {
          for (let x = originX; x < originX + template.footprint[0]; x++) {
            expect(isAvatarCellWalkableInGrid(clearGrid, { x, y }), buildingId + ' does not overlap another fixture').toBe(true);
          }
        }
        world.decorations.push({
          id: buildingId, type: 'house', x: plot.x, y: plot.y,
          rotation: 0, scale: 1, locked: true
        });
        const grid = createAvatarWalkabilityGrid(world);
        for (let y = originY; y < originY + template.footprint[1]; y++) {
          for (let x = originX; x < originX + template.footprint[0]; x++) {
            expect(isAvatarCellWalkableInGrid(grid, { x, y }), buildingId + ' collision matches its reviewed footprint').toBe(false);
          }
        }
        const door = getNexusBuildingDoorstepCandidates(
          { id: buildingId, x: plot.x, y: plot.y }, template.footprint
        )[0]!;
        expect(isAvatarCellWalkableInGrid(grid, door), buildingId + ' has a walkable front door').toBe(true);
        expect(getNexusBuildingDoorDistance(
          door, { id: buildingId, x: plot.x, y: plot.y }
        ), buildingId + ' door distance').toBe(0);
        const queue: Array<{ x: number; y: number }> = [NEXUS_CITY_SPAWN];
        const visited = new Set([key(NEXUS_CITY_SPAWN)]);
        for (let cursor = 0; cursor < queue.length; cursor++) {
          const current = queue[cursor]!;
          for (const [dx, dy] of [[0,-1],[1,0],[0,1],[-1,0]] as const) {
            const nextPoint = { x: current.x + dx, y: current.y + dy };
            if (visited.has(key(nextPoint)) || !isAvatarCellWalkableInGrid(grid, nextPoint)) continue;
            visited.add(key(nextPoint));
            queue.push(nextPoint);
          }
        }
        expect(visited.has(key(door)), buildingId + ' doorway connects to city spawn').toBe(true);
      }
    }
  });

});
