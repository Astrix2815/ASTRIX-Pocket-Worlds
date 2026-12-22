import { WORLD_CHARACTERS } from './world-characters';

export interface StoryChapter {
  title: string;
  text: string;
}

export interface StoryChoice {
  label: string;
  response: string;
}

export interface CrossGameStory {
  id: string;
  game: string;
  character: string;
  subtitle: string;
  spoilerLevel: 'low' | 'medium';
  chapters: readonly StoryChapter[];
  question: string;
  choices: readonly [StoryChoice, StoryChoice];
  sourceLabel: string;
  sourceUrl: string;
}

export const STORYBOOK_STORAGE_KEY = 'astrix-pocket-worlds:storybook:v1';
export const STORYBOOK_SCHEMA_VERSION = 1 as const;
const MAX_COMPLETED_STORIES = 500;

export interface StorybookProgress {
  schemaVersion: typeof STORYBOOK_SCHEMA_VERSION;
  completedStoryIds: string[];
  storiesHeard: number;
}

export const CROSS_GAME_STORIES: readonly CrossGameStory[] = [
  {
    id: 'genshin-zhongli',
    game: 'Genshin Impact',
    character: 'Zhongli',
    subtitle: 'A gentleman who remembers the world, but not his wallet',
    spoilerLevel: 'low',
    chapters: [
      { title: 'The consultant with old eyes', text: 'In Liyue, there is a consultant whose knowledge seems to stretch far beyond the shelves of any library. He can explain a custom, a ceremony, or the meaning behind an old stone carving with calm precision. People come to him because he treats history as something worth listening to.' },
      { title: 'A small modern difficulty', text: 'Yet this learned gentleman has one surprisingly ordinary weakness: he is not always prepared to pay for the things he enjoys. A fine meal, a beautiful object, or an interesting outing can all become someone else’s bill. The storyteller suspects that remembering every old contract is easier than remembering to bring a purse.' },
      { title: 'What the stones keep', text: 'Zhongli reminds us that a city is more than its buildings. It is made of promises, shared customs, and the memories people choose to carry. Even when a grand age changes, the meaning of a promise can remain.' }
    ],
    question: 'What would you ask this old-fashioned consultant?',
    choices: [
      { label: 'Ask about an old memory', response: 'Fable smiles: “Then ask with patience. Some memories are heavy, and the kindest listener does not hurry them.”' },
      { label: 'Ask about a good meal', response: 'Fable chuckles: “A very practical question. Just make sure someone remembers the bill this time.”' }
    ],
    sourceLabel: 'Official Genshin Impact character introduction',
    sourceUrl: 'https://genshin.hoyoverse.com/en/news/detail/103774'
  },
  {
    id: 'genshin-nahida',
    game: 'Genshin Impact',
    character: 'Nahida',
    subtitle: 'A little god who first learned the world through dreams',
    spoilerLevel: 'medium',
    chapters: [
      { title: 'A world beyond the window', text: 'Imagine having a thousand questions about the world, but being unable to walk through its streets. Nahida spent a long time secluded within the Sanctuary of Surasthana. Much of what she knew came through dreams, knowledge, and the lives of people beyond her reach.' },
      { title: 'Learning by listening', text: 'A dream can show a place, but listening to someone describe their ordinary day can reveal something a dream cannot: what matters to them. Curiosity became a bridge between Nahida and the people she wished to understand.' },
      { title: 'The smallest questions', text: 'The storyteller thinks Nahida’s tale is a reminder that wisdom is not only about knowing grand answers. Sometimes it begins with a gentle question, a patient listener, and the courage to learn from another person.' }
    ],
    question: 'Which lesson should the storyteller keep from Nahida’s tale?',
    choices: [
      { label: 'Stay curious', response: '“Good,” says Fable. “Curiosity opens doors that strength alone cannot move.”' },
      { label: 'Listen carefully', response: '“An excellent choice. A person often tells you what matters most when you give them room to speak.”' }
    ],
    sourceLabel: 'Official Genshin Impact update details',
    sourceUrl: 'https://www.hoyolab.com/article/13287665/'
  },
  {
    id: 'hsr-march-7th',
    game: 'Honkai: Star Rail',
    character: 'March 7th',
    subtitle: 'The girl who turned a missing past into a reason to explore',
    spoilerLevel: 'low',
    chapters: [
      { title: 'Awakening in the ice', text: 'The Astral Express crew found a girl drifting inside eternal ice. When she woke, her memories of the life before that moment were gone. She chose a new name from the date that marked her rescue: March 7th.' },
      { title: 'A camera full of tomorrows', text: 'A missing past could have made every new day feel like a reminder of loss. Instead, March began collecting moments. She takes photographs as if each one might someday help her understand where she came from, but she also keeps them because the journey itself deserves to be remembered.' },
      { title: 'A name made by choosing', text: 'March’s story is not only about what she cannot remember. It is also about the friends she travels with and the person she keeps choosing to become. The storyteller closes the book: “A beginning can be real, even when the chapter before it is missing.”' }
    ],
    question: 'What should March keep in her next photo album?',
    choices: [
      { label: 'A silly group photo', response: 'Fable nods. “The ridiculous pictures are often the ones friends treasure longest.”' },
      { label: 'A quiet view from the train', response: '“A beautiful choice. Sometimes a place becomes home because of the people beside the window.”' }
    ],
    sourceLabel: 'HoYoWiki character profile',
    sourceUrl: 'https://wiki.hoyolab.com/pc/hsr/entry/7?crawler=Googlebot&lang='
  },
  {
    id: 'hsr-dan-heng',
    game: 'Honkai: Star Rail',
    character: 'Dan Heng',
    subtitle: 'A traveler learning that a past is not the whole of a person',
    spoilerLevel: 'medium',
    chapters: [
      { title: 'The quiet archivist', text: 'Among the Nameless is a reserved young man who often prefers records and quiet observation to long explanations. Dan Heng travels with the Astral Express, carrying responsibilities that are not always visible to the people who meet him.' },
      { title: 'A name and a legacy', text: 'His story becomes complicated by a past life and the legacy attached to it. Power, history, and other people’s expectations can all try to define someone before that person has a chance to speak for himself.' },
      { title: 'Choosing the next page', text: 'The storyteller pauses here. Dan Heng’s journey asks a difficult question: if the past leaves a shadow, must the future stand inside it? A person can acknowledge what came before without surrendering every choice that comes after.' }
    ],
    question: 'What is the fairest way to judge someone with a complicated past?',
    choices: [
      { label: 'By the choices they make now', response: '“That is a thoughtful answer,” Fable says. “A person should have room to write beyond the first page.”' },
      { label: 'By hearing the whole story', response: '“Yes. Context does not erase responsibility, but it can help us understand what a person is carrying.”' }
    ],
    sourceLabel: 'Official Honkai: Star Rail character profile',
    sourceUrl: 'https://hsr.hoyoverse.com/en-us/character?charIndex=6&worldIndex=7'
  },
  {
    id: 'zzz-anby',
    game: 'Zenless Zone Zero',
    character: 'Anby Demara',
    subtitle: 'A quiet film lover with a past she rarely discusses',
    spoilerLevel: 'low',
    chapters: [
      { title: 'A calm face in a noisy city', text: 'New Eridu is full of noise, danger, and people trying to make a living. Anby moves through it with a calm manner and remarkable discipline. She rarely talks about her earlier life, which leaves more questions than answers.' },
      { title: 'A place among the Cunning Hares', text: 'Nicole brought Anby into the Cunning Hares. The group may be messy, short on money, and surrounded by trouble, but it becomes a place where Anby can belong. Her love of movies adds a curious twist: she sometimes treats the logic of a film as if it were a guide to ordinary life.' },
      { title: 'The quiet kind of trust', text: 'Fable thinks Anby’s story is about the small things that make a team feel like home: someone saving you a place, sharing a meal, or explaining a joke without making you feel foolish. Not every important bond needs a dramatic speech.' }
    ],
    question: 'Which movie would you recommend to Anby?',
    choices: [
      { label: 'A silly comedy', response: 'Fable laughs. “She may analyze every joke like a tactical maneuver. That could make it even funnier.”' },
      { label: 'A warm friendship story', response: '“A fine choice. She might remember the quiet scenes long after the ending.”' }
    ],
    sourceLabel: 'Official Zenless Zone Zero character profile',
    sourceUrl: 'https://zenless.hoyoverse.com/en-us/character'
  },
  {
    id: 'zzz-nicole',
    game: 'Zenless Zone Zero',
    character: 'Nicole Demara',
    subtitle: 'A clever fixer whose biggest enemy may be her own budget',
    spoilerLevel: 'low',
    chapters: [
      { title: 'The leader with a plan', text: 'Nicole leads the Cunning Hares, an odd-job agency that takes on commissions connected to Hollows. She knows how to negotiate, improvise, and find a way through a difficult situation when a straightforward route is unavailable.' },
      { title: 'The problem with money', text: 'There is one detail her clever plans do not always solve: the agency’s finances. Nicole loves money, but managing it is another matter. Debts and expenses keep the Cunning Hares close to trouble, even when a job goes well.' },
      { title: 'A team is worth more', text: 'The storyteller suspects that Nicole’s best skill is not bargaining. It is keeping a group together through one more strange job. A perfect plan can fail; a stubborn team that trusts one another can still find a way home.' }
    ],
    question: 'What should the Cunning Hares do with an unexpected reward?',
    choices: [
      { label: 'Save most of it', response: '“Sensible,” Fable says. “Though I suspect Nicole would call that a very boring adventure.”' },
      { label: 'Treat the whole team', response: '“A generous idea. Just keep one coin aside for tomorrow’s rent.”' }
    ],
    sourceLabel: 'Official Zenless Zone Zero character profile',
    sourceUrl: 'https://zenless.hoyoverse.com/en-us/character'
  },
  {
    id: 'wuwa-jiyan',
    game: 'Wuthering Waves',
    character: 'Jiyan',
    subtitle: 'A healer by upbringing who took up arms to protect others',
    spoilerLevel: 'low',
    chapters: [
      { title: 'The path before the uniform', text: 'Jiyan was born into a family devoted to medicine. Care, attention, and the work of helping others shaped his early path before the world demanded something different of him.' },
      { title: 'The Midnight Rangers', text: 'As danger from Tacet Discords pressed closer, Jiyan left the role he had been prepared for and became a soldier. He rose to lead the Midnight Rangers in Jinzhou, carrying both resolve and the weight of protecting people who depend on him.' },
      { title: 'The heart of a protector', text: 'Fable closes the page without calling battle glorious. A protector is not defined only by strength, but by what they are trying to keep safe. Sometimes the heart of a healer remains, even after the hands learn to hold a weapon.' }
    ],
    question: 'What should a leader remember on a difficult day?',
    choices: [
      { label: 'The people behind the orders', response: '“Exactly,” says Fable. “Every plan is meant to protect someone, not merely to look clever.”' },
      { label: 'The reason they began', response: '“A good compass. Remembering the reason can help a tired person choose the next step.”' }
    ],
    sourceLabel: 'Official Wuthering Waves profile reveal',
    sourceUrl: 'https://wutheringwaves.kurogames.com/en/main/news/detail/795'
  },
  {
    id: 'endfield-perlica',
    game: 'Arknights: Endfield',
    character: 'Perlica',
    subtitle: 'The steady voice keeping a difficult operation together',
    spoilerLevel: 'low',
    chapters: [
      { title: 'A supervisor at the center', text: 'Perlica serves as a supervisor of Endfield Industries and its spokesperson. Her work is not limited to giving orders: she helps oversee the development and application of Techno-Protocol and manages the Dijiang.' },
      { title: 'When plans meet a crisis', text: 'The work becomes harder whenever an unexpected crisis arrives. Perlica has to move between bases and outposts, making decisions and keeping operations from falling apart while the people around her face problems larger than any one person.' },
      { title: 'The quiet work of leadership', text: 'The storyteller thinks of leadership as a thousand small acts: checking that a system is working, making sure people know what comes next, and staying calm enough for others to do their best. Not every hero stands at the front of a battlefield.' }
    ],
    question: 'What kind of help would make Perlica’s day easier?',
    choices: [
      { label: 'An extra pair of reliable hands', response: '“Practical and kind,” Fable says. “A dependable teammate can be worth more than a grand speech.”' },
      { label: 'A quiet hour without alarms', response: '“I think she has earned that. Even the most organized person deserves a peaceful cup of tea.”' }
    ],
    sourceLabel: 'Official Arknights: Endfield character introduction',
    sourceUrl: 'https://www.youtube.com/watch?v=0mPQzpUuvnc'
  }
] as const;

export const STORYTELLER_IDS = new Set([
  'npc_fable',
  'npc_maple',
  'npc_locket',
  'npc_ember',
  'npc_lumi',
  'npc_wisp'
]);

export function canTellStories(friendId: string): boolean {
  return STORYTELLER_IDS.has(friendId);
}

export function getStoriesForGame(game: string): readonly CrossGameStory[] {
  return CROSS_GAME_STORIES.filter((story) => story.game === game);
}

export function getStoryById(id: string): CrossGameStory | undefined {
  return CROSS_GAME_STORIES.find((story) => story.id === id);
}

export function getStorytellerName(friendId: string): string {
  const friend = WORLD_CHARACTERS.find((character) => character.id === friendId);
  return friend?.name ?? 'The storyteller';
}

export function createDefaultStorybookProgress(): StorybookProgress {
  return { schemaVersion: STORYBOOK_SCHEMA_VERSION, completedStoryIds: [], storiesHeard: 0 };
}

export function parseStorybookProgress(serialized: string): StorybookProgress {
  if (serialized.length > 32 * 1024) throw new RangeError('Storybook progress exceeds the 32 KB safety limit.');
  const parsed: unknown = JSON.parse(serialized);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Storybook progress is invalid.');
  const value = parsed as Record<string, unknown>;
  if (value.schemaVersion !== STORYBOOK_SCHEMA_VERSION ||
      !Array.isArray(value.completedStoryIds) ||
      !value.completedStoryIds.every((id) => typeof id === 'string' && CROSS_GAME_STORIES.some((story) => story.id === id)) ||
      new Set(value.completedStoryIds).size !== value.completedStoryIds.length ||
      value.completedStoryIds.length > MAX_COMPLETED_STORIES ||
      !Number.isInteger(value.storiesHeard) || (value.storiesHeard as number) < 0 || (value.storiesHeard as number) > 100000) {
    throw new Error('Storybook progress is invalid or unsupported.');
  }
  return { schemaVersion: STORYBOOK_SCHEMA_VERSION, completedStoryIds: [...value.completedStoryIds] as string[], storiesHeard: value.storiesHeard as number };
}

export function completeStory(progress: StorybookProgress, storyId: string): StorybookProgress {
  if (!getStoryById(storyId)) throw new Error('Unknown story.');
  const completedStoryIds = progress.completedStoryIds.includes(storyId)
    ? progress.completedStoryIds
    : [...progress.completedStoryIds, storyId];
  return {
    schemaVersion: STORYBOOK_SCHEMA_VERSION,
    completedStoryIds,
    storiesHeard: Math.min(100000, progress.storiesHeard + 1)
  };
}

export function serializeStorybookProgress(progress: StorybookProgress): string {
  return JSON.stringify(parseStorybookProgress(JSON.stringify(progress)));
}
