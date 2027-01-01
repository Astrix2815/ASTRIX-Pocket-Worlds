import { describe, expect, it } from 'vitest';
import { parseNexusCreatorStudio as parseState, addNexusPhoto, updateNexusPhoto, deleteNexusPhoto, reorderNexusPhotoAlbum, updateNexusPhotoAlbumVisibility, getNexusPublicAlbumView, createNexusClipStoryboard, createNexusCreatorStudio, createNexusLookbook, createNexusPhotoAlbum, serializeNexusCreatorStudio, areNexusCreatorStudioStatesEqual } from './nexus-creator-studio';
describe('Nexus Creator Studio', () => {
  it('creates a photo, album, short-clip storyboard and fashion lookbook', () => {
    let state = createNexusCreatorStudio();
    state = addNexusPhoto(state, { id: 'photo-001', worldId: 'nexus-city', sceneId: 'market-street', capturedAt: '2027-01-01T10:00:00Z', poseId: 'wave-pose', outfitId: 'starlight-outfit', caption: 'Market day', visibility: 'friends' });
    state = createNexusPhotoAlbum(state, { id: 'album-001', title: 'Town Memories', assetIds: ['photo-001'], createdAt: '2027-01-01T10:01:00Z', visibility: 'friends' });
    state = createNexusClipStoryboard(state, { id: 'clip-001', title: 'A day in Nexus', templateId: 'daily-vlog', sceneIds: ['market-street', 'riverside'], soundCueIds: ['soft-piano'], durationSeconds: 20, visibility: 'private', createdAt: '2027-01-01T10:02:00Z' });
    state = createNexusLookbook(state, { id: 'look-001', title: 'Winter Starlight', outfitId: 'starlight-outfit', poseIds: ['wave-pose', 'turn-pose'], sceneId: 'observatory-hill', tags: ['winter', 'starlight'], createdAt: '2027-01-01T10:03:00Z' });
    expect(state.photos).toHaveLength(1);
    expect(state.albums[0]?.assetIds).toEqual(['photo-001']);
    expect(state.clips[0]?.sceneIds).toHaveLength(2);
    expect(state.lookbooks[0]?.poseIds).toHaveLength(2);
    expect(JSON.parse(serializeNexusCreatorStudio(state)).schemaVersion).toBe(1);
  });
  it('distinguishes a cloud Creator Studio from a conflicting legacy local copy', () => {
    const empty = createNexusCreatorStudio();
    const same = parseState(JSON.parse(serializeNexusCreatorStudio(empty)));
    expect(areNexusCreatorStudioStatesEqual(empty, same)).toBe(true);
    const localOnly = addNexusPhoto(empty, {
      id: 'photo-local-01', worldId: 'nexus-city', sceneId: 'market-street',
      capturedAt: '2027-01-01T10:00:00Z', poseId: 'wave-pose',
      outfitId: 'starlight-outfit', caption: 'Local-only memory', visibility: 'private'
    });
    expect(areNexusCreatorStudioStatesEqual(empty, localOnly)).toBe(false);
    expect(areNexusCreatorStudioStatesEqual(empty, { ...empty, photos: [{}] } as never)).toBe(false);
  });
  it('rejects duplicate photo IDs and invalid visibility values', () => {
    const photo = { id: 'photo-001', worldId: 'nexus-city', sceneId: 'market-street',
      capturedAt: '2027-01-01T10:00:00Z', poseId: 'wave-pose', outfitId: 'starlight-outfit',
      caption: 'Market day', visibility: 'private' as const };
    const state = addNexusPhoto(createNexusCreatorStudio(), photo);
    expect(() => addNexusPhoto(state, photo)).toThrow();
    expect(() => addNexusPhoto(createNexusCreatorStudio(), {
      ...photo, id: 'photo-002', visibility: 'everyone' as never
    })).toThrow();
  });
  it('does not allow albums to reference photos that are not owned by the local studio', () => {
    const state = createNexusCreatorStudio();
    expect(() => createNexusPhotoAlbum(state, { id: 'album-001', title: 'Empty', assetIds: ['missing-photo'], createdAt: '2027-01-01T10:00:00Z', visibility: 'private' })).toThrow();
  });
  it('bounds clip duration and rejects duplicate scene IDs', () => {
    const state = createNexusCreatorStudio();
    expect(() => createNexusClipStoryboard(state, { id: 'clip-001', title: 'Invalid', templateId: 'template-1', sceneIds: ['scene-1', 'scene-1'], soundCueIds: [], durationSeconds: 90, visibility: 'private', createdAt: '2027-01-01T10:00:00Z' })).toThrow();
  });
});
