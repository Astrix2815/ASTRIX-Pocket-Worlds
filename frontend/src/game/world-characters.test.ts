import { describe, expect, it } from 'vitest';
import { getWorldCharacterDialogue, WORLD_CHARACTERS, WORLD_CHARACTER_PIXEL_SIZE } from './world-characters';
import { quantizePixelColor } from './pixel-art-palette';
import { ASTRIX_PLAYER_PIXEL_CHARACTER, drawAstrixPlayerPixelCharacter } from './player-character-art';
import { getFineVoxelCharacterStyleIndices } from './fine-voxel-character';

describe('world character conversations', () => {
  it('locks procedural avatars to the shared 16×32 native sprite grid', () => {
    expect(WORLD_CHARACTER_PIXEL_SIZE).toEqual({
      width: 16, height: 32, headHeight: 14, pivotX: 8, pivotY: 31,
      grid: 1, displayScale: 2, displayWidth: 16, displayHeight: 32
    });
  });

  it('gives every friend a personal greeting and more than one follow-up', () => {
    expect(WORLD_CHARACTERS).toHaveLength(80);
    for (const friend of WORLD_CHARACTERS) {
      const lines = getWorldCharacterDialogue(friend.id);
      expect(lines.length).toBeGreaterThanOrEqual(3);
      expect(new Set(lines).size).toBe(lines.length);
    }
  });

  it('gives the travelling librarian an extended conversation beyond the story menu', () => {
    const lines = getWorldCharacterDialogue('npc_fable');
    expect(lines.length).toBeGreaterThanOrEqual(10);
    expect(lines.join(' ')).toContain('There are no unimportant characters');
    expect(lines.join(' ')).toContain('favorite character');
  });

  it('gives specialist storytellers extra personal conversation topics', () => {
    for (const id of ['npc_lumi', 'npc_wisp', 'npc_maple', 'npc_ember', 'npc_locket', 'npc_tofu', 'npc_bubbles']) {
      expect(getWorldCharacterDialogue(id).length).toBeGreaterThanOrEqual(7);
    }
  });
  it('gives the resident cast a broad set of actual silhouette variants beyond palette swaps', async () => {
    const { drawPixelCharacter } = await import('./world-characters');
    const silhouettes = new Set<string>();
    for (const friend of WORLD_CHARACTERS) {
      const rectangles: Array<[number, number, number, number]> = [];
      const graphics = {
        fillStyle: () => undefined,
        fillRect: (x: number, y: number, width: number, height: number) => rectangles.push([x, y, width, height])
      } as unknown as import('phaser').GameObjects.Graphics;
      drawPixelCharacter(graphics, 80, 80, friend.id);
      silhouettes.add(JSON.stringify(rectangles));
    }
    expect(silhouettes.size).toBe(80);
  });

  it('renders distinct front, back and side facings for the same character', async () => {
    const { drawPixelCharacter } = await import('./world-characters');
    const render = (facing: import('./actor-motion').ActorFacingDirection) => {
      const rectangles: Array<[number, number, number, number]> = [];
      const graphics = {
        fillStyle: () => undefined,
        fillRect: (x: number, y: number, width: number, height: number) => rectangles.push([x, y, width, height])
      } as unknown as import('phaser').GameObjects.Graphics;
      drawPixelCharacter(graphics, 80, 80, 'npc_mira', 0, facing);
      return rectangles;
    };
    const down = render('down');
    const up = render('up');
    const left = render('left');
    const right = render('right');
    const upLeft = render('up-left');
    const upRight = render('up-right');
    expect(down).not.toEqual(up);
    expect(left).not.toEqual(right);
    expect(left).not.toEqual(down);
    expect(right).not.toEqual(down);
    expect(upLeft).not.toEqual(upRight);
    for (const facing of ['down', 'down-left', 'left', 'up-left', 'up', 'up-right', 'right', 'down-right'] as const) {
      for (const rectangle of render(facing)) {
        expect(rectangle.every(Number.isInteger)).toBe(true);
      }
    }
  });

  it('alternates both foot clusters across walk animation frames', async () => {
    const { drawPixelCharacter } = await import('./world-characters');
    const render = (frame: number) => {
      const rectangles: Array<[number, number, number, number]> = [];
      const graphics = {
        fillStyle: () => undefined,
        fillRect: (x: number, y: number, width: number, height: number) => rectangles.push([x, y, width, height])
      } as unknown as import('phaser').GameObjects.Graphics;
      drawPixelCharacter(graphics, 80, 80, 'npc_mira', frame);
      return rectangles;
    };
    expect(render(1)).not.toEqual(render(2));
    expect(render(0)).not.toEqual(render(1));
    expect(new Set([1, 2, 3, 4].map((frame) => JSON.stringify(render(frame)))).size).toBe(4);
  });

});

describe('world character palette diversity', () => {
  it('keeps every resident identity and pixel palette distinct', () => {
    expect(WORLD_CHARACTERS).toHaveLength(80);
    expect(new Set(WORLD_CHARACTERS.map((character) => character.id)).size).toBe(80);
    expect(new Set(
      WORLD_CHARACTERS.map((character) =>
        Object.values(character.palette).map((color) => color.toString(16)).join('-')
      )
    ).size).toBe(80);
  });

  it('keeps every palette color inside the 24-bit RGB range', () => {
    for (const character of WORLD_CHARACTERS) {
      for (const color of Object.values(character.palette)) {
        expect(Number.isInteger(color)).toBe(true);
        expect(color).toBeGreaterThanOrEqual(0);
        expect(color).toBeLessThanOrEqual(0xffffff);
      }
    }
  });
});


describe('anime chibi pixel sprite renderer', () => {
  it('assigns the 80-resident cast to 60% standard, 20% petite and 20% tall base rigs', async () => {
    const { getWorldCharacter, WORLD_CHARACTERS } = await import('./world-characters');
    const counts = WORLD_CHARACTERS.reduce((result, character) => {
      const bodyBase = getWorldCharacter(character.id).bodyBase;
      result[bodyBase] = (result[bodyBase] ?? 0) + 1;
      return result;
    }, {} as Record<string, number>);
    expect(WORLD_CHARACTERS).toHaveLength(80);
    expect(counts).toEqual({ standard: 48, petite: 16, tall: 16 });
  });

  it('renders all eight procedural actions and the cold-weather accessory overlay on the shared rig', async () => {
    const { drawPixelCharacter } = await import('./world-characters');
    const render = (action: import('./fine-voxel-character').CharacterActionState, winter = false) => {
      const rectangles: Array<[number, number, number, number]> = [];
      const colors: number[] = [];
      const graphics = {
        fillStyle: (color: number) => colors.push(color),
        fillRect: (x: number, y: number, width: number, height: number) => rectangles.push([x,y,width,height])
      } as unknown as import('phaser').GameObjects.Graphics;
      drawPixelCharacter(graphics, 32, 48, 'npc_mira', action === 'walk' ? 1 : 0, 'down', {
        action, frame: 1, blink: action === 'blink', winter
      });
      return { rectangles, colors };
    };
    const actions = ['idle','blink','walk','wave','sit','work_craft','chat_npc','emote'] as const;
    const results = actions.map((action) => render(action));
    for (const result of results) expect(result.rectangles.length).toBeGreaterThanOrEqual(150);
    expect(JSON.stringify(results[0]?.rectangles)).not.toBe(JSON.stringify(results[3]?.rectangles));
    expect(JSON.stringify(results[0]?.rectangles)).not.toBe(JSON.stringify(results[4]?.rectangles));
    expect(JSON.stringify(results[0]?.rectangles)).not.toBe(JSON.stringify(results[5]?.rectangles));
    const winter = render('idle', true);
    expect(winter.colors).toContain(quantizePixelColor(0xdce5ec));
  });

  it('uses all sixteen authored outfit, hair and accessory variants across the 80-resident roster', async () => {
    const { FINE_VOXEL_STYLE_VARIANT_COUNT, getFineVoxelCharacterStyleIndices } = await import('./fine-voxel-character');
    const styles = WORLD_CHARACTERS.map((character) => getFineVoxelCharacterStyleIndices(character.id));
    expect(FINE_VOXEL_STYLE_VARIANT_COUNT).toBe(16);
    expect(new Set(styles.map((style) => style.outfit)).size).toBe(16);
    expect(new Set(styles.map((style) => style.hair)).size).toBe(16);
    expect(new Set(styles.map((style) => style.accessory)).size).toBe(16);
    expect(new Set(styles.map((style) => style.head)).size).toBe(8);
    expect(new Set(styles.map((style) => style.eye)).size).toBe(4);
  });

  it('gives Petite, Standard and Tall residents different stature while keeping the same foot anchor', async () => {
    const { getWorldCharacter } = await import('./world-characters');
    const { drawFineVoxelCharacter } = await import('./fine-voxel-character');
    const template = getWorldCharacter('npc_mira');
    const renderBounds = (bodyBase: 'petite' | 'standard' | 'tall') => {
      const rectangles: Array<[number, number, number, number]> = [];
      const graphics = {
        fillStyle: () => undefined,
        fillRect: (x: number, y: number, width: number, height: number) => rectangles.push([x, y, width, height])
      } as unknown as import('phaser').GameObjects.Graphics;
      drawFineVoxelCharacter(graphics, 64, 96, { ...template, bodyBase }, 0, 'down', { action: 'idle' });
      const minY = Math.min(...rectangles.map((rect) => rect[1]));
      const maxY = Math.max(...rectangles.map((rect) => rect[1] + rect[3]));
      return { height: maxY - minY, foot: maxY };
    };
    const petite = renderBounds('petite');
    const standard = renderBounds('standard');
    const tall = renderBounds('tall');
    expect(petite.height).toBeLessThan(standard.height);
    expect(tall.height).toBeGreaterThan(standard.height);
    expect(Math.abs(petite.foot - standard.foot)).toBeLessThanOrEqual(1);
    expect(Math.abs(tall.foot - standard.foot)).toBeLessThanOrEqual(1);
  });

  it('renders every resident with integer-aligned square pixel clusters only', async () => {
    const { drawPixelCharacter, WORLD_CHARACTER_PIXEL_SIZE } = await import('./world-characters');
    expect(WORLD_CHARACTER_PIXEL_SIZE).toMatchObject({ width: 16, height: 32, headHeight: 14, pivotX: 8, pivotY: 31, displayScale: 2, displayWidth: 16, displayHeight: 32, grid: 1 });
    for (const friend of WORLD_CHARACTERS) {
      const rectangles: Array<[number, number, number, number]> = [];
      const colors: number[] = [];
      const graphics = {
        fillStyle: (color: number) => colors.push(color),
        fillRect: (x: number, y: number, width: number, height: number) => {
          rectangles.push([x, y, width, height]);
        }
      } as unknown as import('phaser').GameObjects.Graphics;
      drawPixelCharacter(graphics, 32, 32, friend.id);
      expect(rectangles.length).toBeGreaterThan(150);
      expect(rectangles.some(([, , width, height]) => width === 1 || height === 1)).toBe(true);
      expect(colors.some((color) => color === quantizePixelColor(0x2a2233) || color === quantizePixelColor(0x3a2921))).toBe(true);
      const minX = Math.min(...rectangles.map(([x]) => x));
      const maxX = Math.max(...rectangles.map(([x, , width]) => x + width));
      const minY = Math.min(...rectangles.map(([, y]) => y));
      const maxY = Math.max(...rectangles.map(([, y, , height]) => y + height));
      expect(maxX - minX).toBeLessThanOrEqual(16);
      expect(maxY - minY).toBeLessThanOrEqual(32);
      expect(maxX - minX).toBeGreaterThanOrEqual(8);
      // Petite is intentionally shorter; keep a visible body while the dedicated
      // archetype test verifies its height stays below Standard and Tall.
      expect(maxY - minY).toBeGreaterThanOrEqual(24);
      for (const [x, y, width, height] of rectangles) {
        expect(Number.isInteger(x)).toBe(true);
        expect(Number.isInteger(y)).toBe(true);
        expect(Number.isInteger(width)).toBe(true);
        expect(Number.isInteger(height)).toBe(true);
        expect(width).toBeGreaterThan(0);
        expect(height).toBeGreaterThan(0);
      }
    }
  });
});

describe('original ASTRIX astral player pixel character', () => {
  it('uses a silver-haired cyber palette and a deliberate visor-ready silhouette', () => {
    expect(ASTRIX_PLAYER_PIXEL_CHARACTER.palette).toMatchObject({
      hair: 0xc9cedb, outfit: 0x25283f, trim: 0x9b7bff, accent: 0x55c8e8
    });
    expect(getFineVoxelCharacterStyleIndices(ASTRIX_PLAYER_PIXEL_CHARACTER.id)).toMatchObject({
      hair: 12, outfit: 4, accessory: 2
    });
  });

  it('draws a front-facing cyan-violet visor using snapped pixel rectangles', () => {
    const rectangles: Array<[number, number, number, number]> = [];
    const colors: number[] = [];
    const graphics = {
      fillStyle: (color: number) => colors.push(color),
      fillRect: (x: number, y: number, width: number, height: number) => rectangles.push([x, y, width, height])
    } as unknown as import('phaser').GameObjects.Graphics;

    drawAstrixPlayerPixelCharacter(graphics, 64, 96, 0, 'down', { action: 'idle' });
    expect(colors).toContain(quantizePixelColor(0x55c8e8));
    expect(colors).toContain(quantizePixelColor(0x9b7bff));
    expect(rectangles.length).toBeGreaterThan(150);
    expect(rectangles.every((rect) => rect.every(Number.isInteger))).toBe(true);
  });

  it('keeps eight directional poses on the shared native character footprint', () => {
    for (const facing of ['down', 'down-left', 'left', 'up-left', 'up', 'up-right', 'right', 'down-right'] as const) {
      const rectangles: Array<[number, number, number, number]> = [];
      const graphics = {
        fillStyle: () => undefined,
        fillRect: (x: number, y: number, width: number, height: number) => rectangles.push([x, y, width, height])
      } as unknown as import('phaser').GameObjects.Graphics;
      drawAstrixPlayerPixelCharacter(graphics, 64, 96, 1, facing, { action: 'walk', frame: 1 });
      const minX = Math.min(...rectangles.map(([x]) => x));
      const maxX = Math.max(...rectangles.map(([x, , width]) => x + width));
      const minY = Math.min(...rectangles.map(([, y]) => y));
      const maxY = Math.max(...rectangles.map(([, y, , height]) => y + height));
      expect(maxX - minX).toBeLessThanOrEqual(16);
      expect(maxY - minY).toBeLessThanOrEqual(32);
      expect(rectangles.every((rect) => rect.every(Number.isInteger))).toBe(true);
    }
  });
});
