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
    sourceUrl: 'https://wiki.hoyolab.com/pc/genshin/entry/46?lang=en-us'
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
    sourceUrl: 'https://wiki.hoyolab.com/pc/genshin/entry/2850?lang=en-us'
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
    sourceUrl: 'https://wiki.hoyolab.com/pc/hsr/entry/9?lang=en-us?charIndex=6&worldIndex=7'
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
  ,
  {
    id: 'genshin-furina',
    game: 'Genshin Impact',
    character: 'Furina',
    subtitle: 'A performer who finds meaning in the story beyond the stage',
    spoilerLevel: 'low',
    chapters: [
      { title: 'A life beneath the spotlight', text: 'In Fontaine, Furina is closely associated with the stage and the art of performance. She knows how a gesture, a pause, and a perfectly timed entrance can hold the attention of an entire audience.' },
      { title: 'When the curtain falls', text: 'The storyteller wonders what happens after the applause fades. A performer is still a person when the lights go out, and the feelings hidden behind a public role can be more complicated than the scene everyone remembers.' },
      { title: 'Choosing to believe', text: 'Furina’s story leaves Fable with a thought: even when life is unpredictable, people can still choose what is worth believing in. A stage may end, but the courage to begin another chapter belongs to the person, not the audience.' }
    ],
    question: 'What should every performer have after the curtain falls?',
    choices: [
      { label: 'A quiet place to rest', response: '“Yes,” Fable says. “Even the brightest spotlight should leave room for a peaceful evening.”' },
      { label: 'A friend who sees the real person', response: '“A lovely answer. The best audience is sometimes just one person who listens without judging.”' }
    ],
    sourceLabel: 'Official Furina character teaser',
    sourceUrl: 'https://genshin.hoyoverse.com/en/news/detail/113484'
  },
  {
    id: 'hsr-himeko',
    game: 'Honkai: Star Rail',
    character: 'Himeko',
    subtitle: 'The scientist who repaired a stranded train and chose the stars',
    spoilerLevel: 'low',
    chapters: [
      { title: 'A train waiting at home', text: 'When Himeko was young, she came across the Astral Express stranded in her home world. Many people might have seen an impossible machine and walked away. Himeko saw a challenge worth understanding.' },
      { title: 'The long repair', text: 'Years of curiosity and work brought the train back to life. But repairing the Express was not the end of the story. It became the beginning of a journey that would need companions willing to look toward unfamiliar skies.' },
      { title: 'A seat for another traveler', text: 'Fable likes this part most: Himeko did not keep the repaired train as a private victory. She turned it into a home for a crew and an invitation to explore. Sometimes the best thing we build is a place where others can begin.' }
    ],
    question: 'Who deserves the next seat on the Astral Express?',
    choices: [
      { label: 'Someone with a question', response: '“Naturally,” Fable replies. “Curiosity is a fine ticket for a long journey.”' },
      { label: 'Someone who needs a new beginning', response: '“That is generous. A journey can be a home for someone still finding their way.”' }
    ],
    sourceLabel: 'Official Honkai: Star Rail character profile',
    sourceUrl: 'https://hsr.hoyoverse.com/en-us/character'
  },
  {
    id: 'wuwa-shorekeeper',
    game: 'Wuthering Waves',
    character: 'The Shorekeeper',
    subtitle: 'A guardian who learns the language of bonds and feelings',
    spoilerLevel: 'low',
    chapters: [
      { title: 'A title that describes a duty', text: 'The Shorekeeper is known as the guardian of the Black Shores. A title like that can become a whole identity: a purpose to fulfill, a place to protect, and a promise that shapes every day.' },
      { title: 'More than a function', text: 'Her story also turns toward something less easily measured. Through meeting another person, she begins to understand desires, bonds, and emotions. These are not tasks to complete; they are experiences that give a duty a human meaning.' },
      { title: 'The meaning of staying', text: 'Fable closes the book gently. Protecting a place matters, but so do the connections that make it worth protecting. Sometimes a guardian discovers that belonging is not a command. It grows from being known and choosing to care.' }
    ],
    question: 'What makes a place worth protecting?',
    choices: [
      { label: 'The people who call it home', response: '“Yes,” Fable says. “A place becomes precious through the lives that fill it.”' },
      { label: 'The memories made there', response: '“And memories give those people a reason to return. Both answers belong together.”' }
    ],
    sourceLabel: 'Official Wuthering Waves Shorekeeper introduction',
    sourceUrl: 'https://wutheringwaves.kurogames.com/en/main/news/detail/1398'
  },
  {
    id: 'wuwa-changli',
    game: 'Wuthering Waves',
    character: 'Changli',
    subtitle: 'A strategist who treats every move as part of a larger plan',
    spoilerLevel: 'low',
    chapters: [
      { title: 'A mind trained for the long game', text: 'Changli once served as Secretary-General of the Central Secretariat and later became Counselor to the Jinzhou Magistrate. Her work asks her to understand people, timing, and the consequences that can follow a single decision.' },
      { title: 'The strategist’s patience', text: 'Her ambition is steady, and she is known for calculating each move in a race against time. A good strategist must look beyond the easiest victory and consider what the next day will demand.' },
      { title: 'Wisdom beyond prediction', text: 'Fable thinks planning is useful, but it cannot replace judgment. A map can show possible roads; it cannot decide what is worth doing. The wisest plan leaves room for people, surprises, and compassion.' }
    ],
    question: 'What should a clever strategist never forget?',
    choices: [
      { label: 'People are not pieces on a board', response: '“A very important rule,” Fable answers. “A plan is only good if it remembers the lives inside it.”' },
      { label: 'Every plan needs room to change', response: '“Exactly. The world rarely follows a neat diagram, no matter how beautiful it looks.”' }
    ],
    sourceLabel: 'Official Wuthering Waves Changli profile reveal',
    sourceUrl: 'https://wutheringwaves.kurogames.com/en/main/news/detail/1061'
  },
  {
    id: 'genshin-yae-miko',
    game: 'Genshin Impact',
    character: 'Yae Miko',
    subtitle: 'A shrine maiden and editor who enjoys interesting people',
    spoilerLevel: 'low',
    chapters: [
      { title: 'The lady of the Grand Narukami Shrine', text: 'Yae Miko serves as the Guuji of the Grand Narukami Shrine in Inazuma. Her graceful manner can make her seem easy to read, but she is clever, observant, and rarely says everything she is thinking.' },
      { title: 'Stories are another kind of shrine', text: 'Miko also oversees Yae Publishing House. She enjoys unusual novels and people who refuse to be boring. To her, a good story is not simply a sequence of events: it is a chance to see how someone thinks, hides, surprises, and changes.' },
      { title: 'A fox who likes a good plot', text: 'Fable smiles at this part. Some people collect coins, some collect shells, and Miko collects interesting reactions. It is a reminder that curiosity can be playful, and that a clever person may still find joy in a silly story.' }
    ],
    question: 'Which book should Fable send to Yae Miko?',
    choices: [
      { label: 'A mystery with a clever twist', response: '“She would probably guess the culprit early,” Fable says, “then keep reading just to see whether the author can surprise her.”' },
      { label: 'A wonderfully ridiculous romance', response: 'Fable grins. “A dangerous choice. She may enjoy the drama more than the characters do.”' }
    ],
    sourceLabel: 'Official Genshin Impact Yae Miko character introduction',
    sourceUrl: 'https://wiki.hoyolab.com/pc/genshin/entry/7?lang=en-us'
  },
  {
    id: 'zzz-lycaon',
    game: 'Zenless Zone Zero',
    character: 'Von Lycaon',
    subtitle: 'A precise gentleman whose loyalty is as strong as his instincts',
    spoilerLevel: 'low',
    chapters: [
      { title: 'A perfectly polished first impression', text: 'Von Lycaon is a trusted attendant associated with Victoria Housekeeping. He is rational, wise, and elegant, with an almost comical intolerance for stains and disorder. He approaches even difficult work with the care of someone who believes details matter.' },
      { title: 'More than good manners', text: 'Beneath the polished manners is a capable fighter and a person with fierce instincts. His loyalty is not handed out carelessly: once he chooses to follow someone, he commits to that decision with the same seriousness he brings to his duties.' },
      { title: 'The promise behind the uniform', text: 'Fable thinks Lycaon’s story is a useful reminder that kindness and strength do not need to look loud. Sometimes reliability is shown by arriving on time, remembering what matters to another person, and staying when the work becomes difficult.' }
    ],
    question: 'What would make the best thank-you gift for Lycaon?',
    choices: [
      { label: 'A carefully cleaned tea set', response: '“Impeccable,” Fable says. “He may inspect every cup before accepting it.”' },
      { label: 'A day where nobody needs his help', response: '“That might be the rarer gift. Even a dependable person deserves to put the tray down.”' }
    ],
    sourceLabel: 'Official Zenless Zone Zero character profile',
    sourceUrl: 'https://zenless.hoyoverse.com/en-us/character'
  },
  {
    id: 'wuwa-jinhsi',
    game: 'Wuthering Waves',
    character: 'Jinhsi',
    subtitle: 'A magistrate who turns hope into a responsibility',
    spoilerLevel: 'low',
    chapters: [
      { title: 'The magistrate of Jinzhou', text: 'Jinhsi serves as the magistrate of Jinzhou. Her public role places her close to the hopes and worries of the people she represents. A title can sound grand, but its daily meaning is found in the decisions made for a living community.' },
      { title: 'A light for the city', text: 'Her official introduction describes her as someone who weaves the brilliance of the sky into glimmers of hope for the people. Fable imagines that this is not about promising that every day will be easy; it is about helping people believe that tomorrow is still worth working toward.' },
      { title: 'Hope needs hands', text: 'A city cannot live on beautiful words alone. Hope becomes real when someone listens, makes a difficult choice, and keeps looking for a way forward. That is the part of Jinhsi’s story the storyteller wants to remember.' }
    ],
    question: 'What should a leader do when the future looks uncertain?',
    choices: [
      { label: 'Give people a reason to hope', response: '“Yes,” Fable replies. “Hope is not a substitute for action, but it can help people begin.”' },
      { label: 'Listen before making a promise', response: '“A wise answer. A promise means more when it begins with understanding.”' }
    ],
    sourceLabel: 'Official Wuthering Waves Jinhsi profile and update details',
    sourceUrl: 'https://wutheringwaves.kurogames.com/en/main/news/detail/996'
  }
] as const;

export const STORYTELLER_IDS = new Set([
  'npc_fable',
  'npc_maple',
  'npc_locket',
  'npc_ember',
  'npc_lumi',
  'npc_wisp',
  'npc_tofu',
  'npc_bubbles'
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
