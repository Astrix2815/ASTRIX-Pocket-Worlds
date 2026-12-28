export const NEXUS_CREATOR_SCHEMA = 1 as const;
export interface NexusPhotoAsset {
  id: string;
  worldId: string;
  sceneId: string;
  capturedAt: string;
  poseId: string;
  outfitId: string;
  caption: string;
  visibility: 'private' | 'friends' | 'public';
}
export interface NexusPhotoAlbum {
  id: string;
  title: string;
  assetIds: readonly string[];
  createdAt: string;
  visibility: 'private' | 'friends' | 'public';
}
export interface NexusClipStoryboard {
  id: string;
  title: string;
  templateId: string;
  sceneIds: readonly string[];
  soundCueIds: readonly string[];
  durationSeconds: number;
  visibility: 'private' | 'friends' | 'public';
  createdAt: string;
}
export interface NexusLookbook {
  id: string;
  title: string;
  outfitId: string;
  poseIds: readonly string[];
  sceneId: string;
  tags: readonly string[];
  createdAt: string;
}
export interface NexusCreatorStudioState {
  schemaVersion: typeof NEXUS_CREATOR_SCHEMA;
  photos: readonly NexusPhotoAsset[];
  albums: readonly NexusPhotoAlbum[];
  clips: readonly NexusClipStoryboard[];
  lookbooks: readonly NexusLookbook[];
}
const MAX_PHOTOS = 300;
const MAX_ALBUMS = 40;
const MAX_CLIPS = 30;
const MAX_LOOKBOOKS = 60;
function validId(value: string): boolean { return /^[a-z0-9][a-z0-9_-]{2,63}$/i.test(value); }
function validDate(value: string): boolean { return Number.isFinite(Date.parse(value)); }
function unique(values: readonly string[]): boolean { return new Set(values).size === values.length; }
export function createNexusCreatorStudio(): NexusCreatorStudioState {
  return { schemaVersion: NEXUS_CREATOR_SCHEMA, photos: [], albums: [], clips: [], lookbooks: [] };
}
export function addNexusPhoto(state: NexusCreatorStudioState, photo: NexusPhotoAsset): NexusCreatorStudioState {
  if (state.photos.length >= MAX_PHOTOS || !validId(photo.id) || state.photos.some((item) => item.id === photo.id) ||
      !validId(photo.worldId) || !validId(photo.sceneId) || !validId(photo.poseId) || !validId(photo.outfitId) ||
      !validDate(photo.capturedAt) || photo.caption.length > 240 ||
      !['private', 'friends', 'public'].includes(photo.visibility)) throw new TypeError('Invalid or full photo album');
  return { ...state, photos: [...state.photos, { ...photo }] };
}
export function createNexusPhotoAlbum(state: NexusCreatorStudioState, album: NexusPhotoAlbum): NexusCreatorStudioState {
  if (state.albums.length >= MAX_ALBUMS || !validId(album.id) || state.albums.some((item) => item.id === album.id) ||
      !album.title.trim() || album.title.length > 64 || !validDate(album.createdAt) ||
      !album.assetIds.length || album.assetIds.length > 60 || !unique(album.assetIds) ||
      album.assetIds.some((id) => !state.photos.some((photo) => photo.id === id))) throw new TypeError('Invalid photo album');
  return { ...state, albums: [...state.albums, { ...album, assetIds: [...album.assetIds] }] };
}
export function createNexusClipStoryboard(state: NexusCreatorStudioState, clip: NexusClipStoryboard): NexusCreatorStudioState {
  if (state.clips.length >= MAX_CLIPS || !validId(clip.id) || state.clips.some((item) => item.id === clip.id) ||
      !validId(clip.templateId) || !clip.title.trim() || clip.title.length > 64 ||
      !clip.sceneIds.length || clip.sceneIds.length > 8 || !unique(clip.sceneIds) ||
      clip.soundCueIds.length > 8 || clip.soundCueIds.some((id) => !validId(id)) ||
      !Number.isInteger(clip.durationSeconds) || clip.durationSeconds < 5 || clip.durationSeconds > 60 ||
      !validDate(clip.createdAt)) throw new TypeError('Invalid short-clip storyboard');
  return { ...state, clips: [...state.clips, { ...clip, sceneIds: [...clip.sceneIds], soundCueIds: [...clip.soundCueIds] }] };
}
export function createNexusLookbook(state: NexusCreatorStudioState, lookbook: NexusLookbook): NexusCreatorStudioState {
  if (state.lookbooks.length >= MAX_LOOKBOOKS || !validId(lookbook.id) || state.lookbooks.some((item) => item.id === lookbook.id) ||
      !validId(lookbook.outfitId) || !validId(lookbook.sceneId) || !lookbook.title.trim() ||
      lookbook.title.length > 64 || !lookbook.poseIds.length || lookbook.poseIds.length > 12 ||
      !unique(lookbook.poseIds) || lookbook.poseIds.some((id) => !validId(id)) ||
      lookbook.tags.length > 12 || lookbook.tags.some((tag) => !tag.trim() || tag.length > 24) ||
      !validDate(lookbook.createdAt)) throw new TypeError('Invalid fashion lookbook');
  return { ...state, lookbooks: [...state.lookbooks, { ...lookbook, poseIds: [...lookbook.poseIds], tags: [...lookbook.tags] }] };
}
export function serializeNexusCreatorStudio(state: NexusCreatorStudioState): string {
  const payload = JSON.stringify(state);
  if (payload.length > 256 * 1024) throw new RangeError('Creator Studio data exceeds 256 KB');
  return payload;
}
