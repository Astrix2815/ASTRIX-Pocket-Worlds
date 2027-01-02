import { describe, expect, it } from 'vitest';
import { parseNexusCreatorStudio as parseState, addNexusPhoto, updateNexusPhoto, linkNexusPhotoCloudBackup, deleteNexusPhoto, reorderNexusPhotoAlbum, updateNexusPhotoAlbumVisibility, getNexusPublicAlbumView, createNexusClipStoryboard, deleteNexusClipStoryboard, createNexusCreatorStudio, createNexusLookbook, createNexusPhotoAlbum, importNexusCloudPhoto, serializeNexusCreatorStudio, areNexusCreatorStudioStatesEqual } from './nexus-creator-studio';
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
  it('imports a private cloud photo into one stable local ID and never duplicates it',()=>{
    const initial=createNexusCreatorStudio();
    const asset={id:'6c2a6b30-47fb-4c0b-98ba-6f9b9e1d4520',createdAt:'2027-01-01T12:00:00.000Z'};
    const imported=importNexusCloudPhoto(
      initial,asset,'astrix-multiverse-lobby','city-building-market-01',
      '2027-01-02T10:00:00.000Z','Imported from private cloud','Cloud photo memories'
    );
    expect(imported.alreadyImported).toBe(false);
    expect(imported.photoId).toBe('cloud-6c2a6b3047fb4c0b98ba6f9b9e1d4520');
    expect(imported.state.photos).toEqual([{
      id:imported.photoId,worldId:'astrix-multiverse-lobby',sceneId:'city-building-market-01',
      capturedAt:'2027-01-01T12:00:00.000Z',poseId:'standing',outfitId:'current-look',
      caption:'Imported from private cloud',visibility:'private',
      cloudAssetId:asset.id,cloudBackedUpAt:'2027-01-02T10:00:00.000Z'
    }]);
    expect(imported.state.albums).toHaveLength(1);
    expect(imported.state.albums[0]).toMatchObject({
      id:'cloud-album-6c2a6b3047fb4c0b98ba6f9b9e1d4520',
      title:'Cloud photo memories',assetIds:[imported.photoId],visibility:'private'
    });
    const repeated=importNexusCloudPhoto(
      imported.state,asset,'astrix-multiverse-lobby','city-building-market-01',
      '2027-01-02T10:05:00.000Z','Imported again','Another album'
    );
    expect(repeated).toEqual({state:imported.state,photoId:imported.photoId,alreadyImported:true});
    expect(repeated.state.photos).toHaveLength(1);
    expect(repeated.state.albums).toHaveLength(1);
  });
  it('persists an explicit cloud backup reference immutably and round-trips legacy photos',()=>{
    const photo={id:'photo-backup-01',worldId:'nexus-city',sceneId:'market-street',
      capturedAt:'2027-01-01T10:00:00Z',poseId:'wave-pose',outfitId:'starlight-outfit',
      caption:'Market day',visibility:'private' as const};
    const initial=addNexusPhoto(createNexusCreatorStudio(),photo);
    const assetId='6c2a6b30-47fb-4c0b-98ba-6f9b9e1d4520';
    const backed=linkNexusPhotoCloudBackup(initial,photo.id,assetId,'2027-01-02T10:00:00Z');
    expect(initial.photos[0]).toEqual(photo);
    expect(backed.photos[0]).toMatchObject({cloudAssetId:assetId,cloudBackedUpAt:'2027-01-02T10:00:00.000Z'});
    expect(parseState(JSON.parse(serializeNexusCreatorStudio(backed)))).toEqual(backed);
    expect(parseState(JSON.parse(serializeNexusCreatorStudio(initial)))).toEqual(initial);
    expect(()=>linkNexusPhotoCloudBackup(backed,photo.id,'not-a-uuid','2027-01-02T10:00:00Z')).toThrow();
    expect(()=>linkNexusPhotoCloudBackup(backed,'photo-missing-01',assetId,'2027-01-02T10:00:00Z')).toThrow();
  });
  it('rejects invalid cloud photo identities before creating creator metadata',()=>{
    expect(()=>importNexusCloudPhoto(
      createNexusCreatorStudio(),{id:'not-a-cloud-uuid',createdAt:'2027-01-01T12:00:00Z'},
      'astrix-multiverse-lobby','city-building-market-01','2027-01-02T10:00:00Z',
      'Imported','Cloud memories'
    )).toThrow(/cloud photo reference/);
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
  it('edits photo captions and privacy, and removes deleted photos from every album', () => {
    let state = createNexusCreatorStudio();
    const photo = (id: string, visibility: 'private' | 'friends' | 'public') => ({
      id, worldId: 'nexus-city', sceneId: 'market-street', capturedAt: '2027-01-01T10:00:00Z',
      poseId: 'wave-pose', outfitId: 'starlight-outfit', caption: 'Original', visibility
    });
    state = addNexusPhoto(state, photo('photo-edit-01', 'friends'));
    state = addNexusPhoto(state, photo('photo-edit-02', 'public'));
    state = createNexusPhotoAlbum(state, {
      id: 'album-edit-01', title: 'Shared memories', assetIds: ['photo-edit-01', 'photo-edit-02'],
      createdAt: '2027-01-01T10:01:00Z', visibility: 'public'
    });
    state = updateNexusPhoto(state, 'photo-edit-01', { caption: 'A lovely market afternoon', visibility: 'public' });
    expect(state.photos.find(item => item.id === 'photo-edit-01')).toMatchObject({
      caption: 'A lovely market afternoon', visibility: 'public'
    });
    state = updateNexusPhoto(state, 'photo-edit-01', { visibility: 'private' });
    expect(getNexusPublicAlbumView(state, 'album-edit-01')?.photos.map(item => item.id)).toEqual(['photo-edit-02']);
    state = deleteNexusPhoto(state, 'photo-edit-02');
    expect(state.photos.map(item => item.id)).toEqual(['photo-edit-01']);
    expect(state.albums[0]?.assetIds).toEqual(['photo-edit-01']);
    expect(getNexusPublicAlbumView(state, 'album-edit-01')?.photos).toEqual([]);
  });
  it('reorders album photos and changes album visibility without leaking private photos', () => {
    let state = createNexusCreatorStudio();
    const makePhoto = (id: string, visibility: 'private' | 'friends' | 'public') => ({
      id, worldId: 'nexus-city', sceneId: 'riverside', capturedAt: '2027-01-01T10:00:00Z',
      poseId: 'wave-pose', outfitId: 'starlight-outfit', caption: id, visibility
    });
    state = addNexusPhoto(state, makePhoto('photo-order-01', 'public'));
    state = addNexusPhoto(state, makePhoto('photo-order-02', 'private'));
    state = addNexusPhoto(state, makePhoto('photo-order-03', 'friends'));
    state = createNexusPhotoAlbum(state, {
      id: 'album-order-01', title: 'River walk', assetIds: ['photo-order-01', 'photo-order-02', 'photo-order-03'],
      createdAt: '2027-01-01T10:01:00Z', visibility: 'private'
    });
    state = reorderNexusPhotoAlbum(state, 'album-order-01', ['photo-order-03', 'photo-order-01', 'photo-order-02']);
    expect(state.albums[0]?.assetIds).toEqual(['photo-order-03', 'photo-order-01', 'photo-order-02']);
    expect(getNexusPublicAlbumView(state, 'album-order-01')).toBeNull();
    state = updateNexusPhotoAlbumVisibility(state, 'album-order-01', 'public');
    expect(getNexusPublicAlbumView(state, 'album-order-01')?.photos.map(item => item.id))
      .toEqual(['photo-order-01']);
    expect(() => reorderNexusPhotoAlbum(state, 'album-order-01', ['photo-order-01', 'photo-order-01', 'photo-order-03']))
      .toThrow();
  });
  it('deletes a clip storyboard immutably and leaves other creator records intact', () => {
    let state = createNexusCreatorStudio();
    state = createNexusClipStoryboard(state, {
      id: 'clip-delete-01', title: 'River walk', templateId: 'nexus-city-live-capture',
      sceneIds: ['riverside'], soundCueIds: [], durationSeconds: 8,
      visibility: 'private', createdAt: '2027-01-01T10:00:00Z'
    });
    state = createNexusClipStoryboard(state, {
      id: 'clip-keep-01', title: 'Market walk', templateId: 'daily-vlog',
      sceneIds: ['market-street'], soundCueIds: [], durationSeconds: 15,
      visibility: 'private', createdAt: '2027-01-01T10:01:00Z'
    });
    const deleted = deleteNexusClipStoryboard(state, 'clip-delete-01');
    expect(deleted.clips.map((clip) => clip.id)).toEqual(['clip-keep-01']);
    expect(state.clips).toHaveLength(2);
    expect(deleteNexusClipStoryboard(deleted, 'clip-missing-01')).toBe(deleted);
    expect(() => deleteNexusClipStoryboard(deleted, '../invalid')).toThrow();
  });
  it('bounds clip duration and rejects duplicate scene IDs', () => {
    const state = createNexusCreatorStudio();
    expect(() => createNexusClipStoryboard(state, { id: 'clip-001', title: 'Invalid', templateId: 'template-1', sceneIds: ['scene-1', 'scene-1'], soundCueIds: [], durationSeconds: 90, visibility: 'private', createdAt: '2027-01-01T10:00:00Z' })).toThrow();
  });
});
