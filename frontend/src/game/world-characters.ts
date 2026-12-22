import type Phaser from 'phaser';

export const WORLD_CHARACTERS = [
  { id: 'npc_mira', name: 'Mira', role: 'The little guide', greeting: 'Hi, traveler! Every tiny corner of this world can become a lovely adventure. Shall we explore together?', palette: { skin: 0xf1c6a5, hair: 0x76508e, outfit: 0x8b79c8, trim: 0xf3d18a, accent: 0xf4d66e } },
  { id: 'npc_pip', name: 'Pip', role: 'The curious tinkerer', greeting: 'Pip here! I collect shiny buttons, lost screws and very important pebbles. Have you found anything interesting?', palette: { skin: 0xe9bd91, hair: 0x5b493c, outfit: 0x64b99c, trim: 0xdaf1c9, accent: 0xe5f4a0 } },
  { id: 'npc_mochi', name: 'Mochi', role: 'The sweet baker', greeting: 'Welcome! I was just making berry buns. They are a little lopsided, but extra fluffy. Want one?', palette: { skin: 0xf5d1b8, hair: 0x9a5b48, outfit: 0xe98f9e, trim: 0xffe0b7, accent: 0x9d6bba } },
  { id: 'npc_lumi', name: 'Lumi', role: 'The stargazer', greeting: 'Look up when the sky turns dark. I think every star is a tiny window into another world.', palette: { skin: 0xe9c9bd, hair: 0x557ba9, outfit: 0x6ba9d2, trim: 0xd9edff, accent: 0xf8e58b } },
  { id: 'npc_fern', name: 'Fern', role: 'The garden keeper', greeting: 'Shhh... the seedlings are waking up. Give them a little water and a kind word. It helps more than you think.', palette: { skin: 0xe5bd94, hair: 0x496b45, outfit: 0x79a96d, trim: 0xd8e8aa, accent: 0xf0d47a } },
  { id: 'npc_bram', name: 'Bram', role: 'The gentle helper', greeting: 'Hey, little buddy. If you need a hand moving rocks or building a bridge, just ask. I am stronger than I look!', palette: { skin: 0xc98e69, hair: 0x51433c, outfit: 0xc47c53, trim: 0xf0c58e, accent: 0x6e9b8a } },
  { id: 'npc_nori', name: 'Nori', role: 'The river courier', greeting: 'I know every little stream around here. Follow the blue stones if you ever need to find your way home!', palette: { skin: 0xf0c9aa, hair: 0x345b78, outfit: 0x4e9fbd, trim: 0xd6f2f7, accent: 0x9be4ed } },
  { id: 'npc_tofu', name: 'Tofu', role: 'The cloud dreamer', greeting: 'I am collecting cloud shapes today. That one looks like a sleepy whale... or maybe a potato?', palette: { skin: 0xf5dfc9, hair: 0xb6a7a0, outfit: 0xe9e3d9, trim: 0xffffff, accent: 0xb8d5e8 } },
  { id: 'npc_kiko', name: 'Kiko', role: 'The forest scout', greeting: 'Fox ears up! I spotted a secret path behind the old tree. It might lead somewhere lovely.', palette: { skin: 0xf0c49e, hair: 0x9a512e, outfit: 0xe68a4d, trim: 0xffd18d, accent: 0x4d382e } },
  { id: 'npc_puddle', name: 'Puddle', role: 'The pond pal', greeting: 'Ribbit! The pond is extra sparkly today. I saved you the best lily pad. It only wobbles a little!', palette: { skin: 0x9bc99a, hair: 0x397c59, outfit: 0x68ad78, trim: 0xc9edaa, accent: 0xf1d96d } },
  { id: 'npc_wisp', name: 'Wisp', role: 'The tiny night light', greeting: 'Boo—oh, sorry! I am still practicing being spooky. Would you like a little glow to light your path?', palette: { skin: 0xd9e3ee, hair: 0x8298c5, outfit: 0x8b9ed0, trim: 0xe8f4ff, accent: 0xf4f3b0 } },
  { id: 'npc_sunny', name: 'Sunny', role: 'The cheerful gardener', greeting: 'Good morning, sunshine! Even the tiniest seed can grow into something wonderful. Keep trying!', palette: { skin: 0xf4c99e, hair: 0xd18b35, outfit: 0xf0bd55, trim: 0xffe7a6, accent: 0xfff5d1 } }
] as const;

export type WorldCharacterId = (typeof WORLD_CHARACTERS)[number]['id'];

export function isWorldCharacterId(value: string): value is WorldCharacterId {
  return WORLD_CHARACTERS.some((character) => character.id === value);
}

export function getWorldCharacter(id: string) {
  return WORLD_CHARACTERS.find((character) => character.id === id) ?? WORLD_CHARACTERS[0];
}

/** Draw a readable 32px-tile pixel character using hard-edged color blocks. */
export function drawPixelCharacter(
  graphics: Phaser.GameObjects.Graphics,
  centerX: number,
  centerY: number,
  characterId: string
): void {
  const character = getWorldCharacter(characterId);
  const p = character.palette;
  const left = Math.round(centerX - 8);
  const top = Math.round(centerY - 17);

  graphics.fillStyle(0x263a2d, 0.28);
  graphics.fillRect(centerX - 10, centerY + 10, 20, 4);
  graphics.fillStyle(p.outfit, 1);
  graphics.fillRect(left + 2, top + 20, 12, 9);
  graphics.fillRect(left, top + 23, 3, 5);
  graphics.fillRect(left + 13, top + 23, 3, 5);
  graphics.fillStyle(p.trim, 1);
  graphics.fillRect(left + 6, top + 20, 4, 3);
  graphics.fillStyle(0x493b42, 1);
  graphics.fillRect(left + 3, top + 28, 4, 3);
  graphics.fillRect(left + 10, top + 28, 4, 3);

  graphics.fillStyle(p.skin, 1);
  graphics.fillRect(left + 2, top + 8, 12, 11);
  graphics.fillRect(left + 1, top + 11, 14, 5);
  graphics.fillStyle(p.hair, 1);
  graphics.fillRect(left + 1, top + 5, 14, 6);
  graphics.fillRect(left, top + 8, 3, 7);
  graphics.fillRect(left + 13, top + 8, 3, 7);
  graphics.fillStyle(0x3b3440, 1);
  graphics.fillRect(left + 5, top + 13, 2, 2);
  graphics.fillRect(left + 10, top + 13, 2, 2);
  graphics.fillStyle(0xf19a9b, 1);
  graphics.fillRect(left + 3, top + 15, 2, 1);
  graphics.fillRect(left + 12, top + 15, 2, 1);

  graphics.fillStyle(p.accent, 1);
  switch (characterId) {
    case 'npc_mira':
      graphics.fillRect(left + 1, top + 3, 14, 4);
      graphics.fillRect(left + 10, top + 1, 5, 3);
      graphics.fillRect(left + 12, top + 18, 3, 4);
      break;
    case 'npc_pip':
      graphics.fillRect(left, top + 2, 4, 5);
      graphics.fillRect(left + 12, top + 2, 4, 5);
      graphics.fillRect(left + 5, top + 1, 6, 3);
      graphics.fillRect(left + 12, top + 21, 4, 3);
      break;
    case 'npc_mochi':
      graphics.fillRect(left + 4, top + 1, 8, 4);
      graphics.fillRect(left + 6, top - 1, 4, 3);
      graphics.fillRect(left + 1, top + 18, 14, 3);
      break;
    case 'npc_lumi':
      graphics.fillRect(left + 5, top, 6, 3);
      graphics.fillRect(left + 7, top - 2, 2, 2);
      graphics.fillRect(left + 1, top + 5, 3, 5);
      graphics.fillRect(left + 12, top + 5, 3, 5);
      break;
    case 'npc_fern':
      graphics.fillRect(left + 1, top + 3, 4, 4);
      graphics.fillRect(left + 5, top + 1, 5, 4);
      graphics.fillRect(left + 10, top + 3, 5, 4);
      graphics.fillRect(left + 11, top - 1, 3, 4);
      break;
    case 'npc_bram':
      graphics.fillRect(left + 1, top + 4, 14, 4);
      graphics.fillRect(left + 2, top + 2, 12, 3);
      graphics.fillRect(left + 11, top + 18, 4, 4);
      break;
    case 'npc_nori':
      graphics.fillRect(left + 1, top + 2, 4, 6);
      graphics.fillRect(left + 11, top + 2, 4, 6);
      graphics.fillRect(left + 5, top + 1, 6, 3);
      graphics.fillRect(left + 12, top + 20, 4, 4);
      break;
    case 'npc_tofu':
      graphics.fillRect(left + 1, top + 4, 14, 4);
      graphics.fillRect(left + 4, top + 1, 8, 4);
      graphics.fillRect(left + 6, top - 1, 4, 3);
      graphics.fillRect(left + 2, top + 18, 12, 2);
      break;
    case 'npc_kiko':
      graphics.fillRect(left + 1, top + 1, 5, 8);
      graphics.fillRect(left + 10, top + 1, 5, 8);
      graphics.fillRect(left + 2, top + 2, 2, 3);
      graphics.fillRect(left + 12, top + 2, 2, 3);
      graphics.fillRect(left + 11, top + 20, 4, 4);
      break;
    case 'npc_puddle':
      graphics.fillRect(left + 1, top + 3, 5, 5);
      graphics.fillRect(left + 10, top + 3, 5, 5);
      graphics.fillRect(left + 4, top + 1, 8, 3);
      graphics.fillRect(left + 1, top + 18, 14, 3);
      break;
    case 'npc_wisp':
      graphics.fillRect(left + 4, top + 1, 8, 4);
      graphics.fillRect(left + 1, top + 5, 3, 8);
      graphics.fillRect(left + 12, top + 5, 3, 8);
      graphics.fillRect(left + 5, top + 20, 2, 4);
      graphics.fillRect(left + 9, top + 20, 2, 4);
      break;
    case 'npc_sunny':
      graphics.fillRect(left + 5, top - 1, 6, 4);
      graphics.fillRect(left + 1, top + 2, 3, 3);
      graphics.fillRect(left + 12, top + 2, 3, 3);
      graphics.fillRect(left + 2, top + 18, 12, 3);
      break;
  }
}
