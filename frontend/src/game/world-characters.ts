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
  { id: 'npc_sunny', name: 'Sunny', role: 'The cheerful gardener', greeting: 'Good morning, sunshine! Even the tiniest seed can grow into something wonderful. Keep trying!', palette: { skin: 0xf4c99e, hair: 0xd18b35, outfit: 0xf0bd55, trim: 0xffe7a6, accent: 0xfff5d1 } },
  { id: 'npc_biscuit', name: 'Biscuit', role: 'The sleepy café pup', greeting: 'I saved you a seat by the window. The clouds look like marshmallows today.', palette: { skin: 0xf1c6a5, hair: 0x76508e, outfit: 0x8b79c8, trim: 0xf3d18a, accent: 0xf4d66e } },
  { id: 'npc_pebble', name: 'Pebble', role: 'The pocket-sized geologist', greeting: 'This rock is shaped like a tiny heart. I think the world leaves little gifts everywhere.', palette: { skin: 0xe9bd91, hair: 0x5b493c, outfit: 0x64b99c, trim: 0xdaf1c9, accent: 0xe5f4a0 } },
  { id: 'npc_berry', name: 'Berry', role: 'The berry picker', greeting: 'These berries are sweet, but the best part is sharing them with friends.', palette: { skin: 0xf5d1b8, hair: 0x9a5b48, outfit: 0xe98f9e, trim: 0xffe0b7, accent: 0x9d6bba } },
  { id: 'npc_clover', name: 'Clover', role: 'The lucky wanderer', greeting: 'I found a four-leaf clover! Maybe today is the day you discover something new.', palette: { skin: 0xe9c9bd, hair: 0x557ba9, outfit: 0x6ba9d2, trim: 0xd9edff, accent: 0xf8e58b } },
  { id: 'npc_miso', name: 'Miso', role: 'The noodle chef', greeting: 'A warm bowl and a kind smile can fix almost any rainy day.', palette: { skin: 0xe5bd94, hair: 0x496b45, outfit: 0x79a96d, trim: 0xd8e8aa, accent: 0xf0d47a } },
  { id: 'npc_button', name: 'Button', role: 'The tiny tailor', greeting: 'Every adventure needs a pocket. Where else would you keep your lucky pebble?', palette: { skin: 0xc98e69, hair: 0x51433c, outfit: 0xc47c53, trim: 0xf0c58e, accent: 0x6e9b8a } },
  { id: 'npc_sprout', name: 'Sprout', role: 'The seedling sprite', greeting: 'I am still growing, but one day I will be taller than that little fence!', palette: { skin: 0xf0c9aa, hair: 0x345b78, outfit: 0x4e9fbd, trim: 0xd6f2f7, accent: 0x9be4ed } },
  { id: 'npc_bubbles', name: 'Bubbles', role: 'The bath-time inventor', greeting: 'If you mix soap and sunshine, you get the shiniest bubbles. Probably.', palette: { skin: 0xf5dfc9, hair: 0xb6a7a0, outfit: 0xe9e3d9, trim: 0xffffff, accent: 0xb8d5e8 } },
  { id: 'npc_comet', name: 'Comet', role: 'The sky messenger', greeting: 'I travel on wishes. Make one quietly and I might carry it across the stars.', palette: { skin: 0xf0c49e, hair: 0x9a512e, outfit: 0xe68a4d, trim: 0xffd18d, accent: 0x4d382e } },
  { id: 'npc_maple', name: 'Maple', role: 'The autumn storyteller', greeting: 'Every falling leaf is a tiny letter from the trees.', palette: { skin: 0x9bc99a, hair: 0x397c59, outfit: 0x68ad78, trim: 0xc9edaa, accent: 0xf1d96d } },
  { id: 'npc_cocoa', name: 'Cocoa', role: 'The hot chocolate maker', greeting: 'Extra marshmallows? I thought you would never ask.', palette: { skin: 0xd9e3ee, hair: 0x8298c5, outfit: 0x8b9ed0, trim: 0xe8f4ff, accent: 0xf4f3b0 } },
  { id: 'npc_daisy', name: 'Daisy', role: 'The flower musician', greeting: 'Listen closely. The flowers make a different song when the breeze changes.', palette: { skin: 0xf4c99e, hair: 0xd18b35, outfit: 0xf0bd55, trim: 0xffe7a6, accent: 0xfff5d1 } },
  { id: 'npc_socks', name: 'Socks', role: 'The wandering cat', greeting: 'I have seen three worlds today and lost exactly one sock. A successful trip!', palette: { skin: 0xf1c6a5, hair: 0x7d5b97, outfit: 0x9284d1, trim: 0xf3d18a, accent: 0xf4d66e } },
  { id: 'npc_marsh', name: 'Marsh', role: 'The marshmallow maker', greeting: 'I make marshmallows soft enough to nap on. Please do not actually nap on them.', palette: { skin: 0xe9bd91, hair: 0x625445, outfit: 0x6bc4a5, trim: 0xdaf1c9, accent: 0xe5f4a0 } },
  { id: 'npc_tinsel', name: 'Tinsel', role: 'The festival decorator', greeting: 'A little sparkle makes an ordinary afternoon feel like a festival.', palette: { skin: 0xf5d1b8, hair: 0xa16651, outfit: 0xf09aa7, trim: 0xffe0b7, accent: 0x9d6bba } },
  { id: 'npc_ginger', name: 'Ginger', role: 'The gingerbread builder', greeting: 'My houses smell delicious, but please do not eat the front door.', palette: { skin: 0xe9c9bd, hair: 0x5c86b2, outfit: 0x72b4db, trim: 0xd9edff, accent: 0xf8e58b } },
  { id: 'npc_peko', name: 'Peko', role: 'The tiny bird watcher', greeting: 'The little birds know shortcuts that maps have not discovered yet.', palette: { skin: 0xe5bd94, hair: 0x50764e, outfit: 0x80b476, trim: 0xd8e8aa, accent: 0xf0d47a } },
  { id: 'npc_soda', name: 'Soda', role: 'The fizzy drink mixer', greeting: 'Pop, fizz, sparkle! That is my recipe for a happy day.', palette: { skin: 0xc98e69, hair: 0x584e45, outfit: 0xcb875c, trim: 0xf0c58e, accent: 0x6e9b8a } },
  { id: 'npc_lilac', name: 'Lilac', role: 'The dream gardener', greeting: 'Plant a kind thought and see what blooms tomorrow.', palette: { skin: 0xf0c9aa, hair: 0x3b6681, outfit: 0x55aac6, trim: 0xd6f2f7, accent: 0x9be4ed } },
  { id: 'npc_oreo', name: 'Oreo', role: 'The midnight baker', greeting: 'The secret ingredient is always a little patience. And maybe chocolate.', palette: { skin: 0xf5dfc9, hair: 0xbdb2a9, outfit: 0xf0eee2, trim: 0xffffff, accent: 0xb8d5e8 } },
  { id: 'npc_moonie', name: 'Moonie', role: 'The moon rabbit', greeting: 'I hop from crater to crater collecting quiet moments.', palette: { skin: 0xf0c49e, hair: 0xa15c37, outfit: 0xed9556, trim: 0xffd18d, accent: 0x4d382e } },
  { id: 'npc_rusty', name: 'Rusty', role: 'The clockwork mechanic', greeting: 'A loose gear is not broken forever. Sometimes it just needs a friend.', palette: { skin: 0x9bc99a, hair: 0x408762, outfit: 0x6fb881, trim: 0xc9edaa, accent: 0xf1d96d } },
  { id: 'npc_poppy', name: 'Poppy', role: 'The cheerful mail carrier', greeting: 'A letter can make someone feel close, even from a world away.', palette: { skin: 0xd9e3ee, hair: 0x89a3ce, outfit: 0x92a9d9, trim: 0xe8f4ff, accent: 0xf4f3b0 } },
  { id: 'npc_sprinkles', name: 'Sprinkles', role: 'The party planner', greeting: 'I brought confetti! We can celebrate the tiniest victories too.', palette: { skin: 0xf4c99e, hair: 0xd8963e, outfit: 0xf7c85e, trim: 0xffe7a6, accent: 0xfff5d1 } },
  { id: 'npc_kiwi', name: 'Kiwi', role: 'The forest fruit fan', greeting: 'Green on the outside, bright on the inside. That is how I like my adventures.', palette: { skin: 0xf1c6a5, hair: 0x8466a0, outfit: 0x998fda, trim: 0xf3d18a, accent: 0xf4d66e } },
  { id: 'npc_snowdrop', name: 'Snowdrop', role: 'The winter explorer', greeting: 'Even the coldest morning feels warm when someone waves hello.', palette: { skin: 0xe9bd91, hair: 0x695f4e, outfit: 0x72cfae, trim: 0xdaf1c9, accent: 0xe5f4a0 } },
  { id: 'npc_taffy', name: 'Taffy', role: 'The candy artist', greeting: 'I can twist sugar into stars. Want to see a tiny one?', palette: { skin: 0xf5d1b8, hair: 0xa8715a, outfit: 0xf7a5b0, trim: 0xffe0b7, accent: 0x9d6bba } },
  { id: 'npc_rocket', name: 'Rocket', role: 'The backyard astronaut', greeting: 'My cardboard rocket is ready. Destination: the nearest cloud!', palette: { skin: 0xe9c9bd, hair: 0x6391bb, outfit: 0x79bfe4, trim: 0xd9edff, accent: 0xf8e58b } },
  { id: 'npc_mint', name: 'Mint', role: 'The tea shop helper', greeting: 'Take a deep breath. This mint tea is a little reminder to slow down.', palette: { skin: 0xe5bd94, hair: 0x578157, outfit: 0x87bf7f, trim: 0xd8e8aa, accent: 0xf0d47a } },
  { id: 'npc_doodle', name: 'Doodle', role: 'The sketchbook artist', greeting: 'I draw places before I visit them. It makes every journey feel familiar.', palette: { skin: 0xc98e69, hair: 0x5f594e, outfit: 0xd29265, trim: 0xf0c58e, accent: 0x6e9b8a } },
  { id: 'npc_pancake', name: 'Pancake', role: 'The breakfast champion', greeting: 'The first pancake is for practice. The second one is definitely yours.', palette: { skin: 0xf0c9aa, hair: 0x42718a, outfit: 0x5cb5cf, trim: 0xd6f2f7, accent: 0x9be4ed } },
  { id: 'npc_ripple', name: 'Ripple', role: 'The pond researcher', greeting: 'One tiny splash can make circles all the way across the pond.', palette: { skin: 0xf5dfc9, hair: 0xc4bdb2, outfit: 0xf7f9eb, trim: 0xffffff, accent: 0xb8d5e8 } },
  { id: 'npc_fable', name: 'Fable', role: 'The travelling librarian', greeting: 'Every book is a door. I keep a few spare keys in my bag.', palette: { skin: 0xf0c49e, hair: 0xa86740, outfit: 0xf4a05f, trim: 0xffd18d, accent: 0x4d382e } },
  { id: 'npc_coral', name: 'Coral', role: 'The reef keeper', greeting: 'The sea is full of colors that look like they were invented by dreams.', palette: { skin: 0x9bc99a, hair: 0x47926b, outfit: 0x76c38a, trim: 0xc9edaa, accent: 0xf1d96d } },
  { id: 'npc_waffle', name: 'Waffle', role: 'The breakfast cart owner', greeting: 'A waffle is just a tiny edible map with syrup rivers.', palette: { skin: 0xd9e3ee, hair: 0x90aed7, outfit: 0x99b4e2, trim: 0xe8f4ff, accent: 0xf4f3b0 } },
  { id: 'npc_finch', name: 'Finch', role: 'The little bird courier', greeting: 'I deliver messages faster than the wind, unless I stop for seeds.', palette: { skin: 0xf4c99e, hair: 0xdfa147, outfit: 0xfed367, trim: 0xffe7a6, accent: 0xfff5d1 } },
  { id: 'npc_ember', name: 'Ember', role: 'The campfire keeper', greeting: 'Stay a while. The stars are brighter when we watch them together.', palette: { skin: 0xf1c6a5, hair: 0x8b71a9, outfit: 0xa09ae3, trim: 0xf3d18a, accent: 0xf4d66e } },
  { id: 'npc_mallow', name: 'Mallow', role: 'The soft cloud collector', greeting: 'This cloud is shaped like a bunny. I am naming it Sir Floof.', palette: { skin: 0xe9bd91, hair: 0x706a57, outfit: 0x79dab7, trim: 0xdaf1c9, accent: 0xe5f4a0 } },
  { id: 'npc_sushi', name: 'Sushi', role: 'The picnic chef', greeting: 'A good picnic needs three things: snacks, shade, and a friend.', palette: { skin: 0xf5d1b8, hair: 0xaf7c63, outfit: 0xfeb0b9, trim: 0xffe0b7, accent: 0x9d6bba } },
  { id: 'npc_tulip', name: 'Tulip', role: 'The springtime poet', greeting: 'A new day is a blank page with sunshine in the margins.', palette: { skin: 0xe9c9bd, hair: 0x6a9cc4, outfit: 0x80caed, trim: 0xd9edff, accent: 0xf8e58b } },
  { id: 'npc_zuzu', name: 'Zuzu', role: 'The playful wind spirit', greeting: 'Catch me if you can! Oh, you did? Okay, your turn to lead!', palette: { skin: 0xe5bd94, hair: 0x5e8c60, outfit: 0x8eca88, trim: 0xd8e8aa, accent: 0xf0d47a } },
  { id: 'npc_bean', name: 'Bean', role: 'The tiny farm keeper', greeting: 'Small seeds, small steps, big dreams. That is farm wisdom.', palette: { skin: 0xc98e69, hair: 0x666457, outfit: 0xd99d6e, trim: 0xf0c58e, accent: 0x6e9b8a } },
  { id: 'npc_captain', name: 'Captain', role: 'The paper boat sailor', greeting: 'My paper boat has crossed the great puddle sea. Twice!', palette: { skin: 0xf0c9aa, hair: 0x497c93, outfit: 0x63c0d8, trim: 0xd6f2f7, accent: 0x9be4ed } },
  { id: 'npc_locket', name: 'Locket', role: 'The memory collector', greeting: 'Keep the little moments. They become the best stories.', palette: { skin: 0xf5dfc9, hair: 0xcbc8bb, outfit: 0xff04f4, trim: 0xffffff, accent: 0xb8d5e8 } },
  { id: 'npc_fizz', name: 'Fizz', role: 'The bubble scientist', greeting: 'My latest bubble lasted seven whole seconds. A new record!', palette: { skin: 0xf0c49e, hair: 0xaf7249, outfit: 0xfbab68, trim: 0xffd18d, accent: 0x4d382e } },
  { id: 'npc_sable', name: 'Sable', role: 'The night garden watcher', greeting: 'The garden is not asleep at night. It is just whispering.', palette: { skin: 0x9bc99a, hair: 0x4e9d74, outfit: 0x7dce93, trim: 0xc9edaa, accent: 0xf1d96d } }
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
    case 'npc_biscuit':
      graphics.fillRect(left + 1, top + 1, 5, 7);
      graphics.fillRect(left + 10, top + 1, 5, 7);
      graphics.fillRect(left + 4, top + 2, 8, 3);
      graphics.fillRect(left + 2, top + 18, 3, 3);
      break;
    case 'npc_pebble':
      graphics.fillRect(left + 4, top - 1, 8, 4);
      graphics.fillRect(left + 1, top + 3, 14, 3);
      graphics.fillRect(left + 11, top + 18, 4, 4);
      graphics.fillRect(left + 6, top + 19, 3, 3);
      break;
    case 'npc_berry':
      graphics.fillRect(left + 2, top + 1, 4, 5);
      graphics.fillRect(left + 10, top + 1, 4, 5);
      graphics.fillRect(left + 5, top + 19, 6, 4);
      graphics.fillRect(left + 10, top + 18, 3, 3);
      break;
    case 'npc_clover':
      graphics.fillRect(left + 1, top + 4, 14, 3);
      graphics.fillRect(left + 6, top - 2, 4, 4);
      graphics.fillRect(left + 12, top + 19, 4, 4);
      graphics.fillRect(left + 2, top + 19, 3, 3);
      break;
    case 'npc_miso':
      graphics.fillRect(left + 1, top + 2, 4, 4);
      graphics.fillRect(left + 11, top + 2, 4, 4);
      graphics.fillRect(left + 2, top + 18, 12, 3);
      graphics.fillRect(left + 6, top + 18, 3, 3);
      break;
    case 'npc_button':
      graphics.fillRect(left + 4, top, 8, 4);
      graphics.fillRect(left, top + 7, 3, 6);
      graphics.fillRect(left + 13, top + 7, 3, 6);
      graphics.fillRect(left + 10, top + 19, 3, 3);
      break;
    case 'npc_sprout':
      graphics.fillRect(left + 1, top + 1, 5, 7);
      graphics.fillRect(left + 10, top + 1, 5, 7);
      graphics.fillRect(left + 4, top + 2, 8, 3);
      graphics.fillRect(left + 2, top + 18, 3, 3);
      break;
    case 'npc_bubbles':
      graphics.fillRect(left + 4, top - 1, 8, 4);
      graphics.fillRect(left + 1, top + 3, 14, 3);
      graphics.fillRect(left + 11, top + 18, 4, 4);
      graphics.fillRect(left + 6, top + 19, 3, 3);
      break;
    case 'npc_comet':
      graphics.fillRect(left + 2, top + 1, 4, 5);
      graphics.fillRect(left + 10, top + 1, 4, 5);
      graphics.fillRect(left + 5, top + 19, 6, 4);
      graphics.fillRect(left + 10, top + 18, 3, 3);
      break;
    case 'npc_maple':
      graphics.fillRect(left + 1, top + 4, 14, 3);
      graphics.fillRect(left + 6, top - 2, 4, 4);
      graphics.fillRect(left + 12, top + 19, 4, 4);
      graphics.fillRect(left + 2, top + 19, 3, 3);
      break;
    case 'npc_cocoa':
      graphics.fillRect(left + 1, top + 2, 4, 4);
      graphics.fillRect(left + 11, top + 2, 4, 4);
      graphics.fillRect(left + 2, top + 18, 12, 3);
      graphics.fillRect(left + 6, top + 18, 3, 3);
      break;
    case 'npc_daisy':
      graphics.fillRect(left + 4, top, 8, 4);
      graphics.fillRect(left, top + 7, 3, 6);
      graphics.fillRect(left + 13, top + 7, 3, 6);
      graphics.fillRect(left + 10, top + 19, 3, 3);
      break;
    case 'npc_socks':
      graphics.fillRect(left + 1, top + 1, 5, 7);
      graphics.fillRect(left + 10, top + 1, 5, 7);
      graphics.fillRect(left + 4, top + 2, 8, 3);
      graphics.fillRect(left + 2, top + 18, 3, 3);
      break;
    case 'npc_marsh':
      graphics.fillRect(left + 4, top - 1, 8, 4);
      graphics.fillRect(left + 1, top + 3, 14, 3);
      graphics.fillRect(left + 11, top + 18, 4, 4);
      graphics.fillRect(left + 6, top + 19, 3, 3);
      break;
    case 'npc_tinsel':
      graphics.fillRect(left + 2, top + 1, 4, 5);
      graphics.fillRect(left + 10, top + 1, 4, 5);
      graphics.fillRect(left + 5, top + 19, 6, 4);
      graphics.fillRect(left + 10, top + 18, 3, 3);
      break;
    case 'npc_ginger':
      graphics.fillRect(left + 1, top + 4, 14, 3);
      graphics.fillRect(left + 6, top - 2, 4, 4);
      graphics.fillRect(left + 12, top + 19, 4, 4);
      graphics.fillRect(left + 2, top + 19, 3, 3);
      break;
    case 'npc_peko':
      graphics.fillRect(left + 1, top + 2, 4, 4);
      graphics.fillRect(left + 11, top + 2, 4, 4);
      graphics.fillRect(left + 2, top + 18, 12, 3);
      graphics.fillRect(left + 6, top + 18, 3, 3);
      break;
    case 'npc_soda':
      graphics.fillRect(left + 4, top, 8, 4);
      graphics.fillRect(left, top + 7, 3, 6);
      graphics.fillRect(left + 13, top + 7, 3, 6);
      graphics.fillRect(left + 10, top + 19, 3, 3);
      break;
    case 'npc_lilac':
      graphics.fillRect(left + 1, top + 1, 5, 7);
      graphics.fillRect(left + 10, top + 1, 5, 7);
      graphics.fillRect(left + 4, top + 2, 8, 3);
      graphics.fillRect(left + 2, top + 18, 3, 3);
      break;
    case 'npc_oreo':
      graphics.fillRect(left + 4, top - 1, 8, 4);
      graphics.fillRect(left + 1, top + 3, 14, 3);
      graphics.fillRect(left + 11, top + 18, 4, 4);
      graphics.fillRect(left + 6, top + 19, 3, 3);
      break;
    case 'npc_moonie':
      graphics.fillRect(left + 2, top + 1, 4, 5);
      graphics.fillRect(left + 10, top + 1, 4, 5);
      graphics.fillRect(left + 5, top + 19, 6, 4);
      graphics.fillRect(left + 10, top + 18, 3, 3);
      break;
    case 'npc_rusty':
      graphics.fillRect(left + 1, top + 4, 14, 3);
      graphics.fillRect(left + 6, top - 2, 4, 4);
      graphics.fillRect(left + 12, top + 19, 4, 4);
      graphics.fillRect(left + 2, top + 19, 3, 3);
      break;
    case 'npc_poppy':
      graphics.fillRect(left + 1, top + 2, 4, 4);
      graphics.fillRect(left + 11, top + 2, 4, 4);
      graphics.fillRect(left + 2, top + 18, 12, 3);
      graphics.fillRect(left + 6, top + 18, 3, 3);
      break;
    case 'npc_sprinkles':
      graphics.fillRect(left + 4, top, 8, 4);
      graphics.fillRect(left, top + 7, 3, 6);
      graphics.fillRect(left + 13, top + 7, 3, 6);
      graphics.fillRect(left + 10, top + 19, 3, 3);
      break;
    case 'npc_kiwi':
      graphics.fillRect(left + 1, top + 1, 5, 7);
      graphics.fillRect(left + 10, top + 1, 5, 7);
      graphics.fillRect(left + 4, top + 2, 8, 3);
      graphics.fillRect(left + 2, top + 18, 3, 3);
      break;
    case 'npc_snowdrop':
      graphics.fillRect(left + 4, top - 1, 8, 4);
      graphics.fillRect(left + 1, top + 3, 14, 3);
      graphics.fillRect(left + 11, top + 18, 4, 4);
      graphics.fillRect(left + 6, top + 19, 3, 3);
      break;
    case 'npc_taffy':
      graphics.fillRect(left + 2, top + 1, 4, 5);
      graphics.fillRect(left + 10, top + 1, 4, 5);
      graphics.fillRect(left + 5, top + 19, 6, 4);
      graphics.fillRect(left + 10, top + 18, 3, 3);
      break;
    case 'npc_rocket':
      graphics.fillRect(left + 1, top + 4, 14, 3);
      graphics.fillRect(left + 6, top - 2, 4, 4);
      graphics.fillRect(left + 12, top + 19, 4, 4);
      graphics.fillRect(left + 2, top + 19, 3, 3);
      break;
    case 'npc_mint':
      graphics.fillRect(left + 1, top + 2, 4, 4);
      graphics.fillRect(left + 11, top + 2, 4, 4);
      graphics.fillRect(left + 2, top + 18, 12, 3);
      graphics.fillRect(left + 6, top + 18, 3, 3);
      break;
    case 'npc_doodle':
      graphics.fillRect(left + 4, top, 8, 4);
      graphics.fillRect(left, top + 7, 3, 6);
      graphics.fillRect(left + 13, top + 7, 3, 6);
      graphics.fillRect(left + 10, top + 19, 3, 3);
      break;
    case 'npc_pancake':
      graphics.fillRect(left + 1, top + 1, 5, 7);
      graphics.fillRect(left + 10, top + 1, 5, 7);
      graphics.fillRect(left + 4, top + 2, 8, 3);
      graphics.fillRect(left + 2, top + 18, 3, 3);
      break;
    case 'npc_ripple':
      graphics.fillRect(left + 4, top - 1, 8, 4);
      graphics.fillRect(left + 1, top + 3, 14, 3);
      graphics.fillRect(left + 11, top + 18, 4, 4);
      graphics.fillRect(left + 6, top + 19, 3, 3);
      break;
    case 'npc_fable':
      graphics.fillRect(left + 2, top + 1, 4, 5);
      graphics.fillRect(left + 10, top + 1, 4, 5);
      graphics.fillRect(left + 5, top + 19, 6, 4);
      graphics.fillRect(left + 10, top + 18, 3, 3);
      break;
    case 'npc_coral':
      graphics.fillRect(left + 1, top + 4, 14, 3);
      graphics.fillRect(left + 6, top - 2, 4, 4);
      graphics.fillRect(left + 12, top + 19, 4, 4);
      graphics.fillRect(left + 2, top + 19, 3, 3);
      break;
    case 'npc_waffle':
      graphics.fillRect(left + 1, top + 2, 4, 4);
      graphics.fillRect(left + 11, top + 2, 4, 4);
      graphics.fillRect(left + 2, top + 18, 12, 3);
      graphics.fillRect(left + 6, top + 18, 3, 3);
      break;
    case 'npc_finch':
      graphics.fillRect(left + 4, top, 8, 4);
      graphics.fillRect(left, top + 7, 3, 6);
      graphics.fillRect(left + 13, top + 7, 3, 6);
      graphics.fillRect(left + 10, top + 19, 3, 3);
      break;
    case 'npc_ember':
      graphics.fillRect(left + 1, top + 1, 5, 7);
      graphics.fillRect(left + 10, top + 1, 5, 7);
      graphics.fillRect(left + 4, top + 2, 8, 3);
      graphics.fillRect(left + 2, top + 18, 3, 3);
      break;
    case 'npc_mallow':
      graphics.fillRect(left + 4, top - 1, 8, 4);
      graphics.fillRect(left + 1, top + 3, 14, 3);
      graphics.fillRect(left + 11, top + 18, 4, 4);
      graphics.fillRect(left + 6, top + 19, 3, 3);
      break;
    case 'npc_sushi':
      graphics.fillRect(left + 2, top + 1, 4, 5);
      graphics.fillRect(left + 10, top + 1, 4, 5);
      graphics.fillRect(left + 5, top + 19, 6, 4);
      graphics.fillRect(left + 10, top + 18, 3, 3);
      break;
    case 'npc_tulip':
      graphics.fillRect(left + 1, top + 4, 14, 3);
      graphics.fillRect(left + 6, top - 2, 4, 4);
      graphics.fillRect(left + 12, top + 19, 4, 4);
      graphics.fillRect(left + 2, top + 19, 3, 3);
      break;
    case 'npc_zuzu':
      graphics.fillRect(left + 1, top + 2, 4, 4);
      graphics.fillRect(left + 11, top + 2, 4, 4);
      graphics.fillRect(left + 2, top + 18, 12, 3);
      graphics.fillRect(left + 6, top + 18, 3, 3);
      break;
    case 'npc_bean':
      graphics.fillRect(left + 4, top, 8, 4);
      graphics.fillRect(left, top + 7, 3, 6);
      graphics.fillRect(left + 13, top + 7, 3, 6);
      graphics.fillRect(left + 10, top + 19, 3, 3);
      break;
    case 'npc_captain':
      graphics.fillRect(left + 1, top + 1, 5, 7);
      graphics.fillRect(left + 10, top + 1, 5, 7);
      graphics.fillRect(left + 4, top + 2, 8, 3);
      graphics.fillRect(left + 2, top + 18, 3, 3);
      break;
    case 'npc_locket':
      graphics.fillRect(left + 4, top - 1, 8, 4);
      graphics.fillRect(left + 1, top + 3, 14, 3);
      graphics.fillRect(left + 11, top + 18, 4, 4);
      graphics.fillRect(left + 6, top + 19, 3, 3);
      break;
    case 'npc_fizz':
      graphics.fillRect(left + 2, top + 1, 4, 5);
      graphics.fillRect(left + 10, top + 1, 4, 5);
      graphics.fillRect(left + 5, top + 19, 6, 4);
      graphics.fillRect(left + 10, top + 18, 3, 3);
      break;
    case 'npc_sable':
      graphics.fillRect(left + 1, top + 4, 14, 3);
      graphics.fillRect(left + 6, top - 2, 4, 4);
      graphics.fillRect(left + 12, top + 19, 4, 4);
      graphics.fillRect(left + 2, top + 19, 3, 3);
      break;
  }
}
