import type Phaser from 'phaser';
import type { ActorFacingDirection } from './actor-motion';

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
  { id: 'npc_biscuit', name: 'Biscuit', role: 'The sleepy café pup', greeting: 'I saved you a seat by the window. The clouds look like marshmallows today.', palette: { skin: 0xf4d3b4, hair: 0x72513f, outfit: 0x7eaa91, trim: 0xf4e1c2, accent: 0xe6a95e } },
  { id: 'npc_pebble', name: 'Pebble', role: 'The pocket-sized geologist', greeting: 'This rock is shaped like a tiny heart. I think the world leaves little gifts everywhere.', palette: { skin: 0xeac39b, hair: 0x4d5a63, outfit: 0x8a748f, trim: 0xe7d6c4, accent: 0xd8a65f } },
  { id: 'npc_berry', name: 'Berry', role: 'The berry picker', greeting: 'These berries are sweet, but the best part is sharing them with friends.', palette: { skin: 0xf6c5af, hair: 0x74435d, outfit: 0xb85e72, trim: 0xffd8ae, accent: 0x9bcf8a } },
  { id: 'npc_clover', name: 'Clover', role: 'The lucky wanderer', greeting: 'I found a four-leaf clover! Maybe today is the day you discover something new.', palette: { skin: 0xeac5ae, hair: 0x4a6442, outfit: 0x8eae73, trim: 0xd8e9c8, accent: 0xe9c76e } },
  { id: 'npc_miso', name: 'Miso', role: 'The noodle chef', greeting: 'A warm bowl and a kind smile can fix almost any rainy day.', palette: { skin: 0xe5b48e, hair: 0x513d36, outfit: 0xc27655, trim: 0xf5d4a9, accent: 0x6ba7a2 } },
  { id: 'npc_button', name: 'Button', role: 'The tiny tailor', greeting: 'Every adventure needs a pocket. Where else would you keep your lucky pebble?', palette: { skin: 0xd7a17f, hair: 0x473c50, outfit: 0x8871a8, trim: 0xf1c9a2, accent: 0xb9c875 } },
  { id: 'npc_sprout', name: 'Sprout', role: 'The seedling sprite', greeting: 'I am still growing, but one day I will be taller than that little fence!', palette: { skin: 0xf1c9a7, hair: 0x486b55, outfit: 0x8bb86d, trim: 0xdaf0bd, accent: 0xf2cf75 } },
  { id: 'npc_bubbles', name: 'Bubbles', role: 'The bath-time inventor', greeting: 'If you mix soap and sunshine, you get the shiniest bubbles. Probably.', palette: { skin: 0xf3e0c8, hair: 0xa17c93, outfit: 0xb2dbe0, trim: 0xffffff, accent: 0x7eb9b4 } },
  { id: 'npc_comet', name: 'Comet', role: 'The sky messenger', greeting: 'I travel on wishes. Make one quietly and I might carry it across the stars.', palette: { skin: 0xf0c09b, hair: 0x724234, outfit: 0xcf6b4c, trim: 0xffd398, accent: 0x6e9ec4 } },
  { id: 'npc_maple', name: 'Maple', role: 'The autumn storyteller', greeting: 'Every falling leaf is a tiny letter from the trees.', palette: { skin: 0xd49a70, hair: 0x70452f, outfit: 0xb45f3d, trim: 0xf0c16e, accent: 0x6c8b56 } },
  { id: 'npc_cocoa', name: 'Cocoa', role: 'The hot chocolate maker', greeting: 'Extra marshmallows? I thought you would never ask.', palette: { skin: 0xd2a081, hair: 0x544052, outfit: 0x875e70, trim: 0xeac9aa, accent: 0xc8a05d } },
  { id: 'npc_daisy', name: 'Daisy', role: 'The flower musician', greeting: 'Listen closely. The flowers make a different song when the breeze changes.', palette: { skin: 0xf5cfa6, hair: 0xa45e3e, outfit: 0xe9b85a, trim: 0xffe7ac, accent: 0x8eb96b } },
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
  { id: 'npc_locket', name: 'Locket', role: 'The memory collector', greeting: 'Keep the little moments. They become the best stories.', palette: { skin: 0xf5dfc9, hair: 0xcbc8bb, outfit: 0x8f7d68, trim: 0xffffff, accent: 0xb8d5e8 } },
  { id: 'npc_fizz', name: 'Fizz', role: 'The bubble scientist', greeting: 'My latest bubble lasted seven whole seconds. A new record!', palette: { skin: 0xf0c49e, hair: 0xaf7249, outfit: 0xfbab68, trim: 0xffd18d, accent: 0x4d382e } },
  { id: 'npc_sable', name: 'Sable', role: 'The night garden watcher', greeting: 'The garden is not asleep at night. It is just whispering.', palette: { skin: 0x9bc99a, hair: 0x4e9d74, outfit: 0x7dce93, trim: 0xc9edaa, accent: 0xf1d96d } },
  { id: 'npc_momo', name: 'Momo', role: 'The red-panda postkeeper', greeting: 'Oh! A visitor! I was just sorting letters by how much sunshine they have seen.', palette: { skin: 0xf0c49e, hair: 0x9b5037, outfit: 0xd77a4e, trim: 0xffd99a, accent: 0x6b3e32 } },
  { id: 'npc_peep', name: 'Peep', role: 'The tiny chick explorer', greeting: 'Peep-peep! I found a path through the tall grass. It is only a little taller than me!', palette: { skin: 0xffe3a4, hair: 0xf5bd4d, outfit: 0xf1c84f, trim: 0xfff0bd, accent: 0xe58a43 } },
  { id: 'npc_acorn', name: 'Acorn', role: 'The shy hedgehog', greeting: 'I brought a pocketful of leaves. Would you like the prettiest one?', palette: { skin: 0xe9bd91, hair: 0x79543b, outfit: 0x8b6b4b, trim: 0xe7c38e, accent: 0x5a4638 } },
  { id: 'npc_moth', name: 'Moth', role: 'The lantern-wing artist', greeting: 'I paint with moonlight. The colors are softer when everyone else is asleep.', palette: { skin: 0xe7d6ed, hair: 0x79639d, outfit: 0x9b83c3, trim: 0xe9d9ff, accent: 0xf6e7a4 } },
  { id: 'npc_bloop', name: 'Bloop', role: 'The pond’s axolotl pal', greeting: 'Blub! I found a bubble that looks exactly like your smile.', palette: { skin: 0xf3b5b8, hair: 0xd87e9e, outfit: 0x65b8c8, trim: 0xd8fbf3, accent: 0xffd98a } },
  { id: 'npc_kumo', name: 'Kumo', role: 'The cloud-forest tanuki', greeting: 'I can nap anywhere, but the clouds make the fluffiest pillows.', palette: { skin: 0xe8c3a0, hair: 0x625047, outfit: 0x8495a8, trim: 0xf0dfc9, accent: 0x9ed6c2 } },
  { id: 'npc_aster', name: 'Aster', role: 'The rooftop astronomer', greeting: 'I mark the constellations from the tallest roof. Every star has a path worth following.', palette: { skin: 0xe7c7ad, hair: 0x433e70, outfit: 0x6476b9, trim: 0xf4dca0, accent: 0x9dd9ed } },
  { id: 'npc_velvet', name: 'Velvet', role: 'The velvet-cloak tailor', greeting: 'A good coat should feel like a hug and look like a little adventure.', palette: { skin: 0xf0c9b8, hair: 0x563c63, outfit: 0x9a587c, trim: 0xf3d8e8, accent: 0xe6a5c0 } },
  { id: 'npc_saffron', name: 'Saffron', role: 'The spice-garden keeper', greeting: 'The orange flowers love the morning sun. Their scent makes the whole path brighter.', palette: { skin: 0xe9bb94, hair: 0x7d4c31, outfit: 0xc17b3e, trim: 0xf4d99c, accent: 0x91c27d } },
  { id: 'npc_quill', name: 'Quill', role: 'The wandering cartographer', greeting: 'A map is a promise that somewhere beyond the edge, another story is waiting.', palette: { skin: 0xe9d2b7, hair: 0x4b526d, outfit: 0x557b89, trim: 0xe6d9b8, accent: 0xf0b86b } },
  { id: 'npc_iris', name: 'Iris', role: 'The glasshouse botanist', greeting: 'I keep the rarest seedlings under glass until they are brave enough for the open air.', palette: { skin: 0xf1c9b7, hair: 0x76518c, outfit: 0x638e83, trim: 0xe2f0cb, accent: 0xc6a7e8 } },
  { id: 'npc_orbit', name: 'Orbit', role: 'The tiny observatory mechanic', greeting: 'The telescope is fixed! It only points at the moon when the moon is feeling shy.', palette: { skin: 0xd8c8f0, hair: 0x4e527f, outfit: 0x5a7caa, trim: 0xd8e8ff, accent: 0xf5d88c } },
  { id: 'npc_marina', name: 'Marina', role: 'The lakeside boat keeper', greeting: 'The water is calm today. I can take you to the little island when the breeze is right.', palette: { skin: 0xe7c2ae, hair: 0x356d85, outfit: 0x4b9eaa, trim: 0xc8f0ed, accent: 0xf1d28b } },
  { id: 'npc_thistle', name: 'Thistle', role: 'The forest herbalist', greeting: 'Some plants are shy. Give them quiet company and they will show you their colors.', palette: { skin: 0xe8c5ad, hair: 0x5a6040, outfit: 0x728d5a, trim: 0xd7e7b8, accent: 0xf1c8a0 } },
  { id: 'npc_cinder', name: 'Cinder', role: 'The kiln and pottery artist', greeting: 'Clay remembers every hand that shapes it. That is why every bowl tells a different story.', palette: { skin: 0xe3b69d, hair: 0x58434a, outfit: 0x9c5f53, trim: 0xe8c6a8, accent: 0xe9a66d } },
  { id: 'npc_postmark', name: 'Postmark', role: 'The keeper of lost letters', greeting: 'I keep letters that were never sent. Sometimes finding them is enough to make someone smile.', palette: { skin: 0xf1d0b5, hair: 0x71516d, outfit: 0x7d6b9f, trim: 0xf3dfc8, accent: 0xd9b6e8 } },
  { id: 'npc_echo', name: 'Echo', role: 'The plaza sound collector', greeting: 'The fountain has a different song at dawn. I record it so the city can remember.', palette: { skin: 0xd5c5ee, hair: 0x4a4b78, outfit: 0x568c9c, trim: 0xd2f2f2, accent: 0xa6d7f2 } },
  { id: 'npc_fennel', name: 'Fennel', role: 'The little bakery gardener', greeting: 'I grow herbs behind the bakery. Fresh bread and fresh leaves make a perfect morning.', palette: { skin: 0xf0c8a8, hair: 0x98613e, outfit: 0xb78a55, trim: 0xf5e0b6, accent: 0x9ecb9a } },
  { id: 'npc_sol', name: 'Sol', role: 'The lantern festival guide', greeting: 'When the lanterns rise, make a wish for someone you have not met yet.', palette: { skin: 0xf1c39e, hair: 0x9b633f, outfit: 0xd18b4c, trim: 0xffe2a6, accent: 0xf4c96e } },
  { id: 'npc_mistral', name: 'Mistral', role: 'The bridge and wind watcher', greeting: 'I can tell which way the wind is going by watching the ribbons on the bridge.', palette: { skin: 0xe6c5b5, hair: 0x536f8d, outfit: 0x5e8b9f, trim: 0xd7eaf0, accent: 0xa5d7d0 } },
  { id: 'npc_peri', name: 'Peri', role: 'The mushroom grove caretaker', greeting: 'The little mushrooms glow after rain. They are tiny lamps for anyone walking home.', palette: { skin: 0xf0c6d2, hair: 0x765078, outfit: 0x8a669c, trim: 0xf4e0f0, accent: 0xc3e5b2 } },
  { id: 'npc_emberly', name: 'Emberly', role: 'The travelling storyteller', greeting: 'I collect small brave moments. They make the best stories, even when nobody claps.', palette: { skin: 0xe7b79f, hair: 0x804a48, outfit: 0xb96b58, trim: 0xf2d4bb, accent: 0xf1b66e } }
] as const;

export type WorldCharacterId = (typeof WORLD_CHARACTERS)[number]['id'];

export function isWorldCharacterId(value: string): value is WorldCharacterId {
  return WORLD_CHARACTERS.some((character) => character.id === value);
}

export function getWorldCharacter(id: string) {
  return WORLD_CHARACTERS.find((character) => character.id === id) ?? WORLD_CHARACTERS[0];
}

const CHARACTER_FOLLOW_UP: Record<WorldCharacterId, readonly string[]> = {
  npc_mira: ["I keep a little map of places where kind things happen. This meadow has a lot of stars beside it.","If you ever feel lost, look for the warm lights. Someone is usually waiting there."],
  npc_pip: ["This gear used to be part of a music box. Now it makes my toolbox hum.","Could you help me test my tiny wind-up bird next time? It is still learning to fly."],
  npc_mochi: ["The berry buns are for sharing, not judging their funny shapes.","Come back after the rain. I want to try a new recipe with cloudberries."],
  npc_lumi: [
    "That bright star is called the Wayfinder. I use it whenever the paths look unfamiliar.",
    "One day I will chart every constellation. You can name the first one we discover.",
    "I think distant stars are like old friends: we may not reach them, but their light can still find us.",
    "Some nights I make up names for the little groups of stars. It makes the sky feel less far away.",
    "If you could visit one moon, would you choose a quiet one or a moon full of music?",
    "The sky changes every night, but it never forgets how to be beautiful."
  ],
  npc_fern: ["The seedlings lean toward kind voices. Try saying hello to them.","I saved a little patch of soil for you. Something lovely could grow there."],
  npc_bram: ["I used to think being strong meant doing everything alone. I was wrong.","Building things together makes even the heaviest stones feel light."],
  npc_nori: ["I deliver notes in little waterproof bottles. The river never loses a message.","If you find a blue ribbon by the bank, it marks my favorite shortcut."],
  npc_tofu: [
    "I once saw a cloud shaped like a whole castle. It drifted away before I could move in.",
    "Maybe we can build a cloud castle here, with pillows in every room.",
    "I dream in places I have never visited. Sometimes I wake up with a map made of raindrops.",
    "A cloud can look like a dragon to one person and a potato to another. Both are correct.",
    "Would you like a story about a moon that forgot how to glow?",
    "When I tell a story, I leave the ending soft so you can dream your own."
  ],
  npc_kiko: ["I leave tiny paw-print marks near safe trails. They are easy to miss, so keep your eyes open.","There is a clearing beyond the old tree. The sunset looks extra orange there."],
  npc_puddle: ["The tadpoles are practicing their first jumps. They are very proud of the splashes.","I will save you a lily pad seat. It is the one with the tiny flower."],
  npc_wisp: [
    "My glow gets brighter when someone tells me a happy memory.",
    "I am not afraid of the dark anymore. It is full of little lights like me.",
    "I once followed a moth for an entire evening. We both forgot where we were going.",
    "The shadows are friendlier when you give them silly names.",
    "Would you rather meet a ghost who tells jokes or a moon that tells secrets?",
    "If you feel lonely at night, look for the smallest light. It may be looking for you too."
  ],
  npc_sunny: ["I planted sunflowers along the path so everyone can find their way home.","When yours blooms, give it a name. Plants like having a friend."],
  npc_biscuit: ["I tried to stay awake for the sunrise, but the blanket won.","The café keeps a biscuit tin just for sleepy visitors. I may have taste-tested a few."],
  npc_pebble: ["This one has a stripe like a tiny river. I call it Ripple Jr.","A collection is more special when every stone has a story."],
  npc_berry: ["The red berries are tart, the blue ones are sweet, and the golden ones giggle.","I am saving a basket for the picnic. You bring the blanket?"],
  npc_clover: ["I do not think luck is magic. I think it is noticing little chances.","Here, take this clover. Maybe it will remind you to look a little closer."],
  npc_miso: ["The broth needs one more minute. Good things should never be rushed.","My secret ingredient? Listening to the people who share the table."],
  npc_button: ["I can mend a torn pocket, but I cannot mend a broken promise. Be gentle with both.","I made you a tiny star patch. It looks perfect on an adventure bag."],
  npc_sprout: ["I grew two new leaves today. They are both facing the sun!","When I am taller, I want to shade a whole picnic for my friends."],
  npc_bubbles: [
    "My bubble machine is almost ready. I only flooded the workshop once.",
    "The biggest bubbles are made with patience, not extra soap.",
    "I once made a bubble that reflected a whole rainbow. It popped before I could write down the results.",
    "Every invention begins with a question that sounds a little silly.",
    "I collect stories about impossible machines. They help me think of possible ones.",
    "Want to hear how a tiny robot learned to understand a garden?"
  ],
  npc_comet: ["I carried a wish across the hills last night. It was a wish for someone else.","You can send one too. The sky has room for everyone's hopes."],
  npc_maple: [
    "This leaf fell from the oldest tree. It remembers a hundred autumns.",
    "I am writing its story down before the wind turns the page.",
    "The oldest tree in the meadow remembers a picnic from before I was born.",
    "I like stories that change a little each time someone tells them.",
    "An autumn afternoon is just the world asking us to slow down.",
    "If you find a leaf shaped like a star, bring it to me. I will give it a very important name."
  ],
  npc_cocoa: ["A warm mug is a small kind of shelter on a chilly day.","I put cinnamon stars on top. They disappear if you smile too hard."],
  npc_daisy: ["The daisies sing in a higher key when the morning dew is fresh.","Stay still for a moment. The garden has a song just for quiet listeners."],
  npc_socks: ["I found the missing sock! It was being used as a hat by a very small frog.","I am keeping it anyway. It has become part of my travel outfit."],
  npc_marsh: ["I made a pillow shaped like a cloud. It is dangerously comfortable.","If you fall asleep, I promise to keep the fireflies away from your nose."],
  npc_tinsel: ["The festival lanterns look best when everyone helps hang one.","I saved a silver ribbon for you. It catches the light like a tiny comet."],
  npc_ginger: ["The roof is gingerbread, but the walls are sturdy cinnamon biscuit.","I built a little bench outside. It smells like winter holidays."],
  npc_peko: ["The sparrows know when the rain is coming before the clouds do.","Follow their chirps and you might find the quietest lookout."],
  npc_soda: ["I call this flavor Starlight Fizz. It tastes like a very happy tingle.","The bubbles are ticklish. Please do not drink it while laughing."],
  npc_lilac: ["Dream seeds only bloom when you give them time and a little care.","I planted one for you. Come see what it becomes tomorrow."],
  npc_oreo: ["The midnight oven makes the softest cookies. Nobody knows why.","I left a warm one by the window. The moon asked me to save it."],
  npc_moonie: ["The moon has quiet corners where even echoes take a nap.","I collect those peaceful moments and tuck them into my scarf."],
  npc_rusty: ["This old clock runs backward when it is lonely. I am teaching it a new song.","A little repair can bring a whole room back to life."],
  npc_poppy: ["This letter says thank you. Those are my favorite words to deliver.","I keep one blank envelope for messages you have not written yet."],
  npc_sprinkles: ["We do not need a big reason to celebrate. Being here is enough.","I have confetti for the small victories too. Especially those."],
  npc_kiwi: ["I found a hidden grove where the moss glows after sunset.","The fruit there tastes like sunshine and a little bit of mint."],
  npc_snowdrop: ["The snow makes every footprint look like a story beginning.","I leave tiny snow lanterns along the trail for late walkers."],
  npc_taffy: ["I can twist candy into almost any shape, except a straight line.","Pick a star color and I will make you a sweet little charm."],
  npc_rocket: ["The cardboard rocket has a very important control panel: three buttons and a sticker.","Our first mission is to wave at the clouds. They always wave back."],
  npc_mint: ["This tea is made from leaves I grew beside the window.","Take your time. There is nowhere more important than being here."],
  npc_doodle: ["I drew this meadow before I arrived. Somehow it looks happier in person.","Would you like a sketch of your favorite corner?"],
  npc_pancake: ["The first pancake is a practice round. The third is the chef's reward.","I made a tiny stack just for you. It has one extra blueberry."],
  npc_ripple: ["The pond keeps a record of every raindrop. It never forgets a pattern.","Look at the rings. Even a tiny splash can travel far."],
  npc_fable: [
    "I keep books for places that do not exist yet.",
    "Maybe your next adventure will become a chapter in one of them.",
    "My shelves hold tales from worlds with floating islands, clockwork cities, and trains that cross the stars.",
    "I never tell a story exactly the same way twice. The listener always becomes part of the telling.",
    "Some heroes are remembered for winning. Others are remembered because they stayed beside someone who needed them.",
    "There are no unimportant characters in a good story. Even a quiet shopkeeper can change the day of a traveler.",
    "When a tale becomes sad, I leave a little lantern burning beside the page.",
    "A story from another world can still remind us of something true in our own.",
    "If you have a favorite character, look for their tale in the archive. I am always saving room for another volume.",
    "My favorite ending is not always 'happily ever after'. Sometimes it is simply 'and tomorrow, they tried again'."
  ],
  npc_coral: ["The reef is healthiest when every little creature has room to shine.","I found a shell with a swirl like a galaxy. It is yours if you like it."],
  npc_waffle: ["The syrup river always flows toward the hungry side of the plate.","I drew a map on this waffle. The treasure is another waffle."],
  npc_finch: ["I can carry a message across the whole forest, but seeds are my favorite stops.","If you need to send a hello, fold it small and I will take it."],
  npc_ember: [
    "The fire is low tonight, so the stars have room to show off.",
    "Tell me a story and I will keep the warmest ember for its ending.",
    "I once stayed awake to guard a spark through a storm. It was smaller than a raindrop and twice as stubborn.",
    "Heroes do not always need a sword. Sometimes they need a blanket, a plan, and one more friend.",
    "The best campfire stories leave enough silence for everyone to imagine their own ending.",
    "When the fire fades, the warmth we shared does not disappear all at once."
  ],
  npc_mallow: ["This cloud is called Sir Floof the Third. The first two drifted away.","I collect soft things because the world can be a little loud sometimes."],
  npc_sushi: ["I packed enough snacks for one more friend. That is always the right amount.","The best picnic spot is the one where everyone fits."],
  npc_tulip: ["I write poems on petals, but the wind gets to edit them.","Maybe a little kindness is the prettiest line of all."],
  npc_zuzu: ["I can carry a breeze in my pocket. It keeps trying to escape.","Race me to the hill! Winner gets to choose the next game."],
  npc_bean: ["The smallest seed in my basket has the biggest plans.","I measure a good harvest by how many people get to share it."],
  npc_captain: ["My paper boat has a flag made from a leaf. It is very official.","The puddle sea is calm today. Would you like to be my first mate?"],
  npc_locket: [
    "I keep tiny memories in this locket: a laugh, a song, a hello.",
    "The smallest moments are often the ones that stay with us.",
    "I have a memory of a rainy day that somehow smells like fresh bread.",
    "A photograph keeps what the eyes saw. A story keeps what the heart noticed.",
    "If you could save one sound forever, would it be rain, laughter, or someone saying welcome home?",
    "Memories do not need to be perfect to be precious. They only need to be ours."
  ],
  npc_fizz: ["I measured that bubble with a ruler. It was mostly air and excitement.","My next experiment is a bubble that can carry a firefly."],
  npc_sable: ["At night, the garden smells like rain and sleepy flowers.","I watch over the quiet paths so the little dreamers can rest."],
  npc_momo: ["My tail gets fluffier when the weather turns cold. It is basically a blanket.","I deliver the letters with the red stamps first. They are usually love notes."],
  npc_peep: ["I am small enough to fit through the fence, but I always come back for my friends.","The tall grass is not scary when you have someone to explore with."],
  npc_acorn: ["I hide snacks in my prickles. It is a very practical backpack.","When I feel shy, I count leaves until I remember I am brave."],
  npc_moth: ["My wings catch the colors of lanterns. Every evening they look a little different.","I can show you a quiet path lit by fireflies. Walk softly with me."],
  npc_bloop: ["My gills wiggle when I am excited. They are doing it right now!","If you make a wish into a bubble, I will try to keep it afloat."],
  npc_kumo: ["I know a cloud that looks like a giant rice ball. It is my favorite nap spot.","A good nap is an adventure with your eyes closed. Want to try one?"],
  npc_aster: ["I mark the constellations from the tallest roof. Every star has a path worth following.", "I have another little tale about Aster. Come back when the lanterns are glowing."],
  npc_velvet: ["A good coat should feel like a hug and look like a little adventure.", "I have another little tale about Velvet. Come back when the lanterns are glowing."],
  npc_saffron: ["The orange flowers love the morning sun. Their scent makes the whole path brighter.", "I have another little tale about Saffron. Come back when the lanterns are glowing."],
  npc_quill: ["A map is a promise that somewhere beyond the edge, another story is waiting.", "I have another little tale about Quill. Come back when the lanterns are glowing."],
  npc_iris: ["I keep the rarest seedlings under glass until they are brave enough for the open air.", "I have another little tale about Iris. Come back when the lanterns are glowing."],
  npc_orbit: ["The telescope is fixed! It only points at the moon when the moon is feeling shy.", "I have another little tale about Orbit. Come back when the lanterns are glowing."],
  npc_marina: ["The water is calm today. I can take you to the little island when the breeze is right.", "I have another little tale about Marina. Come back when the lanterns are glowing."],
  npc_thistle: ["Some plants are shy. Give them quiet company and they will show you their colors.", "I have another little tale about Thistle. Come back when the lanterns are glowing."],
  npc_cinder: ["Clay remembers every hand that shapes it. That is why every bowl tells a different story.", "I have another little tale about Cinder. Come back when the lanterns are glowing."],
  npc_postmark: ["I keep letters that were never sent. Sometimes finding them is enough to make someone smile.", "I have another little tale about Postmark. Come back when the lanterns are glowing."],
  npc_echo: ["The fountain has a different song at dawn. I record it so the city can remember.", "I have another little tale about Echo. Come back when the lanterns are glowing."],
  npc_fennel: ["I grow herbs behind the bakery. Fresh bread and fresh leaves make a perfect morning.", "I have another little tale about Fennel. Come back when the lanterns are glowing."],
  npc_sol: ["When the lanterns rise, make a wish for someone you have not met yet.", "I have another little tale about Sol. Come back when the lanterns are glowing."],
  npc_mistral: ["I can tell which way the wind is going by watching the ribbons on the bridge.", "I have another little tale about Mistral. Come back when the lanterns are glowing."],
  npc_peri: ["The little mushrooms glow after rain. They are tiny lamps for anyone walking home.", "I have another little tale about Peri. Come back when the lanterns are glowing."],
  npc_emberly: ["I collect small brave moments. They make the best stories, even when nobody claps.", "I have another little tale about Emberly. Come back when the lanterns are glowing."]
};

export function getWorldCharacterDialogue(id: string): readonly string[] {
  const character = getWorldCharacter(id);
  return [character.greeting, ...CHARACTER_FOLLOW_UP[character.id]];
}

/** Logical dimensions for the high-detail, hand-clustered chibi pixel sprites. */
export const WORLD_CHARACTER_PIXEL_SIZE = Object.freeze({
  width: 56,
  height: 88,
  headHeight: 44,
  grid: 1
} as const);

function shadePixelColor(color: number, amount: number): number {
  const r = Math.max(0, Math.min(255, ((color >>> 16) & 0xff) + amount));
  const g = Math.max(0, Math.min(255, ((color >>> 8) & 0xff) + amount));
  const b = Math.max(0, Math.min(255, (color & 0xff) + amount));
  return (r << 16) | (g << 8) | b;
}

/**
 * Draw an anime-inspired chibi pixel sprite.
 * The base silhouette is drawn on a 28×44 construction grid and rendered at 2×.
 * Fine one-pixel passes are then painted over the enlarged silhouette for hair strands,
 * eye highlights, seams and small accessories. This adds actual detail rather than
 * merely enlarging the old clusters.
 */
export function drawPixelCharacter(
  graphics: Phaser.GameObjects.Graphics,
  centerX: number,
  centerY: number,
  characterId: string,
  walkFrame = 0,
  facing: ActorFacingDirection = 'down'
): void {
  const character = getWorldCharacter(characterId);
  const p = character.palette;
  const left = Math.round(centerX - 14); // 28px construction grid, rendered at 2×.
  const top = Math.round(centerY - 25);
  const hairShade = shadePixelColor(p.hair, -42);
  const pixelScale = 2;
  const flipX = facing.endsWith('left');
  const draw = {
    fillStyle: (color: number, alpha = 1) => graphics.fillStyle(color, alpha),
    fillRect: (x: number, y: number, width: number, height: number) => {
      const scaledWidth = Math.max(1, Math.round(width * pixelScale));
      const drawX = flipX
        ? Math.round(centerX - (x - centerX) * pixelScale - scaledWidth)
        : Math.round(centerX + (x - centerX) * pixelScale);
      graphics.fillRect(
        drawX,
        Math.round(centerY + (y - centerY) * pixelScale),
        scaledWidth,
        Math.max(1, Math.round(height * pixelScale))
      );
    }
  };

  const fine = {
    fillStyle: (color: number, alpha = 1) => graphics.fillStyle(color, alpha),
    fillRect: (x: number, y: number, width: number, height: number) => {
      const drawX = flipX
        ? Math.round(centerX - (x - centerX) * pixelScale - width)
        : Math.round(centerX + (x - centerX) * pixelScale);
      graphics.fillRect(
        drawX,
        Math.round(centerY + (y - centerY) * pixelScale),
        Math.max(1, Math.round(width)),
        Math.max(1, Math.round(height))
      );
    }
  };
  const hairLight = shadePixelColor(p.hair, 32);
  const outfitShade = shadePixelColor(p.outfit, -34);
  const skinShade = shadePixelColor(p.skin, -24);
  const outline = 0x363249;
  let hash = 0;
  for (let index = 0; index < characterId.length; index += 1) {
    hash = (hash * 31 + characterId.charCodeAt(index)) >>> 0;
  }
  const hairStyle = hash % 12;
  const outfitStyle = (hash >>> 3) % 8;

  // Pixel shadow: stepped blocks, not a blurred ellipse.
  draw.fillStyle(0x34334e, 0.2);
  draw.fillRect(left + 3, top + 42, 22, 2);
  draw.fillRect(left + 7, top + 41, 14, 1);

  // Hair behind the face. Each cut gets its own large silhouette cluster.
  draw.fillStyle(hairShade, 1);
  draw.fillRect(left + 5, top + 1, 18, 3);
  draw.fillRect(left + 3, top + 4, 22, 12);
  draw.fillRect(left + 2, top + 9, 24, 10);
  draw.fillRect(left + 4, top + 16, 20, 7);
  draw.fillStyle(p.hair, 1);
  draw.fillRect(left + 6, top + 2, 16, 4);
  draw.fillRect(left + 4, top + 6, 20, 9);
  draw.fillRect(left + 3, top + 11, 22, 7);
  draw.fillRect(left + 5, top + 17, 18, 4);

  if (hairStyle === 0) {
    // Twin side locks.
    draw.fillStyle(hairShade, 1);
    draw.fillRect(left, top + 11, 6, 14);
    draw.fillRect(left + 22, top + 10, 6, 15);
    draw.fillStyle(p.hair, 1);
    draw.fillRect(left + 1, top + 13, 4, 10);
    draw.fillRect(left + 23, top + 12, 4, 11);
    draw.fillStyle(hairLight, 1);
    draw.fillRect(left + 2, top + 14, 2, 4);
    draw.fillRect(left + 24, top + 13, 2, 4);
  } else if (hairStyle === 1) {
    // Long swept lock over one side.
    draw.fillStyle(hairShade, 1);
    draw.fillRect(left + 20, top + 7, 7, 19);
    draw.fillRect(left + 22, top + 19, 5, 7);
    draw.fillStyle(p.hair, 1);
    draw.fillRect(left + 22, top + 9, 4, 14);
    draw.fillRect(left + 23, top + 22, 3, 4);
    draw.fillStyle(hairLight, 1);
    draw.fillRect(left + 23, top + 11, 2, 5);
  } else if (hairStyle === 2) {
    // Soft bob with a short stepped nape.
    draw.fillStyle(hairShade, 1);
    draw.fillRect(left + 2, top + 13, 5, 10);
    draw.fillRect(left + 21, top + 13, 5, 10);
    draw.fillStyle(p.hair, 1);
    draw.fillRect(left + 3, top + 14, 3, 8);
    draw.fillRect(left + 22, top + 14, 3, 8);
  } else if (hairStyle === 3) {
    // High ponytail.
    draw.fillStyle(hairShade, 1);
    draw.fillRect(left + 20, top + 1, 7, 7);
    draw.fillRect(left + 22, top + 7, 5, 13);
    draw.fillStyle(p.hair, 1);
    draw.fillRect(left + 21, top + 2, 5, 5);
    draw.fillRect(left + 23, top + 8, 3, 10);
    draw.fillStyle(hairLight, 1);
    draw.fillRect(left + 22, top + 3, 2, 2);
  } else if (hairStyle === 4) {
    // Twin buns and small side tails.
    draw.fillStyle(hairShade, 1);
    draw.fillRect(left + 1, top, 7, 7);
    draw.fillRect(left + 20, top, 7, 7);
    draw.fillStyle(p.hair, 1);
    draw.fillRect(left + 2, top + 1, 5, 5);
    draw.fillRect(left + 21, top + 1, 5, 5);
    draw.fillStyle(hairLight, 1);
    draw.fillRect(left + 3, top + 2, 2, 2);
    draw.fillRect(left + 22, top + 2, 2, 2);
  } else if (hairStyle === 5) {
    // Long braid falling beside the shoulder.
    draw.fillStyle(hairShade, 1);
    draw.fillRect(left + 21, top + 13, 6, 17);
    draw.fillRect(left + 23, top + 27, 5, 5);
    draw.fillStyle(p.hair, 1);
    draw.fillRect(left + 22, top + 15, 4, 12);
    draw.fillRect(left + 24, top + 28, 3, 3);
    draw.fillStyle(hairLight, 1);
    draw.fillRect(left + 23, top + 17, 2, 3);
  } else if (hairStyle === 6) {
    // Soft shoulder-length waves with stepped curled tips on both sides.
    draw.fillStyle(hairShade, 1);
    draw.fillRect(left + 1, top + 13, 5, 15);
    draw.fillRect(left + 22, top + 12, 5, 16);
    draw.fillRect(left + 2, top + 25, 7, 5);
    draw.fillRect(left + 20, top + 25, 7, 5);
    draw.fillStyle(p.hair, 1);
    draw.fillRect(left + 2, top + 15, 3, 12);
    draw.fillRect(left + 23, top + 14, 3, 12);
    draw.fillRect(left + 4, top + 27, 5, 2);
    draw.fillRect(left + 20, top + 27, 5, 2);
    draw.fillStyle(hairLight, 1);
    draw.fillRect(left + 3, top + 16, 1, 4);
    draw.fillRect(left + 24, top + 15, 1, 4);
  } else if (hairStyle === 7) {
    // Long twin tails with separate ties and tapered ends.
    draw.fillStyle(hairShade, 1);
    draw.fillRect(left - 1, top + 10, 6, 17);
    draw.fillRect(left + 23, top + 10, 6, 17);
    draw.fillRect(left + 1, top + 24, 4, 8);
    draw.fillRect(left + 24, top + 24, 4, 8);
    draw.fillStyle(p.hair, 1);
    draw.fillRect(left, top + 12, 4, 13);
    draw.fillRect(left + 24, top + 12, 4, 13);
    draw.fillStyle(p.accent, 1);
    draw.fillRect(left + 1, top + 11, 3, 2);
    draw.fillRect(left + 24, top + 11, 3, 2);
    draw.fillStyle(hairLight, 1);
    draw.fillRect(left + 1, top + 14, 1, 5);
    draw.fillRect(left + 25, top + 14, 1, 5);
  } else if (hairStyle === 8) {
    // Asymmetric swept undercut with one broad forward lock.
    draw.fillStyle(hairShade, 1);
    draw.fillRect(left + 18, top + 4, 9, 19);
    draw.fillRect(left + 21, top + 18, 6, 10);
    draw.fillStyle(p.hair, 1);
    draw.fillRect(left + 20, top + 6, 6, 14);
    draw.fillRect(left + 22, top + 19, 4, 7);
    draw.fillStyle(hairLight, 1);
    draw.fillRect(left + 22, top + 8, 2, 5);
    draw.fillRect(left + 3, top + 10, 5, 4);
  } else if (hairStyle === 9) {
    // Beret-like cap over a short cut; the cap has a distinct raised crown.
    draw.fillStyle(hairShade, 1);
    draw.fillRect(left + 3, top + 1, 22, 7);
    draw.fillRect(left + 1, top + 6, 26, 4);
    draw.fillStyle(p.hair, 1);
    draw.fillRect(left + 5, top + 1, 18, 5);
    draw.fillRect(left + 2, top + 7, 24, 2);
    draw.fillStyle(p.accent, 1);
    draw.fillRect(left + 18, top + 2, 3, 3);
    draw.fillStyle(hairLight, 1);
    draw.fillRect(left + 7, top + 2, 5, 1);
  } else if (hairStyle === 10) {
    // Rounded curls framing both cheeks, with individually stepped ringlets.
    draw.fillStyle(hairShade, 1);
    draw.fillRect(left + 1, top + 9, 7, 15);
    draw.fillRect(left + 20, top + 9, 7, 15);
    draw.fillRect(left + 3, top + 22, 6, 5);
    draw.fillRect(left + 19, top + 22, 6, 5);
    draw.fillStyle(p.hair, 1);
    draw.fillRect(left + 2, top + 11, 4, 10);
    draw.fillRect(left + 21, top + 11, 4, 10);
    draw.fillRect(left + 4, top + 24, 3, 3);
    draw.fillRect(left + 20, top + 24, 3, 3);
    draw.fillStyle(hairLight, 1);
    draw.fillRect(left + 3, top + 12, 2, 3);
    draw.fillRect(left + 22, top + 12, 2, 3);
  } else {
    // Crown braid and a gathered side bun for a compact, high silhouette.
    draw.fillStyle(hairShade, 1);
    draw.fillRect(left + 4, top - 1, 19, 6);
    draw.fillRect(left + 20, top + 2, 8, 8);
    draw.fillRect(left + 23, top + 8, 5, 14);
    draw.fillStyle(p.hair, 1);
    draw.fillRect(left + 6, top, 15, 3);
    draw.fillRect(left + 21, top + 3, 6, 5);
    draw.fillRect(left + 24, top + 9, 3, 11);
    draw.fillStyle(hairLight, 1);
    draw.fillRect(left + 8, top + 1, 4, 1);
    draw.fillRect(left + 22, top + 4, 2, 2);
  }

  // Face outline and ears create the oversized anime head (about half the sprite height).
  draw.fillStyle(outline, 1);
  draw.fillRect(left + 5, top + 5, 18, 20);
  draw.fillRect(left + 3, top + 10, 22, 11);
  draw.fillStyle(skinShade, 1);
  draw.fillRect(left + 6, top + 7, 16, 17);
  draw.fillRect(left + 4, top + 11, 20, 8);
  draw.fillStyle(p.skin, 1);
  draw.fillRect(left + 7, top + 8, 14, 14);
  draw.fillRect(left + 5, top + 12, 18, 6);
  draw.fillRect(left + 4, top + 12, 2, 4);
  draw.fillRect(left + 22, top + 12, 2, 4);
  draw.fillStyle(0xffdfc8, 0.6);
  draw.fillRect(left + 7, top + 9, 3, 1);
  draw.fillRect(left + 19, top + 9, 2, 1);

  // Front hair and individually stepped bangs.
  draw.fillStyle(hairShade, 1);
  draw.fillRect(left + 4, top + 4, 20, 5);
  draw.fillRect(left + 3, top + 7, 6, 7);
  draw.fillRect(left + 19, top + 7, 6, 6);
  draw.fillStyle(p.hair, 1);
  draw.fillRect(left + 5, top + 4, 18, 4);
  draw.fillRect(left + 4, top + 7, 5, 5);
  draw.fillRect(left + 19, top + 7, 5, 4);
  if (hairStyle === 1 || hairStyle === 5) {
    draw.fillRect(left + 9, top + 8, 5, 7);
    draw.fillRect(left + 13, top + 9, 4, 4);
    draw.fillRect(left + 8, top + 13, 3, 3);
  } else if (hairStyle === 2 || hairStyle === 4) {
    draw.fillRect(left + 9, top + 8, 4, 4);
    draw.fillRect(left + 14, top + 8, 5, 3);
    draw.fillRect(left + 12, top + 11, 3, 2);
  } else {
    draw.fillRect(left + 8, top + 8, 5, 4);
    draw.fillRect(left + 13, top + 8, 6, 3);
    draw.fillRect(left + 11, top + 11, 4, 2);
  }
  draw.fillStyle(hairLight, 1);
  draw.fillRect(left + 7, top + 5, 5, 1);
  draw.fillRect(left + 16, top + 5, 3, 1);
  draw.fillRect(left + 5, top + 9, 2, 2);

  // Oversized expressive eyes with lashes, iris colour and crisp catchlights.
  draw.fillStyle(outline, 1);
  draw.fillRect(left + 7, top + 14, 5, 6);
  draw.fillRect(left + 16, top + 14, 5, 6);
  draw.fillRect(left + 7, top + 13, 5, 1);
  draw.fillRect(left + 16, top + 13, 5, 1);
  draw.fillStyle(0xfff5eb, 1);
  draw.fillRect(left + 8, top + 15, 3, 4);
  draw.fillRect(left + 17, top + 15, 3, 4);
  draw.fillStyle(p.accent, 1);
  draw.fillRect(left + 9, top + 16, 2, 3);
  draw.fillRect(left + 18, top + 16, 2, 3);
  draw.fillStyle(0x3a3045, 1);
  draw.fillRect(left + 10, top + 16, 1, 3);
  draw.fillRect(left + 19, top + 16, 1, 3);
  draw.fillStyle(0xffffff, 1);
  draw.fillRect(left + 8, top + 15, 1, 2);
  draw.fillRect(left + 17, top + 15, 1, 2);
  draw.fillStyle(0xe995a2, 0.82);
  draw.fillRect(left + 6, top + 20, 4, 1);
  draw.fillRect(left + 18, top + 20, 4, 1);
  draw.fillStyle(0x985b68, 1);
  draw.fillRect(left + 13, top + 21, 2, 1);

  // Small neck, sleeves and tailored jacket.
  draw.fillStyle(outline, 1);
  draw.fillRect(left + 10, top + 24, 8, 5);
  draw.fillStyle(p.skin, 1);
  draw.fillRect(left + 11, top + 24, 6, 4);
  draw.fillStyle(outline, 1);
  draw.fillRect(left + 6, top + 27, 16, 13);
  draw.fillRect(left + 3, top + 29, 5, 9);
  draw.fillRect(left + 20, top + 29, 5, 9);
  draw.fillStyle(p.skin, 1);
  draw.fillRect(left + 4, top + 34, 3, 5);
  draw.fillRect(left + 21, top + 34, 3, 5);
  draw.fillStyle(p.outfit, 1);
  draw.fillRect(left + 7, top + 28, 14, 10);
  draw.fillRect(left + 4, top + 30, 4, 5);
  draw.fillRect(left + 20, top + 30, 4, 5);
  draw.fillStyle(outfitShade, 1);
  draw.fillRect(left + 7, top + 36, 14, 2);
  draw.fillRect(left + 7, top + 30, 2, 7);
  draw.fillRect(left + 19, top + 30, 2, 7);
  draw.fillStyle(p.trim, 1);
  draw.fillRect(left + 10, top + 28, 8, 2);
  draw.fillRect(left + 13, top + 30, 2, 6);
  draw.fillRect(left + 9, top + 35, 2, 2);
  draw.fillRect(left + 17, top + 35, 2, 2);
  draw.fillStyle(p.accent, 1);
  draw.fillRect(left + 11, top + 32, 2, 2);
  draw.fillRect(left + 16, top + 32, 2, 2);

  // Short legs and high-contrast shoes.
  draw.fillStyle(outline, 1);
  draw.fillRect(left + 9, top + 38, 4, 5);
  draw.fillRect(left + 16, top + 38, 4, 5);
  draw.fillStyle(0x4a4056, 1);
  draw.fillRect(left + 8, top + 41, 6, 3);
  draw.fillRect(left + 15, top + 41, 6, 3);
  draw.fillStyle(p.trim, 1);
  draw.fillRect(left + 9, top + 41, 3, 1);
  draw.fillRect(left + 16, top + 41, 3, 1);

  draw.fillStyle(p.accent, 1);
  switch (characterId) {
    case 'npc_mira':
      draw.fillRect(left + 1, top + 3, 14, 4);
      draw.fillRect(left + 10, top + 1, 5, 3);
      draw.fillRect(left + 12, top + 18, 3, 4);
      break;
    case 'npc_pip':
      draw.fillRect(left, top + 2, 4, 5);
      draw.fillRect(left + 12, top + 2, 4, 5);
      draw.fillRect(left + 5, top + 1, 6, 3);
      draw.fillRect(left + 12, top + 21, 4, 3);
      break;
    case 'npc_mochi':
      draw.fillRect(left + 4, top + 1, 8, 4);
      draw.fillRect(left + 6, top - 1, 4, 3);
      draw.fillRect(left + 1, top + 18, 14, 3);
      break;
    case 'npc_lumi':
      draw.fillRect(left + 5, top, 6, 3);
      draw.fillRect(left + 7, top - 2, 2, 2);
      draw.fillRect(left + 1, top + 5, 3, 5);
      draw.fillRect(left + 12, top + 5, 3, 5);
      break;
    case 'npc_fern':
      draw.fillRect(left + 1, top + 3, 4, 4);
      draw.fillRect(left + 5, top + 1, 5, 4);
      draw.fillRect(left + 10, top + 3, 5, 4);
      draw.fillRect(left + 11, top - 1, 3, 4);
      break;
    case 'npc_bram':
      draw.fillRect(left + 1, top + 4, 14, 4);
      draw.fillRect(left + 2, top + 2, 12, 3);
      draw.fillRect(left + 11, top + 18, 4, 4);
      break;
    case 'npc_nori':
      draw.fillRect(left + 1, top + 2, 4, 6);
      draw.fillRect(left + 11, top + 2, 4, 6);
      draw.fillRect(left + 5, top + 1, 6, 3);
      draw.fillRect(left + 12, top + 20, 4, 4);
      break;
    case 'npc_tofu':
      draw.fillRect(left + 1, top + 4, 14, 4);
      draw.fillRect(left + 4, top + 1, 8, 4);
      draw.fillRect(left + 6, top - 1, 4, 3);
      draw.fillRect(left + 2, top + 18, 12, 2);
      break;
    case 'npc_kiko':
      draw.fillRect(left + 1, top + 1, 5, 8);
      draw.fillRect(left + 10, top + 1, 5, 8);
      draw.fillRect(left + 2, top + 2, 2, 3);
      draw.fillRect(left + 12, top + 2, 2, 3);
      draw.fillRect(left + 11, top + 20, 4, 4);
      break;
    case 'npc_puddle':
      draw.fillRect(left + 1, top + 3, 5, 5);
      draw.fillRect(left + 10, top + 3, 5, 5);
      draw.fillRect(left + 4, top + 1, 8, 3);
      draw.fillRect(left + 1, top + 18, 14, 3);
      break;
    case 'npc_wisp':
      draw.fillRect(left + 4, top + 1, 8, 4);
      draw.fillRect(left + 1, top + 5, 3, 8);
      draw.fillRect(left + 12, top + 5, 3, 8);
      draw.fillRect(left + 5, top + 20, 2, 4);
      draw.fillRect(left + 9, top + 20, 2, 4);
      break;
    case 'npc_sunny':
      draw.fillRect(left + 5, top - 1, 6, 4);
      draw.fillRect(left + 1, top + 2, 3, 3);
      draw.fillRect(left + 12, top + 2, 3, 3);
      draw.fillRect(left + 2, top + 18, 12, 3);
      break;
    case 'npc_biscuit':
      draw.fillRect(left + 1, top + 1, 5, 7);
      draw.fillRect(left + 10, top + 1, 5, 7);
      draw.fillRect(left + 4, top + 2, 8, 3);
      draw.fillRect(left + 2, top + 18, 3, 3);
      break;
    case 'npc_pebble':
      draw.fillRect(left + 4, top - 1, 8, 4);
      draw.fillRect(left + 1, top + 3, 14, 3);
      draw.fillRect(left + 11, top + 18, 4, 4);
      draw.fillRect(left + 6, top + 19, 3, 3);
      break;
    case 'npc_berry':
      draw.fillRect(left + 2, top + 1, 4, 5);
      draw.fillRect(left + 10, top + 1, 4, 5);
      draw.fillRect(left + 5, top + 19, 6, 4);
      draw.fillRect(left + 10, top + 18, 3, 3);
      break;
    case 'npc_clover':
      draw.fillRect(left + 1, top + 4, 14, 3);
      draw.fillRect(left + 6, top - 2, 4, 4);
      draw.fillRect(left + 12, top + 19, 4, 4);
      draw.fillRect(left + 2, top + 19, 3, 3);
      break;
    case 'npc_miso':
      draw.fillRect(left + 1, top + 2, 4, 4);
      draw.fillRect(left + 11, top + 2, 4, 4);
      draw.fillRect(left + 2, top + 18, 12, 3);
      draw.fillRect(left + 6, top + 18, 3, 3);
      break;
    case 'npc_button':
      draw.fillRect(left + 4, top, 8, 4);
      draw.fillRect(left, top + 7, 3, 6);
      draw.fillRect(left + 13, top + 7, 3, 6);
      draw.fillRect(left + 10, top + 19, 3, 3);
      break;
    case 'npc_sprout':
      draw.fillRect(left + 1, top + 1, 5, 7);
      draw.fillRect(left + 10, top + 1, 5, 7);
      draw.fillRect(left + 4, top + 2, 8, 3);
      draw.fillRect(left + 2, top + 18, 3, 3);
      break;
    case 'npc_bubbles':
      draw.fillRect(left + 4, top - 1, 8, 4);
      draw.fillRect(left + 1, top + 3, 14, 3);
      draw.fillRect(left + 11, top + 18, 4, 4);
      draw.fillRect(left + 6, top + 19, 3, 3);
      break;
    case 'npc_comet':
      draw.fillRect(left + 2, top + 1, 4, 5);
      draw.fillRect(left + 10, top + 1, 4, 5);
      draw.fillRect(left + 5, top + 19, 6, 4);
      draw.fillRect(left + 10, top + 18, 3, 3);
      break;
    case 'npc_maple':
      draw.fillRect(left + 1, top + 4, 14, 3);
      draw.fillRect(left + 6, top - 2, 4, 4);
      draw.fillRect(left + 12, top + 19, 4, 4);
      draw.fillRect(left + 2, top + 19, 3, 3);
      break;
    case 'npc_cocoa':
      draw.fillRect(left + 1, top + 2, 4, 4);
      draw.fillRect(left + 11, top + 2, 4, 4);
      draw.fillRect(left + 2, top + 18, 12, 3);
      draw.fillRect(left + 6, top + 18, 3, 3);
      break;
    case 'npc_daisy':
      draw.fillRect(left + 4, top, 8, 4);
      draw.fillRect(left, top + 7, 3, 6);
      draw.fillRect(left + 13, top + 7, 3, 6);
      draw.fillRect(left + 10, top + 19, 3, 3);
      break;
    case 'npc_socks':
      draw.fillRect(left + 1, top + 1, 5, 7);
      draw.fillRect(left + 10, top + 1, 5, 7);
      draw.fillRect(left + 4, top + 2, 8, 3);
      draw.fillRect(left + 2, top + 18, 3, 3);
      break;
    case 'npc_marsh':
      draw.fillRect(left + 4, top - 1, 8, 4);
      draw.fillRect(left + 1, top + 3, 14, 3);
      draw.fillRect(left + 11, top + 18, 4, 4);
      draw.fillRect(left + 6, top + 19, 3, 3);
      break;
    case 'npc_tinsel':
      draw.fillRect(left + 2, top + 1, 4, 5);
      draw.fillRect(left + 10, top + 1, 4, 5);
      draw.fillRect(left + 5, top + 19, 6, 4);
      draw.fillRect(left + 10, top + 18, 3, 3);
      break;
    case 'npc_ginger':
      draw.fillRect(left + 1, top + 4, 14, 3);
      draw.fillRect(left + 6, top - 2, 4, 4);
      draw.fillRect(left + 12, top + 19, 4, 4);
      draw.fillRect(left + 2, top + 19, 3, 3);
      break;
    case 'npc_peko':
      draw.fillRect(left + 1, top + 2, 4, 4);
      draw.fillRect(left + 11, top + 2, 4, 4);
      draw.fillRect(left + 2, top + 18, 12, 3);
      draw.fillRect(left + 6, top + 18, 3, 3);
      break;
    case 'npc_soda':
      draw.fillRect(left + 4, top, 8, 4);
      draw.fillRect(left, top + 7, 3, 6);
      draw.fillRect(left + 13, top + 7, 3, 6);
      draw.fillRect(left + 10, top + 19, 3, 3);
      break;
    case 'npc_lilac':
      draw.fillRect(left + 1, top + 1, 5, 7);
      draw.fillRect(left + 10, top + 1, 5, 7);
      draw.fillRect(left + 4, top + 2, 8, 3);
      draw.fillRect(left + 2, top + 18, 3, 3);
      break;
    case 'npc_oreo':
      draw.fillRect(left + 4, top - 1, 8, 4);
      draw.fillRect(left + 1, top + 3, 14, 3);
      draw.fillRect(left + 11, top + 18, 4, 4);
      draw.fillRect(left + 6, top + 19, 3, 3);
      break;
    case 'npc_moonie':
      draw.fillRect(left + 2, top + 1, 4, 5);
      draw.fillRect(left + 10, top + 1, 4, 5);
      draw.fillRect(left + 5, top + 19, 6, 4);
      draw.fillRect(left + 10, top + 18, 3, 3);
      break;
    case 'npc_rusty':
      draw.fillRect(left + 1, top + 4, 14, 3);
      draw.fillRect(left + 6, top - 2, 4, 4);
      draw.fillRect(left + 12, top + 19, 4, 4);
      draw.fillRect(left + 2, top + 19, 3, 3);
      break;
    case 'npc_poppy':
      draw.fillRect(left + 1, top + 2, 4, 4);
      draw.fillRect(left + 11, top + 2, 4, 4);
      draw.fillRect(left + 2, top + 18, 12, 3);
      draw.fillRect(left + 6, top + 18, 3, 3);
      break;
    case 'npc_sprinkles':
      draw.fillRect(left + 4, top, 8, 4);
      draw.fillRect(left, top + 7, 3, 6);
      draw.fillRect(left + 13, top + 7, 3, 6);
      draw.fillRect(left + 10, top + 19, 3, 3);
      break;
    case 'npc_kiwi':
      draw.fillRect(left + 1, top + 1, 5, 7);
      draw.fillRect(left + 10, top + 1, 5, 7);
      draw.fillRect(left + 4, top + 2, 8, 3);
      draw.fillRect(left + 2, top + 18, 3, 3);
      break;
    case 'npc_snowdrop':
      draw.fillRect(left + 4, top - 1, 8, 4);
      draw.fillRect(left + 1, top + 3, 14, 3);
      draw.fillRect(left + 11, top + 18, 4, 4);
      draw.fillRect(left + 6, top + 19, 3, 3);
      break;
    case 'npc_taffy':
      draw.fillRect(left + 2, top + 1, 4, 5);
      draw.fillRect(left + 10, top + 1, 4, 5);
      draw.fillRect(left + 5, top + 19, 6, 4);
      draw.fillRect(left + 10, top + 18, 3, 3);
      break;
    case 'npc_rocket':
      draw.fillRect(left + 1, top + 4, 14, 3);
      draw.fillRect(left + 6, top - 2, 4, 4);
      draw.fillRect(left + 12, top + 19, 4, 4);
      draw.fillRect(left + 2, top + 19, 3, 3);
      break;
    case 'npc_mint':
      draw.fillRect(left + 1, top + 2, 4, 4);
      draw.fillRect(left + 11, top + 2, 4, 4);
      draw.fillRect(left + 2, top + 18, 12, 3);
      draw.fillRect(left + 6, top + 18, 3, 3);
      break;
    case 'npc_doodle':
      draw.fillRect(left + 4, top, 8, 4);
      draw.fillRect(left, top + 7, 3, 6);
      draw.fillRect(left + 13, top + 7, 3, 6);
      draw.fillRect(left + 10, top + 19, 3, 3);
      break;
    case 'npc_pancake':
      draw.fillRect(left + 1, top + 1, 5, 7);
      draw.fillRect(left + 10, top + 1, 5, 7);
      draw.fillRect(left + 4, top + 2, 8, 3);
      draw.fillRect(left + 2, top + 18, 3, 3);
      break;
    case 'npc_ripple':
      draw.fillRect(left + 4, top - 1, 8, 4);
      draw.fillRect(left + 1, top + 3, 14, 3);
      draw.fillRect(left + 11, top + 18, 4, 4);
      draw.fillRect(left + 6, top + 19, 3, 3);
      break;
    case 'npc_fable':
      draw.fillRect(left + 2, top + 1, 4, 5);
      draw.fillRect(left + 10, top + 1, 4, 5);
      draw.fillRect(left + 5, top + 19, 6, 4);
      draw.fillRect(left + 10, top + 18, 3, 3);
      break;
    case 'npc_coral':
      draw.fillRect(left + 1, top + 4, 14, 3);
      draw.fillRect(left + 6, top - 2, 4, 4);
      draw.fillRect(left + 12, top + 19, 4, 4);
      draw.fillRect(left + 2, top + 19, 3, 3);
      break;
    case 'npc_waffle':
      draw.fillRect(left + 1, top + 2, 4, 4);
      draw.fillRect(left + 11, top + 2, 4, 4);
      draw.fillRect(left + 2, top + 18, 12, 3);
      draw.fillRect(left + 6, top + 18, 3, 3);
      break;
    case 'npc_finch':
      draw.fillRect(left + 4, top, 8, 4);
      draw.fillRect(left, top + 7, 3, 6);
      draw.fillRect(left + 13, top + 7, 3, 6);
      draw.fillRect(left + 10, top + 19, 3, 3);
      break;
    case 'npc_ember':
      draw.fillRect(left + 1, top + 1, 5, 7);
      draw.fillRect(left + 10, top + 1, 5, 7);
      draw.fillRect(left + 4, top + 2, 8, 3);
      draw.fillRect(left + 2, top + 18, 3, 3);
      break;
    case 'npc_mallow':
      draw.fillRect(left + 4, top - 1, 8, 4);
      draw.fillRect(left + 1, top + 3, 14, 3);
      draw.fillRect(left + 11, top + 18, 4, 4);
      draw.fillRect(left + 6, top + 19, 3, 3);
      break;
    case 'npc_sushi':
      draw.fillRect(left + 2, top + 1, 4, 5);
      draw.fillRect(left + 10, top + 1, 4, 5);
      draw.fillRect(left + 5, top + 19, 6, 4);
      draw.fillRect(left + 10, top + 18, 3, 3);
      break;
    case 'npc_tulip':
      draw.fillRect(left + 1, top + 4, 14, 3);
      draw.fillRect(left + 6, top - 2, 4, 4);
      draw.fillRect(left + 12, top + 19, 4, 4);
      draw.fillRect(left + 2, top + 19, 3, 3);
      break;
    case 'npc_zuzu':
      draw.fillRect(left + 1, top + 2, 4, 4);
      draw.fillRect(left + 11, top + 2, 4, 4);
      draw.fillRect(left + 2, top + 18, 12, 3);
      draw.fillRect(left + 6, top + 18, 3, 3);
      break;
    case 'npc_bean':
      draw.fillRect(left + 4, top, 8, 4);
      draw.fillRect(left, top + 7, 3, 6);
      draw.fillRect(left + 13, top + 7, 3, 6);
      draw.fillRect(left + 10, top + 19, 3, 3);
      break;
    case 'npc_captain':
      draw.fillRect(left + 1, top + 1, 5, 7);
      draw.fillRect(left + 10, top + 1, 5, 7);
      draw.fillRect(left + 4, top + 2, 8, 3);
      draw.fillRect(left + 2, top + 18, 3, 3);
      break;
    case 'npc_locket':
      draw.fillRect(left + 4, top - 1, 8, 4);
      draw.fillRect(left + 1, top + 3, 14, 3);
      draw.fillRect(left + 11, top + 18, 4, 4);
      draw.fillRect(left + 6, top + 19, 3, 3);
      break;
    case 'npc_fizz':
      draw.fillRect(left + 2, top + 1, 4, 5);
      draw.fillRect(left + 10, top + 1, 4, 5);
      draw.fillRect(left + 5, top + 19, 6, 4);
      draw.fillRect(left + 10, top + 18, 3, 3);
      break;
    case 'npc_sable':
      draw.fillRect(left + 1, top + 4, 14, 3);
      draw.fillRect(left + 6, top - 2, 4, 4);
      draw.fillRect(left + 12, top + 19, 4, 4);
      draw.fillRect(left + 2, top + 19, 3, 3);
      break;
    case 'npc_momo':
      draw.fillRect(left + 1, top + 1, 4, 7);
      draw.fillRect(left + 11, top + 1, 4, 7);
      draw.fillRect(left + 14, top + 20, 5, 4);
      draw.fillRect(left + 16, top + 18, 3, 3);
      draw.fillRect(left + 2, top + 18, 3, 3);
      break;
    case 'npc_peep':
      draw.fillRect(left + 6, top - 3, 4, 4);
      draw.fillRect(left + 13, top + 12, 4, 3);
      draw.fillRect(left + 1, top + 14, 4, 4);
      draw.fillRect(left + 5, top + 19, 7, 3);
      break;
    case 'npc_acorn':
      draw.fillRect(left + 1, top + 3, 3, 4);
      draw.fillRect(left + 4, top, 3, 4);
      draw.fillRect(left + 8, top - 1, 3, 4);
      draw.fillRect(left + 12, top + 2, 3, 4);
      draw.fillRect(left + 1, top + 18, 4, 4);
      break;
    case 'npc_moth':
      draw.fillRect(left - 5, top + 8, 6, 9);
      draw.fillRect(left + 15, top + 8, 6, 9);
      draw.fillRect(left - 3, top + 5, 4, 5);
      draw.fillRect(left + 15, top + 5, 4, 5);
      draw.fillRect(left + 4, top - 2, 2, 5);
      draw.fillRect(left + 10, top - 2, 2, 5);
      break;
    case 'npc_bloop':
      draw.fillRect(left - 3, top + 8, 4, 3);
      draw.fillRect(left - 4, top + 12, 4, 3);
      draw.fillRect(left + 15, top + 8, 4, 3);
      draw.fillRect(left + 16, top + 12, 4, 3);
      draw.fillRect(left + 7, top + 17, 3, 2);
      break;
    case 'npc_kumo':
      draw.fillRect(left + 1, top + 1, 4, 7);
      draw.fillRect(left + 11, top + 1, 4, 7);
      draw.fillRect(left + 3, top + 12, 10, 3);
      draw.fillRect(left + 14, top + 20, 5, 4);
      draw.fillRect(left + 16, top + 22, 3, 3);
      break;
  }
  // Outfit silhouette pass: the 64 residents now use several garment structures,
  // not only different colors painted onto one identical jacket.
  switch (outfitStyle) {
    case 0: // Long coat with split tails.
      draw.fillStyle(outfitShade, 1);
      draw.fillRect(left + 5, top + 31, 4, 10);
      draw.fillRect(left + 19, top + 31, 4, 10);
      draw.fillStyle(p.outfit, 1);
      draw.fillRect(left + 7, top + 30, 14, 8);
      draw.fillStyle(p.trim, 1);
      draw.fillRect(left + 8, top + 39, 3, 2);
      draw.fillRect(left + 17, top + 39, 3, 2);
      break;
    case 1: // Scarf and short mantle.
      draw.fillStyle(p.accent, 1);
      draw.fillRect(left + 7, top + 26, 14, 3);
      draw.fillRect(left + 17, top + 27, 4, 8);
      draw.fillStyle(p.trim, 1);
      draw.fillRect(left + 9, top + 28, 10, 1);
      break;
    case 2: // Cape with broad shoulder silhouette.
      draw.fillStyle(outline, 1);
      draw.fillRect(left + 3, top + 28, 22, 5);
      draw.fillStyle(p.outfit, 1);
      draw.fillRect(left + 4, top + 29, 20, 8);
      draw.fillStyle(outfitShade, 1);
      draw.fillRect(left + 5, top + 36, 18, 3);
      draw.fillStyle(p.trim, 1);
      draw.fillRect(left + 12, top + 30, 4, 2);
      break;
    case 3: // Baker / craft apron.
      draw.fillStyle(p.trim, 1);
      draw.fillRect(left + 9, top + 29, 10, 10);
      draw.fillStyle(p.outfit, 1);
      draw.fillRect(left + 10, top + 31, 8, 6);
      draw.fillStyle(outfitShade, 1);
      draw.fillRect(left + 10, top + 37, 8, 1);
      break;
    case 4: // Flared dress with a pleated hem.
      draw.fillStyle(outline, 1);
      draw.fillRect(left + 6, top + 35, 16, 6);
      draw.fillStyle(p.outfit, 1);
      draw.fillRect(left + 5, top + 35, 18, 5);
      draw.fillStyle(p.trim, 1);
      draw.fillRect(left + 6, top + 39, 16, 1);
      draw.fillRect(left + 9, top + 36, 1, 3);
      draw.fillRect(left + 17, top + 36, 1, 3);
      break;
    case 5: // Hooded jacket with a visible hood rim.
      draw.fillStyle(outline, 1);
      draw.fillRect(left + 6, top + 25, 16, 5);
      draw.fillStyle(p.outfit, 1);
      draw.fillRect(left + 8, top + 26, 12, 4);
      draw.fillStyle(p.trim, 1);
      draw.fillRect(left + 10, top + 29, 8, 1);
      break;
    case 6: // Explorer harness and satchel.
      draw.fillStyle(p.trim, 1);
      draw.fillRect(left + 8, top + 28, 2, 9);
      draw.fillRect(left + 10, top + 28, 2, 2);
      draw.fillStyle(outfitShade, 1);
      draw.fillRect(left + 19, top + 34, 5, 5);
      draw.fillStyle(p.accent, 1);
      draw.fillRect(left + 20, top + 35, 3, 2);
      break;
    default: // Tailored vest and raised collar.
      draw.fillStyle(outline, 1);
      draw.fillRect(left + 9, top + 27, 10, 3);
      draw.fillStyle(p.trim, 1);
      draw.fillRect(left + 10, top + 28, 2, 3);
      draw.fillRect(left + 16, top + 28, 2, 3);
      draw.fillStyle(outfitShade, 1);
      draw.fillRect(left + 8, top + 31, 2, 7);
      draw.fillRect(left + 18, top + 31, 2, 7);
      break;
  }

  // Fine-detail pass: one-pixel highlights remain crisp on the larger 56×88 sprite.
  // These are intentionally much smaller than the base silhouette clusters.
  fine.fillStyle(hairLight, 0.96);
  fine.fillRect(left + 7, top + 6, 1, 4);
  fine.fillRect(left + 11, top + 7, 1, 3);
  fine.fillRect(left + 16, top + 6, 1, 2);
  fine.fillRect(left + 20, top + 8, 1, 3);
  fine.fillStyle(hairShade, 0.9);
  fine.fillRect(left + 4, top + 12, 1, 6);
  fine.fillRect(left + 23, top + 11, 1, 7);

  // Eye glints, lash edges and blush accents keep the face readable at game zoom.
  fine.fillStyle(0xffffff, 1);
  fine.fillRect(left + 8, top + 15, 1, 2);
  fine.fillRect(left + 17, top + 15, 1, 2);
  fine.fillStyle(p.accent, 1);
  fine.fillRect(left + 10, top + 17, 1, 1);
  fine.fillRect(left + 19, top + 17, 1, 1);
  fine.fillStyle(0xe995a2, 0.88);
  fine.fillRect(left + 5, top + 20, 2, 1);
  fine.fillRect(left + 21, top + 20, 2, 1);

  // Tailored details: collar, jacket seams, fasteners, cuffs and shoe highlights.
  fine.fillStyle(p.trim, 0.98);
  fine.fillRect(left + 10, top + 28, 1, 3);
  fine.fillRect(left + 17, top + 28, 1, 3);
  fine.fillRect(left + 13, top + 30, 2, 1);
  fine.fillRect(left + 13, top + 33, 1, 1);
  fine.fillRect(left + 13, top + 36, 1, 1);
  fine.fillRect(left + 5, top + 31, 2, 1);
  fine.fillRect(left + 21, top + 31, 2, 1);
  fine.fillStyle(outfitShade, 0.95);
  fine.fillRect(left + 8, top + 32, 1, 4);
  fine.fillRect(left + 19, top + 32, 1, 4);
  fine.fillRect(left + 9, top + 38, 3, 1);
  fine.fillRect(left + 16, top + 38, 3, 1);
  fine.fillStyle(0xf3e4c6, 0.9);
  fine.fillRect(left + 7, top + 40, 2, 1);
  fine.fillRect(left + 19, top + 40, 2, 1);

  // Eight small accessory motifs provide extra silhouette cues beyond palette swaps.
  fine.fillStyle(p.accent, 1);
  switch (hash % 8) {
    case 0:
      fine.fillRect(left + 3, top + 7, 4, 1);
      fine.fillRect(left + 5, top + 5, 1, 4);
      break;
    case 1:
      fine.fillRect(left + 20, top + 5, 3, 1);
      fine.fillRect(left + 21, top + 4, 1, 3);
      fine.fillRect(left + 22, top + 6, 2, 1);
      break;
    case 2:
      fine.fillRect(left + 2, top + 9, 2, 3);
      fine.fillRect(left + 1, top + 10, 4, 1);
      break;
    case 3:
      fine.fillRect(left + 6, top + 3, 1, 3);
      fine.fillRect(left + 8, top + 3, 1, 3);
      fine.fillRect(left + 6, top + 2, 3, 1);
      break;
    case 4:
      fine.fillRect(left + 19, top + 8, 3, 1);
      fine.fillRect(left + 20, top + 7, 1, 3);
      break;
    case 5:
      fine.fillRect(left + 8, top + 2, 1, 2);
      fine.fillRect(left + 11, top + 2, 1, 2);
      fine.fillRect(left + 8, top + 1, 4, 1);
      break;
    case 6:
      fine.fillRect(left + 12, top + 27, 3, 2);
      fine.fillRect(left + 13, top + 26, 1, 4);
      break;
    default:
      fine.fillRect(left + 20, top + 29, 3, 2);
      fine.fillRect(left + 21, top + 28, 1, 4);
      break;
  }

  // Rear and profile facings use the same authored character identity, but
  // change the visible planes so the player is not always looking at the camera.
  const backFacing = facing === 'up' || facing === 'up-left' || facing === 'up-right';
  const sideFacing = facing === 'left' || facing === 'right' ||
    facing === 'down-left' || facing === 'down-right';
  if (backFacing) {
    draw.fillStyle(hairShade, 1);
    draw.fillRect(left + 3, top + 7, 22, 16);
    draw.fillStyle(p.hair, 1);
    draw.fillRect(left + 5, top + 8, 18, 13);
    draw.fillRect(left + 4, top + 14, 20, 7);
    draw.fillStyle(hairLight, 1);
    draw.fillRect(left + 7, top + 9, 4, 2);
    draw.fillRect(left + 14, top + 11, 5, 2);
    draw.fillRect(left + 10, top + 16, 3, 2);
    draw.fillStyle(p.outfit, 1);
    draw.fillRect(left + 7, top + 28, 14, 9);
    draw.fillStyle(outfitShade, 1);
    draw.fillRect(left + 8, top + 35, 12, 2);
    fine.fillStyle(p.trim, 0.9);
    fine.fillRect(left + 13, top + 29, 1, 8);
  } else if (sideFacing) {
    // Keep the back-side hair mass on the side opposite the viewing direction.
    const farSideX = left + 3;
    draw.fillStyle(hairShade, 1);
    draw.fillRect(farSideX, top + 11, 8, 13);
    draw.fillStyle(p.hair, 1);
    draw.fillRect(farSideX + 1, top + 13, 6, 9);
    draw.fillStyle(hairLight, 0.95);
    draw.fillRect(farSideX + 2, top + 14, 2, 3);

    if (facing === 'left' || facing === 'right') {
      // A true profile keeps only the near eye; covering the far eye avoids
      // the front-facing "two eyes + a nose" look during horizontal movement.
      draw.fillStyle(skinShade, 1);
      draw.fillRect(left + 5, top + 13, 8, 8);
      draw.fillStyle(p.skin, 1);
      draw.fillRect(left + 6, top + 14, 6, 5);
      draw.fillStyle(p.skin, 1);
      draw.fillRect(left + 19, top + 17, 5, 3);
      const profileNoseX = left + 23;
      fine.fillStyle(outline, 1);
      fine.fillRect(profileNoseX, top + 18, 1, 2);
      fine.fillStyle(0xe995a2, 0.82);
      fine.fillRect(profileNoseX, top + 20, 2, 1);
      fine.fillStyle(0x985b68, 1);
      fine.fillRect(left + 17, top + 21, 2, 1);
    } else {
      // Diagonal front-quarter poses retain both eyes but add cheek-side depth.
      fine.fillStyle(skinShade, 0.9);
      fine.fillRect(left + 4, top + 18, 2, 3);
      fine.fillStyle(p.skin, 1);
      fine.fillRect(left + 21, top + 19, 2, 2);
      fine.fillStyle(0xe995a2, 0.82);
      fine.fillRect(left + 20, top + 20, 2, 1);
    }
  }

  // Astral Bloom identity pass: a second layer of small, readable model parts.
  // Each resident gets a deterministic accessory silhouette and a separate outfit
  // signature, so the 64-person cast is not reduced to palette swaps.
  const modelVariant = (hash >>> 8) % 16;
  const trimVariant = (hash >>> 16) % 8;
  draw.fillStyle(outline, 1);
  switch (modelVariant) {
    case 0: // Star-shaped hair pin.
      draw.fillRect(left + 2, top + 5, 5, 2); draw.fillRect(left + 4, top + 3, 2, 6);
      draw.fillStyle(p.accent, 1); draw.fillRect(left + 3, top + 4, 3, 3); break;
    case 1: // Double ribbon tails.
      draw.fillRect(left + 1, top + 7, 3, 5); draw.fillRect(left + 23, top + 7, 3, 5);
      draw.fillStyle(p.accent, 1); draw.fillRect(left, top + 11, 4, 2); draw.fillRect(left + 23, top + 11, 4, 2); break;
    case 2: // Round spectacles with a tiny bridge.
      draw.fillRect(left + 6, top + 14, 7, 5); draw.fillRect(left + 15, top + 14, 7, 5);
      draw.fillStyle(p.trim, 1); draw.fillRect(left + 7, top + 15, 5, 3); draw.fillRect(left + 16, top + 15, 5, 3);
      draw.fillStyle(outline, 1); draw.fillRect(left + 13, top + 16, 2, 1); break;
    case 3: // Soft headphones.
      draw.fillRect(left + 3, top + 8, 3, 10); draw.fillRect(left + 22, top + 8, 3, 10);
      draw.fillRect(left + 6, top + 4, 16, 2); draw.fillStyle(p.accent, 1);
      draw.fillRect(left + 3, top + 13, 3, 3); draw.fillRect(left + 22, top + 13, 3, 3); break;
    case 4: // Tall fox-like ear silhouette.
      draw.fillRect(left + 3, top - 3, 5, 10); draw.fillRect(left + 19, top - 3, 5, 10);
      draw.fillStyle(p.accent, 1); draw.fillRect(left + 5, top, 1, 4); draw.fillRect(left + 21, top, 1, 4); break;
    case 5: // Rounded animal ears.
      draw.fillRect(left + 1, top + 3, 7, 6); draw.fillRect(left + 19, top + 3, 7, 6);
      draw.fillStyle(p.accent, 1); draw.fillRect(left + 3, top + 5, 3, 2); draw.fillRect(left + 21, top + 5, 3, 2); break;
    case 6: // Flower crown.
      draw.fillRect(left + 5, top + 1, 18, 2); draw.fillStyle(p.accent, 1);
      draw.fillRect(left + 6, top, 3, 3); draw.fillRect(left + 13, top - 1, 3, 3); draw.fillRect(left + 20, top, 3, 3); break;
    case 7: // Tiny antenna and crystal.
      draw.fillRect(left + 13, top - 4, 2, 6); draw.fillStyle(p.accent, 1);
      draw.fillRect(left + 11, top - 6, 6, 3); draw.fillRect(left + 13, top - 8, 2, 2); break;
    case 8: // Side cap / beret badge.
      draw.fillRect(left + 2, top + 1, 10, 4); draw.fillRect(left + 1, top + 4, 12, 2);
      draw.fillStyle(p.accent, 1); draw.fillRect(left + 8, top + 1, 3, 3); break;
    case 9: // Small halo-like astral ring.
      draw.fillRect(left + 8, top - 4, 12, 1); draw.fillRect(left + 6, top - 3, 2, 1); draw.fillRect(left + 20, top - 3, 2, 1);
      draw.fillStyle(p.accent, 1); draw.fillRect(left + 13, top - 5, 2, 2); break;
    case 10: // Curved horn pair.
      draw.fillRect(left + 4, top - 2, 3, 6); draw.fillRect(left + 19, top - 2, 3, 6);
      draw.fillStyle(p.trim, 1); draw.fillRect(left + 5, top - 3, 2, 2); draw.fillRect(left + 20, top - 3, 2, 2); break;
    case 11: // Side braid beads.
      draw.fillRect(left + 23, top + 15, 3, 13); draw.fillStyle(p.accent, 1);
      draw.fillRect(left + 24, top + 17, 2, 2); draw.fillRect(left + 24, top + 22, 2, 2); draw.fillRect(left + 24, top + 27, 2, 2); break;
    case 12: // Feather ornament.
      draw.fillRect(left + 19, top - 3, 3, 9); draw.fillRect(left + 21, top - 1, 3, 5);
      draw.fillStyle(p.accent, 1); draw.fillRect(left + 20, top - 2, 2, 5); break;
    case 13: // Goggles resting above the fringe.
      draw.fillRect(left + 5, top + 4, 7, 4); draw.fillRect(left + 16, top + 4, 7, 4);
      draw.fillStyle(p.trim, 1); draw.fillRect(left + 7, top + 5, 3, 2); draw.fillRect(left + 18, top + 5, 3, 2); break;
    case 14: // Double hair clips.
      draw.fillRect(left + 3, top + 8, 5, 1); draw.fillRect(left + 4, top + 10, 5, 1);
      draw.fillStyle(p.accent, 1); draw.fillRect(left + 4, top + 7, 2, 1); draw.fillRect(left + 5, top + 9, 2, 1); break;
    default: // Small crown comb.
      draw.fillRect(left + 8, top - 1, 12, 2); draw.fillRect(left + 9, top - 3, 2, 3);
      draw.fillRect(left + 13, top - 4, 2, 4); draw.fillRect(left + 17, top - 3, 2, 3);
      draw.fillStyle(p.accent, 1); draw.fillRect(left + 13, top - 2, 2, 2); break;
  }

  // A separate costume signature adds a visible focal point to every model.
  draw.fillStyle(p.trim, 1);
  switch (trimVariant) {
    case 0: // Gem brooch and split sash.
      draw.fillRect(left + 12, top + 29, 4, 4); draw.fillStyle(p.accent, 1);
      draw.fillRect(left + 13, top + 30, 2, 2); draw.fillStyle(p.trim, 1); draw.fillRect(left + 17, top + 32, 2, 6); break;
    case 1: // Cross-body messenger strap.
      draw.fillRect(left + 8, top + 28, 2, 10); draw.fillRect(left + 8, top + 36, 12, 2); break;
    case 2: // Shoulder mantle clasp.
      draw.fillRect(left + 5, top + 28, 7, 2); draw.fillRect(left + 18, top + 28, 7, 2);
      draw.fillStyle(p.accent, 1); draw.fillRect(left + 13, top + 28, 2, 3); break;
    case 3: // Utility belt and side pouch.
      draw.fillRect(left + 7, top + 36, 15, 2); draw.fillRect(left + 20, top + 34, 4, 5);
      draw.fillStyle(p.accent, 1); draw.fillRect(left + 21, top + 35, 2, 2); break;
    case 4: // Double boot cuffs.
      draw.fillRect(left + 6, top + 40, 7, 1); draw.fillRect(left + 17, top + 40, 7, 1); break;
    case 5: // Decorative sleeve piping.
      draw.fillRect(left + 4, top + 31, 2, 5); draw.fillRect(left + 22, top + 31, 2, 5); break;
    case 6: // Layered waist sash.
      draw.fillRect(left + 7, top + 35, 15, 2); draw.fillStyle(p.accent, 1); draw.fillRect(left + 17, top + 35, 3, 3); break;
    default: // Back-mounted rolled blanket / travel pack.
      draw.fillRect(left + 20, top + 29, 5, 8); draw.fillStyle(p.accent, 1);
      draw.fillRect(left + 21, top + 31, 3, 2); draw.fillStyle(p.trim, 1); draw.fillRect(left + 22, top + 28, 2, 2); break;
  }

  // Four distinct footfall poses keep the walk loop from alternating only
  // between two repeated silhouettes.
  if (walkFrame > 0) {
    const phase = (walkFrame - 1) % 4;
    draw.fillStyle(outline, 1);
    if (phase === 0) {
      draw.fillRect(left + 6, top + 39, 7, 4);
      draw.fillRect(left + 17, top + 37, 5, 4);
      draw.fillStyle(0x4a4056, 1);
      draw.fillRect(left + 5, top + 42, 8, 2);
      draw.fillRect(left + 17, top + 40, 6, 2);
    } else if (phase === 1) {
      draw.fillRect(left + 7, top + 38, 6, 4);
      draw.fillRect(left + 16, top + 38, 6, 3);
      draw.fillStyle(0x4a4056, 1);
      draw.fillRect(left + 6, top + 41, 7, 2);
      draw.fillRect(left + 16, top + 40, 7, 2);
    } else if (phase === 2) {
      draw.fillRect(left + 8, top + 37, 5, 4);
      draw.fillRect(left + 15, top + 39, 7, 4);
      draw.fillStyle(0x4a4056, 1);
      draw.fillRect(left + 7, top + 40, 6, 2);
      draw.fillRect(left + 15, top + 42, 8, 2);
    } else {
      draw.fillRect(left + 6, top + 38, 6, 3);
      draw.fillRect(left + 16, top + 39, 7, 4);
      draw.fillStyle(0x4a4056, 1);
      draw.fillRect(left + 5, top + 40, 7, 2);
      draw.fillRect(left + 16, top + 42, 8, 2);
    }
  }
}
