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
  /** UUID of the private cloud image copy; absent for local-only/legacy photos. */
  cloudAssetId?: string;
  /** UTC timestamp of the successful explicit cloud backup/import. */
  cloudBackedUpAt?: string;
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
      !['private', 'friends', 'public'].includes(photo.visibility) ||
      (photo.cloudAssetId !== undefined &&
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(photo.cloudAssetId)) ||
      (photo.cloudBackedUpAt !== undefined && !validDate(photo.cloudBackedUpAt)) ||
      (photo.cloudAssetId === undefined) !== (photo.cloudBackedUpAt === undefined)) throw new TypeError('Invalid or full photo album');
  return { ...state, photos: [...state.photos, { ...photo }] };
}
/**
 * Import one private cloud image into the local Creator Studio using a stable
 * ID derived from the cloud asset UUID. Re-importing the same asset is a no-op.
 */
export function importNexusCloudPhoto(
  state:NexusCreatorStudioState,
  asset:{id:string;createdAt:string},
  worldId:string,
  sceneId:string,
  importedAt:string,
  caption:string,
  albumTitle:string
):{state:NexusCreatorStudioState;photoId:string;alreadyImported:boolean}{
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(asset.id) ||
     !validDate(importedAt))throw new TypeError('Invalid private cloud photo reference.');
  const token=asset.id.replaceAll('-','').toLowerCase();
  const photoId='cloud-'+token;
  if(state.photos.some(photo=>photo.id===photoId))return {state,photoId,alreadyImported:true};
  const capturedAt=validDate(asset.createdAt)?new Date(asset.createdAt).toISOString():new Date(importedAt).toISOString();
  const withPhoto=addNexusPhoto(state,{
    id:photoId,worldId,sceneId,capturedAt,poseId:'standing',outfitId:'current-look',
    caption,visibility:'private',cloudAssetId:asset.id.toLowerCase(),cloudBackedUpAt:new Date(importedAt).toISOString()
  });
  const next=createNexusPhotoAlbum(withPhoto,{
    id:'cloud-album-'+token,title:albumTitle,assetIds:[photoId],
    createdAt:new Date(importedAt).toISOString(),visibility:'private'
  });
  return {state:next,photoId,alreadyImported:false};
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
      typeof clip.durationSeconds !== 'number' || !Number.isInteger(clip.durationSeconds) || clip.durationSeconds < 5 || clip.durationSeconds > 60 ||
      !validDate(clip.createdAt)) throw new TypeError('Invalid short-clip storyboard');
  return { ...state, clips: [...state.clips, { ...clip, sceneIds: [...clip.sceneIds], soundCueIds: [...clip.soundCueIds] }] };
}
/** Remove a storyboard or its linked local video without changing other creator records. */
export function deleteNexusClipStoryboard(
  state: NexusCreatorStudioState,
  clipId: string
): NexusCreatorStudioState {
  if (!validId(clipId) || !isValidNexusCreatorStudio(state)) throw new TypeError('Invalid clip deletion.');
  if (!state.clips.some((clip) => clip.id === clipId)) return state;
  return { ...state, clips: state.clips.filter((clip) => clip.id !== clipId) };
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

/** Update a saved photo's caption or audience without mutating the previous save. */
export function updateNexusPhoto(
  state: NexusCreatorStudioState,
  photoId: string,
  patch: Partial<Pick<NexusPhotoAsset, 'caption' | 'visibility'>>
): NexusCreatorStudioState {
  if (!validId(photoId) || !isValidNexusCreatorStudio(state) ||
      Object.keys(patch).some((key) => key !== 'caption' && key !== 'visibility') ||
      (patch.caption !== undefined && (typeof patch.caption !== 'string' || patch.caption.length > 240)) ||
      (patch.visibility !== undefined && !['private', 'friends', 'public'].includes(patch.visibility))) {
    throw new TypeError('Invalid photo update.');
  }
  if (!state.photos.some((photo) => photo.id === photoId)) throw new TypeError('Photo does not exist.');
  return {
    ...state,
    photos: state.photos.map((photo) => photo.id === photoId ? { ...photo, ...patch } : photo)
  };
}

/**
 * Persist the UUID returned by an explicit private-cloud upload. This optional
 * photo metadata keeps Player Save v8 compatible with local-only legacy photos.
 */
export function linkNexusPhotoCloudBackup(
  state: NexusCreatorStudioState,
  photoId: string,
  assetId: string,
  backedUpAt: string
): NexusCreatorStudioState {
  if (!validId(photoId) || !isValidNexusCreatorStudio(state) ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(assetId) ||
      !validDate(backedUpAt)) throw new TypeError('Invalid private cloud backup reference.');
  if (!state.photos.some((photo) => photo.id === photoId)) throw new TypeError('Photo does not exist.');
  return {
    ...state,
    photos: state.photos.map((photo) => photo.id === photoId
      ? { ...photo, cloudAssetId: assetId.toLowerCase(), cloudBackedUpAt: new Date(backedUpAt).toISOString() }
      : photo)
  };
}

/** Remove a photo and detach it from every album in the same immutable operation. */
export function deleteNexusPhoto(
  state: NexusCreatorStudioState,
  photoId: string
): NexusCreatorStudioState {
  if (!validId(photoId) || !isValidNexusCreatorStudio(state)) throw new TypeError('Invalid photo deletion.');
  if (!state.photos.some((photo) => photo.id === photoId)) return state;
  return {
    ...state,
    photos: state.photos.filter((photo) => photo.id !== photoId),
    albums: state.albums
      .map((album) => ({ ...album, assetIds: album.assetIds.filter((id) => id !== photoId) }))
      .filter((album) => album.assetIds.length > 0)
  };
}

/** Reorder an existing album while preserving every photo exactly once. */
export function reorderNexusPhotoAlbum(
  state: NexusCreatorStudioState,
  albumId: string,
  orderedAssetIds: readonly string[]
): NexusCreatorStudioState {
  if (!validId(albumId) || !isValidNexusCreatorStudio(state) ||
      !Array.isArray(orderedAssetIds) || orderedAssetIds.length < 1 ||
      orderedAssetIds.length > 60 || !unique(orderedAssetIds)) {
    throw new TypeError('Invalid photo album order.');
  }
  const album = state.albums.find((item) => item.id === albumId);
  if (!album || orderedAssetIds.length !== album.assetIds.length ||
      orderedAssetIds.some((id) => !album.assetIds.includes(id))) {
    throw new TypeError('Album order must contain each existing photo exactly once.');
  }
  return {
    ...state,
    albums: state.albums.map((item) => item.id === albumId
      ? { ...item, assetIds: [...orderedAssetIds] }
      : item)
  };
}

/** Change album visibility independently; private photos always remain private. */
export function updateNexusPhotoAlbumVisibility(
  state: NexusCreatorStudioState,
  albumId: string,
  visibility: NexusPhotoAlbum['visibility']
): NexusCreatorStudioState {
  if (!validId(albumId) || !isValidNexusCreatorStudio(state) ||
      !['private', 'friends', 'public'].includes(visibility)) {
    throw new TypeError('Invalid album visibility update.');
  }
  if (!state.albums.some((album) => album.id === albumId)) throw new TypeError('Album does not exist.');
  return {
    ...state,
    albums: state.albums.map((album) => album.id === albumId ? { ...album, visibility } : album)
  };
}

/** Build a safe public-facing album projection without private photo metadata. */
export function getNexusPublicAlbumView(
  state: NexusCreatorStudioState,
  albumId: string
): { id: string; title: string; photos: readonly { id: string; worldId: string; sceneId: string; caption: string; capturedAt: string }[] } | null {
  if (!isValidNexusCreatorStudio(state)) throw new TypeError('Creator Studio state is invalid.');
  const album = state.albums.find((item) => item.id === albumId);
  if (!album || album.visibility !== 'public') return null;
  const photos = album.assetIds.flatMap((id) => {
    const photo = state.photos.find((item) => item.id === id);
    if (!photo || photo.visibility !== 'public') return [];
    return [{
      id: photo.id, worldId: photo.worldId, sceneId: photo.sceneId,
      caption: photo.caption, capturedAt: photo.capturedAt
    }];
  });
  return { id: album.id, title: album.title, photos };
}

export function serializeNexusCreatorStudio(state: NexusCreatorStudioState): string {
  if (!isValidNexusCreatorStudio(state)) throw new TypeError('Cannot serialize an invalid Creator Studio state.');
  const payload = JSON.stringify(state);
  if (new TextEncoder().encode(payload).byteLength > 256 * 1024) throw new RangeError('Creator Studio data exceeds 256 KB');
  return payload;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function exactKeys(value: Record<string, unknown>, allowed: readonly string[]): boolean {
  return Object.keys(value).every((key) => allowed.includes(key));
}
function validText(value: unknown, max: number, required = true): value is string {
  return typeof value === 'string' && value.length <= max && (!required || value.trim().length > 0);
}
function validVisibility(value: unknown): value is 'private' | 'friends' | 'public' {
  return value === 'private' || value === 'friends' || value === 'public';
}

/** Validate creator metadata before accepting it into a unified or cloud Player Save. */
export function isValidNexusCreatorStudio(value: unknown): value is NexusCreatorStudioState {
  if (!isRecord(value) || value.schemaVersion !== NEXUS_CREATOR_SCHEMA ||
      !Array.isArray(value.photos) || !Array.isArray(value.albums) ||
      !Array.isArray(value.clips) || !Array.isArray(value.lookbooks) ||
      value.photos.length > MAX_PHOTOS || value.albums.length > MAX_ALBUMS ||
      value.clips.length > MAX_CLIPS || value.lookbooks.length > MAX_LOOKBOOKS ||
      !exactKeys(value, ['schemaVersion', 'photos', 'albums', 'clips', 'lookbooks'])) return false;
  const photoIds = new Set<string>();
  for (const photo of value.photos) {
    if (!isRecord(photo) ||
        !validText(photo.id, 64) || !/^[a-z0-9][a-z0-9_-]{2,63}$/i.test(photo.id) ||
        photoIds.has(photo.id) ||
        !validText(photo.worldId, 64) || !/^[a-z0-9][a-z0-9_-]{2,63}$/i.test(photo.worldId) ||
        !validText(photo.sceneId, 64) || !/^[a-z0-9][a-z0-9_-]{2,63}$/i.test(photo.sceneId) ||
        !validText(photo.poseId, 64) || !/^[a-z0-9][a-z0-9_-]{2,63}$/i.test(photo.poseId) ||
        !validText(photo.outfitId, 64) || !/^[a-z0-9][a-z0-9_-]{2,63}$/i.test(photo.outfitId) ||
        !validText(photo.capturedAt, 64) || !Number.isFinite(Date.parse(photo.capturedAt)) ||
        !validText(photo.caption, 240, false) || !validVisibility(photo.visibility) ||
        (photo.cloudAssetId !== undefined &&
          (typeof photo.cloudAssetId !== 'string' ||
           !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(photo.cloudAssetId))) ||
        (photo.cloudBackedUpAt !== undefined &&
          (!validText(photo.cloudBackedUpAt, 64) || !Number.isFinite(Date.parse(photo.cloudBackedUpAt)))) ||
        (photo.cloudAssetId === undefined) !== (photo.cloudBackedUpAt === undefined) ||
        !exactKeys(photo, ['id', 'worldId', 'sceneId', 'capturedAt', 'poseId', 'outfitId', 'caption', 'visibility', 'cloudAssetId', 'cloudBackedUpAt'])) return false;
    photoIds.add(photo.id);
  }
  const albumIds = new Set<string>();
  for (const album of value.albums) {
    if (!isRecord(album) || !validText(album.id, 64) || !/^[a-z0-9][a-z0-9_-]{2,63}$/i.test(album.id) ||
        albumIds.has(album.id) || !validText(album.title, 64) ||
        !Array.isArray(album.assetIds) || album.assetIds.length < 1 || album.assetIds.length > 60 ||
        !album.assetIds.every((id) => typeof id === 'string' && photoIds.has(id)) ||
        new Set(album.assetIds).size !== album.assetIds.length ||
        !validText(album.createdAt, 64) || !Number.isFinite(Date.parse(album.createdAt)) ||
        !validVisibility(album.visibility) ||
        !exactKeys(album, ['id', 'title', 'assetIds', 'createdAt', 'visibility'])) return false;
    albumIds.add(album.id);
  }
  const clipIds = new Set<string>();
  for (const clip of value.clips) {
    if (!isRecord(clip) || !validText(clip.id, 64) || !/^[a-z0-9][a-z0-9_-]{2,63}$/i.test(clip.id) ||
        clipIds.has(clip.id) || !validText(clip.title, 64) ||
        !validText(clip.templateId, 64) || !/^[a-z0-9][a-z0-9_-]{2,63}$/i.test(clip.templateId) ||
        !Array.isArray(clip.sceneIds) || clip.sceneIds.length < 1 || clip.sceneIds.length > 8 ||
        !clip.sceneIds.every((id) => typeof id === 'string' && /^[a-z0-9][a-z0-9_-]{2,63}$/i.test(id)) ||
        new Set(clip.sceneIds).size !== clip.sceneIds.length ||
        !Array.isArray(clip.soundCueIds) || clip.soundCueIds.length > 8 ||
        !clip.soundCueIds.every((id) => typeof id === 'string' && /^[a-z0-9][a-z0-9_-]{2,63}$/i.test(id)) ||
        typeof clip.durationSeconds !== 'number' || !Number.isInteger(clip.durationSeconds) || clip.durationSeconds < 5 || clip.durationSeconds > 60 ||
        !validText(clip.createdAt, 64) || !Number.isFinite(Date.parse(clip.createdAt)) ||
        !validVisibility(clip.visibility) ||
        !exactKeys(clip, ['id', 'title', 'templateId', 'sceneIds', 'soundCueIds', 'durationSeconds', 'visibility', 'createdAt'])) return false;
    clipIds.add(clip.id);
  }
  const lookbookIds = new Set<string>();
  for (const book of value.lookbooks) {
    if (!isRecord(book) || !validText(book.id, 64) || !/^[a-z0-9][a-z0-9_-]{2,63}$/i.test(book.id) ||
        lookbookIds.has(book.id) || !validText(book.title, 64) ||
        !validText(book.outfitId, 64) || !/^[a-z0-9][a-z0-9_-]{2,63}$/i.test(book.outfitId) ||
        !validText(book.sceneId, 64) || !/^[a-z0-9][a-z0-9_-]{2,63}$/i.test(book.sceneId) ||
        !Array.isArray(book.poseIds) || book.poseIds.length < 1 || book.poseIds.length > 12 ||
        !book.poseIds.every((id) => typeof id === 'string' && /^[a-z0-9][a-z0-9_-]{2,63}$/i.test(id)) ||
        new Set(book.poseIds).size !== book.poseIds.length ||
        !Array.isArray(book.tags) || book.tags.length > 12 ||
        !book.tags.every((tag) => validText(tag, 24)) ||
        !validText(book.createdAt, 64) || !Number.isFinite(Date.parse(book.createdAt)) ||
        !exactKeys(book, ['id', 'title', 'outfitId', 'poseIds', 'sceneId', 'tags', 'createdAt'])) return false;
    lookbookIds.add(book.id);
  }
  try {
    return new TextEncoder().encode(JSON.stringify(value)).byteLength <= 256 * 1024;
  } catch {
    return false;
  }
}

export function areNexusCreatorStudioStatesEqual(
  left: NexusCreatorStudioState,
  right: NexusCreatorStudioState
): boolean {
  if (!isValidNexusCreatorStudio(left) || !isValidNexusCreatorStudio(right)) return false;
  return serializeNexusCreatorStudio(left) === serializeNexusCreatorStudio(right);
}

export function parseNexusCreatorStudio(value: unknown): NexusCreatorStudioState {
  if (!isValidNexusCreatorStudio(value)) throw new TypeError('Creator Studio save is invalid or unsupported.');
  return {
    schemaVersion: NEXUS_CREATOR_SCHEMA,
    photos: value.photos.map((photo) => ({ ...photo })),
    albums: value.albums.map((album) => ({ ...album, assetIds: [...album.assetIds] })),
    clips: value.clips.map((clip) => ({
      ...clip, sceneIds: [...clip.sceneIds], soundCueIds: [...clip.soundCueIds]
    })),
    lookbooks: value.lookbooks.map((book) => ({
      ...book, poseIds: [...book.poseIds], tags: [...book.tags]
    }))
  };
}
