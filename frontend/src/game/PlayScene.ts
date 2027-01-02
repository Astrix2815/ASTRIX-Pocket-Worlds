import Phaser from 'phaser';
import {
  isValidWorldDocument,
  type DecorationType,
  type PlacedDecoration,
  type WorldDocument
} from '../core/world';
import {
  createAvatarWalkabilityGrid,
  findAvatarPathInGrid,
  findAvatarSpawn,
  hasAvatarExit,
  findNearbyDecoration,
  isAvatarCellWalkable,
  isNexusBridgeCrossing,
  moveAvatar,
  type AvatarDirection,
  type AvatarPosition
} from '../core/world-avatar';
import { KeyboardTapTracker } from '../core/keyboard-tap';
import {
  createDefaultPlayerProfile,
  getSavedPlayerPosition,
  withPlayerAvatar,
  withPlayerPosition,
  type PlayerProfile
} from '../core/player-profile';
import { parsePlayerSave, readPlayerSave, serializePlayerSave, updatePlayerSave, writePlayerSave, type PlayerSaveDocument } from '../storage/player-save';
import { createDefaultWorldClock, getWorldClockDate, getWorldClockTownDate, getWorldClockMinuteOfDay, setWorldClockPaused, sleepUntilNextTownMorning, tickWorldClock, WORLD_CLOCK_SERVER_HEARTBEAT_INTERVAL_MS, shouldCheckpointWorldClock, type WorldClockState } from '../core/world-clock';
import { enqueueWorldClockSyncAction, getWorldClockVisibilityAction, mergeAuthoritativeWorldClock, takeNextWorldClockSyncAction, type QueuedWorldClockSyncAction, type WorldClockSyncAction } from './world-clock-sync-queue';
import { backupPlayerSaveBeforeCloudReplace } from '../storage/player-save-backup';
import { syncFriendshipBond } from './friend-adventures';
import { serializeInventoryState } from './inventory';
import { PlayHud } from './play-hud';
import { listCharacterImages } from '../storage/characterAssetStore';
import { drawPixelCharacter, getWorldCharacter, getWorldCharacterDialogue, isWorldCharacterId, WORLD_CHARACTERS } from './world-characters';
import { drawAstrixPlayerPixelCharacter, NEXUS_CITY_IMPORTED_PLAYER_AVATAR_DISPLAY_SCALE } from './player-character-art';
import type { PlayerCharacter } from './player-character';
import { buildNpcChatTurn, getNpcAmbientDialogue, getNpcChatMemory, getNpcEmoteResponse, getNpcLocalizedDialogue, getNpcRapportLabel, recordNpcResidentExchange, shareNpcHangout, shareNpcGroupHangout, withNpcChatMemory, type NpcChatLanguage, type NpcEmote, type NpcHangoutKind } from './npc-chat';
import { type WorldAtmosphere } from './world-atmosphere';
import { NEXUS_REFERENCE_GUIDED_CHARACTER_IDS, NEXUS_NATIVE_IDENTITY_REDRAW_IDS, NEXUS_VERIFIED_REFERENCE_SOURCE_IDS, NEXUS_SUPPLEMENTAL_REFERENCE_SOURCE_IDS, NEXUS_REFERENCE_ART_REVIEW_REQUIRED_IDS, NEXUS_RUNTIME_MAPPED_SOURCE_IDS, NEXUS_PROVISIONAL_REFERENCE_SOURCE_IDS, NEXUS_PLAYABLE_SOURCE_ART_IDS, drawFineVoxelCharacter, type CharacterActionState, type FineVoxelCharacterPose } from './fine-voxel-character';
import { drawCityFixture, drawTreeCanopyForeground, drawWorldDecoration, drawWorldTile, getCityFixtureAmbientMotion, getWorldTerrainChunkBounds, getWorldTreeHeroRenderBounds, WORLD_ART_STYLE, WORLD_TREE_HERO_DISPLAY_SCALE } from './world-art';
import { createNpcNavigationGrid, getNpcCharacterId, getNpcStepTowardTarget, getNpcVisualAnimationFrame, getNpcWanderDestination } from './npc-routines';
import { NEXUS_CITY_DISTRICTS, getNexusAmbientExchange, getNexusNpcRelationship, getNexusNpcRoutine, getNexusCityBusinessHours, getNexusCityFestival, shouldHideNpcForIndoorSleep, getNexusWorldAtmosphere, stripNexusAmbientSpeaker } from './nexus-city-life';
import { getCenteredWorldBounds } from '../core/camera-bounds';
import { getNexusCityCameraZoom, getNexusCityOverviewZoom } from './nexus-city-camera';
import { getNexusMistFrame, getNexusRainFrame } from './nexus-city-weather';
import { shouldSnapNexusRemoteMotion } from './nexus-city-remote-motion';
import { getNexusOcclusionAlpha } from './nexus-city-occlusion';
import { getNexusCityLandscapeFixtures } from './nexus-city-landscape';
import type { LobbyCityFixture } from './multiverse-lobby';
import { NEXUS_CITY_VISUAL_SCALE } from './nexus-city-visual-scale';
import { canTraverseNexusIsoSlope, drawNexusIsoAmbientEffect, drawNexusIsoBuildingFoundation, drawNexusIsoGroundShadow, drawNexusIsoTileCliffs, drawNexusIsoTileTop, getWorldTerrainElevationLevel, getWorldProjectionMode, getNexusIsoChunkBounds, getNexusIsoWorldBounds, getNexusCitySurfaceElevation, NEXUS_ISO_BASE_GRASS_COLOR, nexusGridToIso, nexusIsoDepth } from './nexus-city-projection';
import { alignMotionPointToPixel, consumeFixedSteps, dampMotionPoint, resolveFacingDirection, WORLD_MOVEMENT_STYLE, type ActorFacingDirection } from './actor-motion';
import { getSavedAppLanguage, isAppLanguage } from './language';
import { localizeNexusInteriorLayout, translateNexusCityCopy } from './nexus-city-localization';
import { MULTIVERSE_GATEWAYS, NEXUS_CITY_FIXTURES, NEXUS_CITY_SPAWN, createMultiverseDestinationWorld, createMultiverseLobbyWorld, isMultiverseDestinationId, isNexusCityLegacyTreeDecorationId } from './multiverse-lobby';
import { NEXUS_CITY_ATLAS_SOURCES, getNexusCityDecorationTextureKey, getNexusCityFixtureTextureKey, getNexusCityInteriorTextureKey, getNexusCityTreeFixtureDisplayScale, registerNexusCityArtTextures } from './nexus-building-sprites';
import { canDrawNexusCitySplineOnSurface, NEXUS_CITY_RIVER_ROUTE, NEXUS_CITY_SAND_ROUTES, sampleNexusCitySpline } from './nexus-city-spline-paths';
import { getNpcCharacterArtCoverage, getNpcCharacterArtFrameIndex, getNpcCharacterArtMotionFrameIndex, getNpcCharacterArtRenderScale, NEXUS_CITY_NPC_CHARACTER_ART_DISPLAY_SCALE, getNpcCharacterArtSources, getNpcCharacterArtTextureKey, getNpcCharacterRoutineEmotion, getNpcCharacterRapportEmotion, getNpcCharacterAuthoredEmotionFrameIndex, npcCharacterArtFacesLeft, registerNpcCharacterArtTextures, getNpcCharacterArtEmotionAnchorY, NPC_CHARACTER_ART_DISPLAY_SCALE, NPC_CHARACTER_ART_EMOTION_DISPLAY_SCALE, NPC_CHARACTER_ART_FOOT_PIVOT, NPC_CHARACTER_ART_RIG_SIZE, NPC_CHARACTER_ART_FRAME, type NpcCharacterEmotion, type NpcCharacterAction } from './npc-character-art';
import { getNexusCityNpcQualityReport } from './nexus-city-npc-quality';
import {
  getNexusInteriorAction,
  getNexusInteriorLayout,
  isNexusInteriorWalkable,
  moveNexusInteriorPosition,
  type NexusInteriorLayout
} from './nexus-city-interiors';
import { drawNexusBuilding, getNexusBuildingFootprint, getNexusBuildingGridOrigin } from './nexus-building-art';
import { getNexusEstateHouseTemplateId } from './nexus-building-identity';
import { getNexusBuildingDoorDistance, getNexusBuildingDoorThreshold } from './nexus-building-access';
import { getNexusSecondaryBuilding, NEXUS_SECONDARY_BUILDINGS } from './nexus-secondary-buildings';
import { ASTRIX_MUSEUM_GALLERY_BUILDING_ID } from './astrix-museum-gallery';
import { createNexusRealmWorld, isNexusRealmId, getNexusRealmIdForWorldDocument, NEXUS_REALM_RETURN_PORTAL_ID } from './nexus-realm-worlds';
import { getNexusWorldClockView } from './nexus-world-content';
import { getNexusNpcEventAttendance } from './nexus-npc-events';
import { type LobbyPlayer, type LobbyEmote } from './lobby-presence';
import {
  buyEstateMaterial,
  buyEstatePlot,
  buildEstateHouse,
  getEstatePlot,
  serializeEstateState,
  type EstateActionResult,
} from './estate';
import { getPlayerSafetyClient, getPlayerSaveCloudClient, isOnlineAccountConfigured } from './auth-client';
import { retryPlayerSaveVersionConflicts, type PlayerEstateCloudAction } from './player-save-cloud';
import { serializeFarmState } from './farm-state';
import { applyNexusCityEconomyAction, getNexusCityEconomyOffers, type NexusCityEconomyAction, type NexusCityEconomyResult } from './nexus-city-economy';
import {
  createDefaultNexusSkillProgress,
  getNexusSkillAwardForEstateAction,
  recordNexusSkillXp,
  type NexusSkillActionInput
} from './nexus-skill-progress';

const TILE_SIZE = WORLD_ART_STYLE.tileSize;
// Pixel art is sampled on integer screen coordinates; keep the camera at native zoom.
const WORLD_CHARACTER_PIXEL_SCALE = 2;
// Native voxel actors are authored at 28px tall; reviewed source rigs use a
// 102px visible body (116px foot pivot minus the 14px transparent top margin).
// Both are normalized to the shared 110px Nexus City actor-height contract.
const NEXUS_CITY_NATIVE_CHARACTER_PIXEL_SCALE = NEXUS_CITY_VISUAL_SCALE.actorHeightPx / 28;
const NEXUS_CITY_NPC_NAME_LABEL_OFFSET_Y = -NEXUS_CITY_VISUAL_SCALE.actorHeightPx - NEXUS_CITY_VISUAL_SCALE.actorNameLabelGapPx;
const NEXUS_CITY_NPC_LIFE_BUBBLE_OFFSET_Y = -NEXUS_CITY_VISUAL_SCALE.actorHeightPx - NEXUS_CITY_VISUAL_SCALE.actorLifeBubbleGapPx;
const NEXUS_INTERIOR_DEFAULT_AVATAR_SCALE = 1.2;

function getNexusCityProceduralFixtureDisplayScale(type:string):number {
  switch(type) {
    case 'flower-bed': case 'shrub': case 'planter': case 'rock': case 'reeds':
    case 'fern': case 'mushroom-cluster': case 'mossy-stone': case 'herb-patch':
    case 'wildflower-island': case 'clover-patch': case 'berry-bush':
    case 'cattails': case 'lily-pad': case 'fallen-log': case 'flower-arch':
      return NEXUS_CITY_VISUAL_SCALE.fixtureSmall;
    case 'residential-house':
      return 0.72;
    case 'bench': case 'lamp': case 'sign': case 'fountain': case 'notice-board':
    case 'cafe-table': case 'star-lantern': case 'astral-crystal': case 'astral-orrery':
    case 'songbird': case 'butterfly': case 'rabbit': case 'squirrel': case 'pond-fish':
    case 'bird-nest': case 'firefly-cluster': case 'festival-bunting': case 'harvest-crate':
    case 'pumpkin-crate': case 'star-map-table': case 'snowman':
      return NEXUS_CITY_VISUAL_SCALE.fixtureMedium;
    default:
      return 1;
  }
}
const NEXUS_NPC_INTERACTION_RANGE = 4;

interface PlaySceneData {
  world?: unknown;
  arrivalWorldName?:string;
  returnedToNexusCity?:boolean;
}

interface TerrainRenderChunk {
  graphic: Phaser.GameObjects.Graphics;
  startX: number;
  startY: number;
  width: number;
  height: number;
}

interface RemotePlayerVisual {
  container: Phaser.GameObjects.Container;
  graphic: Phaser.GameObjects.Graphics;
  shadow: Phaser.GameObjects.Graphics;
  label: Phaser.GameObjects.Text;
  characterId: string;
  targetX: number;
  targetY: number;
  targetCell: AvatarPosition;
  depth: number;
  facing: ActorFacingDirection;
  walkFrame: number;
  lastFrameAt: number;
  emoteVersion: number;
}

function dispatchWindowEvent<T>(name: string, detail: T): void {
  window.dispatchEvent(new CustomEvent<T>(name, { detail }));
}

const INTERACTION_COPY: Record<DecorationType, string> = {
  tree: 'A quiet tree. Its leaves move gently in the breeze.',
  house: 'A little home. Its roof and windows look warm in the afternoon light.',
  'land-plot': 'An empty homestead lot. Buy this land, gather materials and build your own home here.',
  flower: 'A little flower. Someone must have planted it here.',
  portal: 'A multiverse gateway. Stand close and interact to inspect its destination.',
  npc: 'Mira: Hi, traveler! Every tiny corner of this world can become a lovely adventure. Shall we explore together?',
  npc_mira: getWorldCharacter('npc_mira').greeting,
  npc_pip: getWorldCharacter('npc_pip').greeting,
  npc_mochi: getWorldCharacter('npc_mochi').greeting,
  npc_lumi: getWorldCharacter('npc_lumi').greeting,
  npc_fern: getWorldCharacter('npc_fern').greeting,
  npc_bram: getWorldCharacter('npc_bram').greeting,
  npc_nori: getWorldCharacter('npc_nori').greeting,
  npc_tofu: getWorldCharacter('npc_tofu').greeting,
  npc_kiko: getWorldCharacter('npc_kiko').greeting,
  npc_puddle: getWorldCharacter('npc_puddle').greeting,
  npc_wisp: getWorldCharacter('npc_wisp').greeting,
  npc_sunny: getWorldCharacter('npc_sunny').greeting,
  ...Object.fromEntries(WORLD_CHARACTERS.map((character) => [character.id, character.greeting]))
} as Record<DecorationType, string>;

function isNpcDecoration(decoration: WorldDocument['decorations'][number]): boolean {
  return decoration.type === 'npc' || isWorldCharacterId(decoration.type);
}

function copyWorldForPlay(world: WorldDocument): WorldDocument {
  return {
    ...world,
    tiles: world.tiles.map((row) => [...row]),
    decorations: world.decorations.map((decoration) => ({ ...decoration }))
  };
}

function npcArtFacesLeft(facing: ActorFacingDirection): boolean {
  return npcCharacterArtFacesLeft(facing);
}

/** Keep non-Nexus sprite-sheet worlds compatible with the native Nexus action set. */
function toSpriteSheetNpcAction(action:CharacterActionState):NpcCharacterAction{
  switch(action){
    case 'read':
    case 'garden':
    case 'cook':
    case 'fish':
      return 'work_craft';
    case 'stargaze':
    case 'celebrate':
      return 'emote';
    default:
      return action;
  }
}

export class PlayScene extends Phaser.Scene {
  private world!: WorldDocument;
  private position!: AvatarPosition;
  private worldTerrainBaseGraphic?: Phaser.GameObjects.Graphics;
  private worldTerrainPathOverlay?: Phaser.GameObjects.Graphics;
  private worldTerrainChunks: TerrainRenderChunk[] = [];
  private worldTerrainSideChunks: TerrainRenderChunk[] = [];
  private nexusAmbientSprites: Phaser.GameObjects.Graphics[] = [];
  private nexusWeatherGraphic?: Phaser.GameObjects.Graphics;
  private nexusWeatherFrameMs = 0;
  private worldDecorationGraphics = new Map<string, Phaser.GameObjects.Graphics>();
  private worldDecorationImages = new Map<string, Phaser.GameObjects.Image>();
  private pendingNexusCityAssets = false;
  private pendingNexusRealmAssets = false;
  private cityFixtures:readonly LobbyCityFixture[] = [];
  private cityFixturesById = new Map<string,LobbyCityFixture>();
  private cityFixtureGraphics = new Map<string, Phaser.GameObjects.Graphics>();
  private cityTreeCanopyGraphics = new Map<string, Phaser.GameObjects.Graphics>();
  private cityFixtureImages = new Map<string, Phaser.GameObjects.Image>();
  private npcGraphics = new Map<string, Phaser.GameObjects.Graphics>();
  private npcShadowGraphics = new Map<string, Phaser.GameObjects.Graphics>();
  private npcActorImages = new Map<string, Phaser.GameObjects.Sprite>();
  private npcEmotionImages = new Map<string, Phaser.GameObjects.Sprite>();
  private npcEmotionStates = new Map<string, NpcCharacterEmotion>();
  private npcEmotionTimers = new Map<string, Phaser.Time.TimerEvent>();
  private npcDetailPanels = new Map<string, Phaser.GameObjects.Container>();
  private npcDetailTimers = new Map<string, Phaser.Time.TimerEvent>();
  private pendingNpcCharacterIds: string[] = [];
  private npcNameLabels = new Map<string, Phaser.GameObjects.Text>();
  private npcLifeBubbleLabels = new Map<string, Phaser.GameObjects.Text>();
  private npcLifeBubbleTimers = new Map<string, Phaser.Time.TimerEvent>();
  private npcRoutineLastEmoteAt = new Map<string, number>();
  private npcRoutineActions = new Map<string, CharacterActionState>();
  private npcRoutineMoodActions = new Map<string, string>();
  private npcActionOverrides = new Map<string, { action: CharacterActionState; expiresAt: number }>();
  private npcPoseSignatures = new Map<string, string>();
  private npcNextBlinkAt = new Map<string, number>();
  private npcBlinkUntil = new Map<string, number>();
  private npcPlayerReactionAt = new Map<string, number>();
  private npcBarkCooldowns = new Map<string, number>();
  private npcSocialPauseUntil = new Map<string, number>();
  private npcActorContainers = new Map<string, Phaser.GameObjects.Container>();
  /** Residents who have reached home and are sleeping inside, not in the street. */
  private npcIndoorResidents = new Set<string>();
  private npcFacings = new Map<string, ActorFacingDirection>();
  private nearbyPromptKey = '';
  private nexusInteriorOverlay?: Phaser.GameObjects.Container;
  private nexusInteriorPlayer?: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite;
  private nexusInteriorPosition?: {x:number;y:number};
  private nexusInteriorLayout?: NexusInteriorLayout;
  private nexusInteriorRoomScale = 1;
  private nexusInteriorUsesDefaultAvatar = false;
  private nexusInteriorFacing: AvatarDirection = 'down';
  private nexusInteriorWalkTimer?: Phaser.Time.TimerEvent;
  private coopNavigationTimer?: Phaser.Time.TimerEvent;
  private coopNavigationGraphics?: Phaser.GameObjects.Graphics;
  private coopNavigationPath: AvatarPosition[] = [];
  private coopNavigationIsCoop = false;
  private navigationArrivalMessage = '';
  private nexusInteriorRestoreVisibility?: {
    avatarImage:boolean;avatarGraphics:boolean;avatarShadowGraphics:boolean;avatarNameLabel:boolean;playerEmoteLabel:boolean;
  };
  private remotePlayers = new Map<string, RemotePlayerVisual>();
  private avatarGraphics!: Phaser.GameObjects.Graphics;
  private avatarShadowGraphics?: Phaser.GameObjects.Graphics;
  private avatarNameLabel?: Phaser.GameObjects.Text;
  private playHud?: PlayHud;
  private hudInventoryRefreshMs = 0;
  private avatarImage?: Phaser.GameObjects.Image;
  private avatarTextureKey?: string;
  private profile: PlayerProfile = createDefaultPlayerProfile();
  private activePlayerCharacter: PlayerCharacter | null = null;
  private worldClock: WorldClockState = createDefaultWorldClock();
  private dailyActivityActionSequence = 0;
  private dialogueProgress = new Map<string, number>();
  private atmosphereTimer?: Phaser.Time.TimerEvent;
  private worldClockSyncTimer?: Phaser.Time.TimerEvent;
  private worldClockSyncBusy = false;
  private worldClockSyncGeneration = 0;
  private worldClockSyncInFlightAction?: WorldClockSyncAction;
  private worldClockSyncPendingActions: QueuedWorldClockSyncAction[] = [];
  private worldClockUncheckpointedMs = 0;
  private currentAtmosphere?: WorldAtmosphere;
  private npcIdleTimer?: Phaser.Time.TimerEvent;
  private npcDecorationsById = new Map<string, PlacedDecoration>();
  private npcHomePositions = new Map<string, AvatarPosition>();
  private npcPreviousPositions = new Map<string, AvatarPosition>();
  private npcWanderSteps = new Map<string, number>();
  private npcWanderCursor = 0;
  private npcLastSocialTickAt = Number.NEGATIVE_INFINITY;
  private npcLastMovementUiAt = Number.NEGATIVE_INFINITY;
  private npcAttendanceMinute = Number.NEGATIVE_INFINITY;
  private npcPendingDestinations = new Map<string, AvatarPosition>();
  private npcAttendanceByResident = new Map<string, ReturnType<typeof getNexusNpcEventAttendance>[number]>();
  private isShuttingDown = false;
  private npcLanguage: NpcChatLanguage = 'en';
  private runtimeX = 0;
  private runtimeY = 0;
  private previousRuntimeX = 0;
  private previousRuntimeY = 0;
  private renderX = 0;
  private renderY = 0;
  private movementAccumulatorMs = 0;
  private walkAnimationAccumulatorMs = 0;
  private heldDirections = new Set<AvatarDirection>();
  private keyboardTaps = new KeyboardTapTracker();
  private heldRun = false;
  private walkFrame = 0;
  private facing: ActorFacingDirection = 'down';
  private lastPlayerMovedAt = 0;
  private playerNextBlinkAt = 0;
  private playerBlinkUntil = 0;
  private playerEmoteUntil = 0;
  private playerEmote: NpcEmote | null = null;
  private playerLastVisualAction: CharacterActionState = 'idle';
  private playerEmoteLabel?: Phaser.GameObjects.Text;
  private playerEmoteBubbleTimer?: Phaser.Time.TimerEvent;

  constructor() {
    super({ key: 'PlayScene' });
  }

  init(data: PlaySceneData = {}): void {
    const candidate = data.world;
    const candidateWorldId = typeof candidate === 'object' && candidate !== null && 'id' in candidate &&
      typeof candidate.id === 'string' ? candidate.id : null;
    this.pendingNexusCityAssets = candidateWorldId === 'astrix-multiverse-lobby';
    this.pendingNexusRealmAssets = candidateWorldId !== null &&
      getNexusRealmIdForWorldDocument(candidateWorldId) !== null;
    const rawWorld = candidate as { decorations?: unknown[] } | null;
    const decorations = Array.isArray(rawWorld?.decorations) ? rawWorld.decorations : [];
    // Load only exact/review-cleared resident rigs in Nexus City. Their
    // 128px source atlases are scaled to the same 64px foot-to-head height as
    // the native 16x32 renderer at 2x. Unverified IDs stay on native fallback.
    this.pendingNpcCharacterIds = this.pendingNexusCityAssets
      ? [...NEXUS_PLAYABLE_SOURCE_ART_IDS]
      : [...new Set(decorations.flatMap((item) => {
          if (!item || typeof item !== 'object' || !('type' in item) || typeof item.type !== 'string') return [];
          const id = item.type === 'npc' ? 'npc_mira' : item.type;
          return getNpcCharacterArtTextureKey(id) ? [id] : [];
        }))];
  }

  preload(): void {
    if (this.pendingNexusCityAssets || this.pendingNexusRealmAssets) {
      for (const source of NEXUS_CITY_ATLAS_SOURCES) {
        if (!this.textures.exists(source.key)) this.load.image(source.key, source.file);
      }
    }
    for (const source of getNpcCharacterArtSources(this.pendingNpcCharacterIds)) {
      if (!this.textures.exists(source.key)) this.load.image(source.key, source.file);
    }
  }

  create(data: PlaySceneData = {}): void {
    // A previous scene request may still be settling after shutdown. Isolate
    // every new PlayScene lifecycle so stale promises cannot write over it.
    this.worldClockSyncGeneration += 1;
    this.worldClockSyncBusy = false;
    this.worldClockSyncInFlightAction = undefined;
    this.worldClockSyncPendingActions = [];
    this.worldClockUncheckpointedMs = 0;
    this.isShuttingDown = false;
    this.npcLanguage = getSavedAppLanguage();
    this.avatarImage = undefined;
    this.avatarTextureKey = undefined;
    this.activePlayerCharacter = null;
    if (!isValidWorldDocument(data?.world)) {
      dispatchWindowEvent('astrix:world-status', { message: 'Could not open Play Mode: the active world is invalid.' });
      this.scene.start('WorldScene');
      return;
    }

    // Keep simulation movement ephemeral: NPCs can wander in Play Mode without
    // mutating the saved editor document or creating accidental save changes.
    this.world = copyWorldForPlay(data.world);
    this.cityFixtures=this.world.id==='astrix-multiverse-lobby'
      ? [...NEXUS_CITY_FIXTURES,...getNexusCityLandscapeFixtures(this.world,NEXUS_CITY_FIXTURES)] : [];
    this.cityFixturesById=new Map(this.cityFixtures.map(fixture=>[fixture.id,fixture]));
    document.documentElement.dataset.worldProjectionMode = this.usesNexusIsoProjection() ? 'isometric' : 'orthographic';
    document.documentElement.dataset.worldProjectionStyle = this.usesNexusIsoProjection() ? 'astrix-soft-isometric-2.5d' : 'orthographic-editor';
    document.documentElement.dataset.worldProjectionSurface='play';
    document.documentElement.dataset.worldProjectionWorldId = this.world.id;
    document.documentElement.dataset.worldProjectionWorldSize = `${this.world.width}x${this.world.height}`;
    document.documentElement.dataset.worldProjectionTileSize = '64x32';
    try {
      this.worldClock = setWorldClockPaused(readPlayerSave(window.localStorage).worldClock, document.hidden);
    } catch {
      this.worldClock = setWorldClockPaused(createDefaultWorldClock(), document.hidden);
    }
    this.npcDecorationsById.clear();
    this.npcIndoorResidents.clear();
    document.documentElement.dataset.nexusIndoorResidentCount='0';
    this.npcHomePositions.clear();
    this.npcPreviousPositions.clear();
    this.npcWanderSteps.clear();
    this.npcFacings.clear();
    this.npcRoutineLastEmoteAt.clear();
    this.npcRoutineActions.clear();
    this.npcActionOverrides.clear();
    this.npcPoseSignatures.clear();
    this.npcNextBlinkAt.clear();
    this.npcBlinkUntil.clear();
    this.npcPlayerReactionAt.clear();
    this.npcBarkCooldowns.clear();
    this.npcSocialPauseUntil.clear();
    this.npcRoutineMoodActions.clear();
    this.npcEmotionStates.clear();
    for (const timer of this.npcEmotionTimers.values()) timer.remove(false);
    this.npcEmotionTimers.clear();
    for (const timer of this.npcLifeBubbleTimers.values()) timer.remove(false);
    this.npcLifeBubbleTimers.clear();
    this.npcLifeBubbleLabels.clear();
    for (const container of this.npcActorContainers.values()) container.destroy(true);
    this.npcActorContainers.clear();
    this.npcIndoorResidents.clear();
    document.documentElement.dataset.nexusIndoorResidentCount='0';
    this.npcGraphics.clear();
    this.npcShadowGraphics.clear();
    for (const timer of this.npcDetailTimers.values()) timer.remove(false);
    this.npcDetailTimers.clear();
    this.npcDetailPanels.clear();
    document.documentElement.dataset.npcDetailsState='closed';
    this.npcActorImages.clear();
    this.npcEmotionImages.clear();
    this.npcNameLabels.clear();
    this.npcWanderCursor = 0;
    this.npcLastSocialTickAt = Number.NEGATIVE_INFINITY;
    this.npcLastMovementUiAt = Number.NEGATIVE_INFINITY;
    this.npcAttendanceMinute = Number.NEGATIVE_INFINITY;
    this.npcPendingDestinations.clear();
    this.npcAttendanceByResident.clear();
    this.miniMapIsOpen = false;
    this.lastMiniMapEmitAt = Number.NEGATIVE_INFINITY;
    for (const decoration of this.world.decorations) {
      if (!isNpcDecoration(decoration)) continue;
      this.npcDecorationsById.set(decoration.id, decoration);
      this.npcHomePositions.set(decoration.id, { x: decoration.x, y: decoration.y });
      this.npcPreviousPositions.set(decoration.id, { x: decoration.x, y: decoration.y });
      this.npcWanderSteps.set(decoration.id, 0);
    }
    this.profile = this.loadPlayerProfile();
    this.applySavedEstateBuildings();
    const savedPosition = getSavedPlayerPosition(this.profile, this.world);
    const safeSpawn = this.world.id === 'astrix-multiverse-lobby' && hasAvatarExit(this.world, NEXUS_CITY_SPAWN)
      ? NEXUS_CITY_SPAWN
      : findAvatarSpawn(this.world);
    this.position = savedPosition && hasAvatarExit(this.world, savedPosition) ? savedPosition : safeSpawn;
    if (!hasAvatarExit(this.world, this.position)) this.position = findAvatarSpawn(this.world);
    this.lastPlayerMovedAt = this.time.now;
    this.playerNextBlinkAt = this.time.now + 3_000 + (this.hashNpcId(this.profile.displayName) % 2_001);
    this.runtimeX = (this.position.x + 0.5) * TILE_SIZE;
    this.runtimeY = (this.position.y + 0.5) * TILE_SIZE;
    this.previousRuntimeX = this.runtimeX;
    this.previousRuntimeY = this.runtimeY;
    this.renderX = this.runtimeX;
    this.renderY = this.runtimeY;
    this.movementAccumulatorMs = 0;
    this.walkAnimationAccumulatorMs = 0;
    if (this.usesNexusIsoProjection()) {
      this.avatarShadowGraphics = this.add.graphics();
      drawNexusIsoGroundShadow(this.avatarShadowGraphics,0,0,NEXUS_CITY_VISUAL_SCALE.actorShadowWidthPx,NEXUS_CITY_VISUAL_SCALE.actorShadowHeightPx,0x263a35,0.42);
    }
    this.avatarGraphics = this.add.graphics().setDepth(2);
    this.avatarNameLabel = this.add.text(0, 0, this.profile.displayName, {
      fontFamily: 'monospace', fontSize: '10px', color: '#fff4cf',
      backgroundColor: '#24213b', padding: { x: 5, y: 3 },
      stroke: '#171322', strokeThickness: 2, fontStyle: 'bold'
    }).setOrigin(0.5, 1).setDepth(10);
    this.playerEmoteLabel = this.add.text(0, 0, '', {
      fontFamily: 'sans-serif', fontSize: '18px', color: '#fff4cf',
      backgroundColor: '#24213b', padding: { x: 5, y: 3 },
      stroke: '#171322', strokeThickness: 2
    }).setOrigin(0.5, 1).setDepth(11).setVisible(false);
    this.playHud = new PlayHud(this, this.world);
    this.hudInventoryRefreshMs = 0;
    try { this.playHud.updateInventory(readPlayerSave(window.localStorage).inventory); } catch { /* Preserve a readable empty HUD if a save is unavailable. */ }

    this.currentAtmosphere = getNexusWorldAtmosphere(this.getSimulationDate(), this.getActiveNexusPackId());
    if (this.pendingNexusCityAssets || this.pendingNexusRealmAssets) registerNexusCityArtTextures(this);
    registerNpcCharacterArtTextures(this, this.pendingNpcCharacterIds);
    this.drawWorld();
    this.drawNpcCharacters();
    this.drawAvatar();
    this.persistPlayerPosition();
    void this.loadPlayerAvatar();
    if (this.world.id === 'astrix-multiverse-lobby') {
      this.cameras.main.setZoom(getNexusCityCameraZoom(this.scale.displaySize.width));
      this.scale.on(Phaser.Scale.Events.RESIZE, this.handleViewportResize, this);
    }
    this.updateCameraBounds();
    this.centerCamera();
    this.updateWorldRenderVisibility();
    this.updateWorldAtmosphere();
    this.atmosphereTimer = this.time.addEvent({ delay: 30_000, loop: true, callback: this.updateWorldAtmosphere });
    this.npcIdleTimer = this.time.addEvent({
      delay: this.world.id === 'astrix-multiverse-lobby' ? 180 : 1_800,
      loop: true, callback: this.updateNpcIdleRoutines
    });

    if (this.world.id === 'astrix-multiverse-lobby' && isOnlineAccountConfigured()) {
      void this.syncOnlineWorldClock(getWorldClockVisibilityAction(document.hidden));
      this.worldClockSyncTimer = this.time.addEvent({
        delay: WORLD_CLOCK_SERVER_HEARTBEAT_INTERVAL_MS,
        loop: true,
        callback: () => { void this.syncOnlineWorldClock('tick'); }
      });
    }

    this.input.keyboard?.on('keydown', this.onKeyDown);
    this.input.keyboard?.on('keyup', this.onKeyUp);
    window.addEventListener('astrix:play-move', this.onPlayMove);
    window.addEventListener('astrix:play-move-start', this.onPlayMoveStart);
    window.addEventListener('astrix:play-move-stop', this.onPlayMoveStop);
    window.addEventListener('astrix:play-map-request', this.onPlayMapRequest);
    window.addEventListener('astrix:play-navigate-waypoint', this.onCoopNavigateStation);
    window.addEventListener('astrix:coop-navigate-station', this.onCoopNavigateStation);
    window.addEventListener('astrix:city-overview-request', this.onCityOverviewRequest);
    window.addEventListener('blur', this.clearHeldDirections);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    window.addEventListener('astrix:estate-action', this.onEstateAction);
    window.addEventListener('astrix:play-interact', this.onPlayInteract);
    window.addEventListener('astrix:play-emote', this.onPlayEmote);
    window.addEventListener('astrix:play-emotion', this.onPlayEmotion);
    window.addEventListener('astrix:play-npc-interaction', this.onPlayNpcInteraction);
    window.addEventListener('astrix:play-language', this.onPlayLanguage);
    window.addEventListener('astrix:world-clock-sleep', this.onWorldClockSleep);
    window.addEventListener('astrix:play-exit', this.onPlayExit);
    window.addEventListener('astrix:nexus-world-travel', this.onNexusWorldTravel);
    window.addEventListener('astrix:lobby-players', this.onLobbyPlayers);
    window.addEventListener('astrix:lobby-player-joined', this.onLobbyPlayerJoined);
    window.addEventListener('astrix:lobby-player-moved', this.onLobbyPlayerMoved);
    window.addEventListener('astrix:lobby-player-left', this.onLobbyPlayerLeft);
    window.addEventListener('astrix:lobby-player-emote', this.onLobbyPlayerEmote);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.removeWindowListeners);

    dispatchWindowEvent('astrix:play-lobby-state', { active: this.world.id === 'astrix-multiverse-lobby' });
    dispatchWindowEvent('astrix:world-clock', {
      worldTimeMs: this.worldClock.worldTimeMs,
      townDate: getWorldClockTownDate(this.worldClock),
      minuteOfDay: getWorldClockMinuteOfDay(this.worldClock),
      economyTimeSource: isOnlineAccountConfigured() ? 'live' : 'simulation',
      worldId: getNexusRealmIdForWorldDocument(this.world.id) ?? (this.world.id === 'astrix-multiverse-lobby' ? 'nexus-city' : this.world.id)
    });
    dispatchWindowEvent('astrix:play-state', { active: true });
    this.emitPosition();
    this.checkOwnerAccess();
    dispatchWindowEvent('astrix:play-interaction', {
      message: 'Explore your world. Use WASD or arrow keys to move; press E near an object to interact.'
    });
    if(data.arrivalWorldName){
      dispatchWindowEvent('astrix:play-interaction',{
        message:translateNexusCityCopy(
          'Entered {world}, a local preview world. Explore the paths and use the return gate to travel back to Nexus City.',
          this.npcLanguage,{world:translateNexusCityCopy(data.arrivalWorldName,this.npcLanguage)}
        )
      });
    }else if(data.returnedToNexusCity){
      dispatchWindowEvent('astrix:play-interaction',{
        message:translateNexusCityCopy(
          'Returned to Nexus City. Your position in each destination is saved separately.',
          this.npcLanguage
        )
      });
    }
  }



  private getActiveNexusPackId() {
    return getNexusRealmIdForWorldDocument(this.world.id) ?? 'nexus-city';
  }

  private getSimulationDate(): Date {
    const realmId = getNexusRealmIdForWorldDocument(this.world.id);
    if (realmId) return new Date(getNexusWorldClockView(this.worldClock, realmId).worldTimeMs);
    return getWorldClockDate(this.worldClock);
  }

  private onWorldClockSleep = (): void => {
    if (this.isShuttingDown || this.world.id !== 'astrix-multiverse-lobby') return;
    if (isOnlineAccountConfigured()) {
      void this.syncOnlineWorldClock('sleep');
      return;
    }
    this.worldClock = sleepUntilNextTownMorning(this.worldClock);
    this.persistWorldClock();
    this.updateWorldAtmosphere();
    dispatchWindowEvent('astrix:play-interaction', {
      message: translateNexusCityCopy('You rested until morning. A new town day is ready.', this.npcLanguage)
    });
  };

  private async syncOnlineWorldClock(
    action: WorldClockSyncAction,
    allowDuringShutdown = false
  ): Promise<void> {
    if (this.world.id !== 'astrix-multiverse-lobby' ||
        !isOnlineAccountConfigured() ||
        (this.isShuttingDown && !allowDuringShutdown)) return;
    if (this.worldClockSyncBusy) {
      this.worldClockSyncPendingActions = enqueueWorldClockSyncAction(
        this.worldClockSyncPendingActions,
        this.worldClockSyncInFlightAction,
        action,
        allowDuringShutdown
      );
      return;
    }

    const syncGeneration = this.worldClockSyncGeneration;
    this.worldClockSyncBusy = true;
    this.worldClockSyncInFlightAction = action;
    try {
      const client = getPlayerSaveCloudClient();
      const synced = await retryPlayerSaveVersionConflicts(async () => {
        // A conflicting save means this WorldClock transition was not
        // committed. Re-read the authoritative version before retrying so a
        // concurrent device's clock or gameplay writes are never overwritten.
        const remote = await client.get<PlayerSaveDocument>();
        if (syncGeneration !== this.worldClockSyncGeneration ||
            (this.isShuttingDown && !allowDuringShutdown)) return null;
        // Explicit cloud save creation remains user-controlled. Do not silently
        // import offline economy or local XP into a new account's authoritative save.
        if (!remote.save) return null;
        return client.syncWorldClock<PlayerSaveDocument>(remote.version, action);
      });
      if (!synced || syncGeneration !== this.worldClockSyncGeneration) return;
      const nextSave = parsePlayerSave(JSON.stringify(synced.save));
      const localSave = readPlayerSave(window.localStorage);
      writePlayerSave(window.localStorage, mergeAuthoritativeWorldClock(localSave, nextSave.worldClock));
      this.worldClock = nextSave.worldClock;
      this.worldClockUncheckpointedMs = 0;
      if (!this.isShuttingDown) {
        this.updateWorldAtmosphere();
        dispatchWindowEvent('astrix:world-clock', {
          worldTimeMs: this.worldClock.worldTimeMs,
          townDate: getWorldClockTownDate(this.worldClock),
          minuteOfDay: getWorldClockMinuteOfDay(this.worldClock),
          economyTimeSource: 'server-simulation',
          worldId: 'nexus-city'
        });
        if (action === 'sleep') {
          dispatchWindowEvent('astrix:play-interaction', {
            message: translateNexusCityCopy('You rested until morning. A new town day is ready.', this.npcLanguage)
          });
        }
      }
    } catch (error) {
      // Only non-retryable failures reach this handler. A later scheduled
      // heartbeat will fetch the latest authoritative clock without replaying
      // an action whose server outcome may be unknown.
      // Errors from a previous scene must not surface in the newly opened scene.
      if (syncGeneration === this.worldClockSyncGeneration &&
          action !== 'tick' && !this.isShuttingDown) {
        dispatchWindowEvent('astrix:world-status', {
          message: error instanceof Error
            ? error.message
            : 'The online town clock could not be synchronized.'
        });
      }
    } finally {
      // Never let an older scene completion reset the in-flight state of a
      // newer scene or drain its queue with a stale pause/heartbeat action.
      if (syncGeneration === this.worldClockSyncGeneration) {
        this.worldClockSyncBusy = false;
        this.worldClockSyncInFlightAction = undefined;
        const queued = takeNextWorldClockSyncAction(
          this.worldClockSyncPendingActions,
          this.isShuttingDown
        );
        this.worldClockSyncPendingActions = queued.remaining;
        if (queued.next) {
          void this.syncOnlineWorldClock(queued.next.action, queued.next.allowDuringShutdown);
        }
      }
    }
  }

  private advanceWorldClock(elapsedRealMs: number): void {
    if (document.hidden || this.worldClock.paused) return;
    const previousWorldTime = this.worldClock.worldTimeMs;
    this.worldClock = tickWorldClock(this.worldClock, elapsedRealMs);
    if (this.worldClock.worldTimeMs !== previousWorldTime) {
      this.worldClockUncheckpointedMs += this.worldClock.worldTimeMs - previousWorldTime;
      if (shouldCheckpointWorldClock(this.worldClockUncheckpointedMs)) {
        this.persistWorldClock();
      } else {
        this.publishWorldClock();
      }
    }
  }

  private persistWorldClock(): void {
    try {
      const save = readPlayerSave(window.localStorage);
      if (save.worldClock.worldTimeMs === this.worldClock.worldTimeMs &&
          save.worldClock.realMsRemainder === this.worldClock.realMsRemainder &&
          save.worldClock.paused === this.worldClock.paused) {
        this.worldClockUncheckpointedMs = 0;
        return;
      }
      writePlayerSave(window.localStorage, {
        ...save,
        worldClock: this.worldClock
      });
      this.worldClockUncheckpointedMs = 0;
      this.publishWorldClock();
    } catch {
      // Keep the in-memory clock moving; the next tick or visibility transition retries persistence.
    }
  }

  private publishWorldClock(): void {
    dispatchWindowEvent('astrix:world-clock', {
      worldTimeMs: this.worldClock.worldTimeMs,
      townDate: getWorldClockDate(this.worldClock).toISOString(),
      economyTimeSource: isOnlineAccountConfigured() ? 'live' : 'simulation',
      worldId: getNexusRealmIdForWorldDocument(this.world.id) ?? (this.world.id === 'astrix-multiverse-lobby' ? 'nexus-city' : this.world.id)
    });
  }

  /** Fixed 60 Hz player simulation with interpolated, pixel-aligned presentation. */
  override update(_time: number, delta: number): void {
    if (this.isShuttingDown) return;
    this.advanceWorldClock(delta);
    this.updateRemotePlayerMotion(delta);

    const clock = consumeFixedSteps(this.movementAccumulatorMs, delta);
    this.movementAccumulatorMs = clock.accumulatorMs;
    let appearanceChanged = false;

    for (let step = 0; step < clock.steps; step += 1) {
      this.previousRuntimeX = this.runtimeX;
      this.previousRuntimeY = this.runtimeY;
      const previousFacing = this.facing;
      const previousWalkFrame = this.walkFrame;
      this.simulatePlayerStep(1000 / 60);
      appearanceChanged ||= previousFacing !== this.facing || previousWalkFrame !== this.walkFrame;
    }

    this.renderX = this.previousRuntimeX +
      (this.runtimeX - this.previousRuntimeX) * clock.alpha;
    this.renderY = this.previousRuntimeY +
      (this.runtimeY - this.previousRuntimeY) * clock.alpha;

    if (appearanceChanged) this.drawAvatar();
    else this.positionAvatarVisual();
    this.updatePlayerVisualAnimation();
    this.updateNpcVisualAnimations();
    this.updateWorldRenderVisibility();
    this.updateNexusViewportWeather(_time);
    this.hudInventoryRefreshMs += Math.max(0, delta);
    if (this.hudInventoryRefreshMs >= 750) {
      this.hudInventoryRefreshMs %= 750;
      try { this.playHud?.updateInventory(readPlayerSave(window.localStorage).inventory); } catch { /* Keep the last known inventory display. */ }
    }
  }

  /** One deterministic player/collision/animation step. */
  private simulatePlayerStep(stepMs: number): void {
    // The city actor is frozen while a separate walkable room is open.
    if(this.nexusInteriorOverlay)return;
    let dx = 0;
    let dy = 0;
    if (this.heldDirections.has('left')) dx -= 1;
    if (this.heldDirections.has('right')) dx += 1;
    if (this.heldDirections.has('up')) dy -= 1;
    if (this.heldDirections.has('down')) dy += 1;

    if (dx === 0 && dy === 0) {
      this.walkAnimationAccumulatorMs = 0;
      this.walkFrame = 0;
      return;
    }

    const length = Math.hypot(dx, dy);
    dx /= length;
    dy /= length;
    this.facing = resolveFacingDirection(dx, dy);

    const speed = this.heldRun
      ? WORLD_MOVEMENT_STYLE.runSpeedPixelsPerSecond
      : WORLD_MOVEMENT_STYLE.walkSpeedPixelsPerSecond;
    const step = speed * stepMs / 1000;
    let nextX = Math.max(
      TILE_SIZE * 0.5,
      Math.min(this.world.width * TILE_SIZE - TILE_SIZE * 0.5, this.runtimeX + dx * step)
    );
    let nextY = Math.max(
      TILE_SIZE * 0.5,
      Math.min(this.world.height * TILE_SIZE - TILE_SIZE * 0.5, this.runtimeY + dy * step)
    );

    const currentCellX = Math.floor(this.runtimeX / TILE_SIZE);
    const currentCellY = Math.floor(this.runtimeY / TILE_SIZE);
    const candidateCellX = Math.floor(nextX / TILE_SIZE);
    const candidateCellY = Math.floor(nextY / TILE_SIZE);
    if (candidateCellX !== currentCellX &&
        (!this.canTraverseWorldCells(
           {x:currentCellX,y:currentCellY},{x:candidateCellX,y:currentCellY}
         ) ||
         !isAvatarCellWalkable(this.world, { x: candidateCellX, y: currentCellY }) ||
         this.isNpcDestinationReserved({ x: candidateCellX, y: currentCellY }))) {
      nextX = this.runtimeX;
    }
    const resolvedCellX = Math.floor(nextX / TILE_SIZE);
    if (candidateCellY !== currentCellY &&
        (!this.canTraverseWorldCells(
           {x:resolvedCellX,y:currentCellY},{x:resolvedCellX,y:candidateCellY}
         ) ||
         !isAvatarCellWalkable(this.world, { x: resolvedCellX, y: candidateCellY }) ||
         this.isNpcDestinationReserved({ x: resolvedCellX, y: candidateCellY }))) {
      nextY = this.runtimeY;
    }

    const moving = nextX !== this.runtimeX || nextY !== this.runtimeY;
    if (!moving) {
      this.walkAnimationAccumulatorMs = 0;
      this.walkFrame = 0;
      return;
    }

    this.runtimeX = nextX;
    this.runtimeY = nextY;
    const nextCell = {
      x: Math.floor(this.runtimeX / TILE_SIZE),
      y: Math.floor(this.runtimeY / TILE_SIZE)
    };
    if (nextCell.x !== this.position.x || nextCell.y !== this.position.y) {
      this.position = nextCell;
      this.lastPlayerMovedAt = this.time.now;
      this.persistPlayerPosition();
      this.emitPosition();
    }

    this.walkAnimationAccumulatorMs += stepMs;
    const frameInterval = this.heldRun
      ? WORLD_MOVEMENT_STYLE.runFrameIntervalMs
      : WORLD_MOVEMENT_STYLE.walkFrameIntervalMs;
    if (this.walkAnimationAccumulatorMs >= frameInterval) {
      this.walkFrame = this.walkFrame % 4 + 1;
      this.walkAnimationAccumulatorMs %= frameInterval;
    }
  }

  private onCityOverviewRequest = (event: Event): void => {
    if (this.world.id !== 'astrix-multiverse-lobby') return;
    this.cityOverview = (event as CustomEvent<{ enabled?: boolean }>).detail?.enabled === true;
    this.playHud?.setCityOverview(this.cityOverview);
    if (this.cityOverview) this.showCityOverview();
    else {
      this.cameras.main.setZoom(getNexusCityCameraZoom(this.scale.displaySize.width));
      this.updateCameraBounds();
      this.centerCamera();
    }
    document.documentElement.dataset.nexusCityOverview = String(this.cityOverview);
    dispatchWindowEvent('astrix:city-overview-state', { enabled: this.cityOverview });
  };

  private showCityOverview(): void {
    const bounds = getNexusIsoWorldBounds(this.world.width, this.world.height);
    const camera = this.cameras.main;
    camera.useBounds = false;
    camera.setZoom(getNexusCityOverviewZoom(camera, bounds));
    camera.centerOn(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  }

  private stopCoopStationNavigation(): void {
    this.coopNavigationTimer?.remove(false);
    this.coopNavigationTimer = undefined;
    this.coopNavigationPath = [];
    this.coopNavigationGraphics?.clear().setVisible(false);
    delete document.documentElement.dataset.coopNavigationState;
    delete document.documentElement.dataset.playNavigationState;
    this.coopNavigationIsCoop = false;
    this.navigationArrivalMessage = '';
  }

  private drawCoopNavigationPath(): void {
    if (this.world.id !== 'astrix-multiverse-lobby' || !this.coopNavigationPath.length) {
      this.coopNavigationGraphics?.clear().setVisible(false);
      return;
    }
    const graphic = this.coopNavigationGraphics ??= this.add.graphics();
    graphic.clear().setVisible(true).setDepth(1_000_000);
    graphic.lineStyle(4, 0x9de2c1, 0.88);
    const points = this.coopNavigationPath.map((cell) => this.getWorldRenderPoint(
      (cell.x + 0.5) * TILE_SIZE,
      (cell.y + 0.5) * TILE_SIZE
    ));
    if (points.length) {
      const start = this.getWorldRenderPoint(
        (this.position.x + 0.5) * TILE_SIZE,
        (this.position.y + 0.5) * TILE_SIZE
      );
      graphic.beginPath().moveTo(start.x, start.y);
      for (const point of points) graphic.lineTo(point.x, point.y);
      graphic.strokePath();
      const target = points[points.length - 1]!;
      graphic.fillStyle(0xffd77e, 0.95).fillCircle(target.x, target.y, 9);
      graphic.lineStyle(2, 0x382f4b, 0.95).strokeCircle(target.x, target.y, 9);
    }
    document.documentElement.dataset.playNavigationState = 'active';
    if(this.coopNavigationIsCoop)document.documentElement.dataset.coopNavigationState = 'active';
    else delete document.documentElement.dataset.coopNavigationState;
  }

  private onCoopNavigateStation = (event: Event): void => {
    if (this.isShuttingDown || this.nexusInteriorOverlay || this.world.id !== 'astrix-multiverse-lobby') return;
    const detail = (event as CustomEvent<{
      x?:unknown;y?:unknown;radius?:unknown;label?:unknown;arrivalMessage?:unknown;source?:unknown;residentId?:unknown
    }>).detail;
    if (!Number.isInteger(detail?.x) || !Number.isInteger(detail?.y)) return;
    const residentId = typeof detail.residentId === 'string' && /^npc_[a-z0-9_-]{1,48}$/i.test(detail.residentId)
      ? detail.residentId : undefined;
    const liveResident = residentId
      ? this.world.decorations.find((item) => item.id === residentId && isNpcDecoration(item))
      : undefined;
    const target = liveResident
      ? { x: liveResident.x, y: liveResident.y }
      : { x: detail.x as number, y: detail.y as number };
    const radius = Number.isInteger(detail.radius) ? Math.max(0, Math.min(4, detail.radius as number)) : 1;
    this.stopCoopStationNavigation();
    this.coopNavigationIsCoop = event.type === 'astrix:coop-navigate-station' || detail.source === 'coop';
    const label = typeof detail.label === 'string' ? detail.label.slice(0,120) : '';
    this.navigationArrivalMessage = typeof detail.arrivalMessage === 'string'
      ? detail.arrivalMessage.slice(0,220)
      : this.coopNavigationIsCoop
        ? (this.npcLanguage === 'vi' ? 'Đã tới trạm nhiệm vụ. Hãy thực hiện hành động được yêu cầu.' : 'Objective station reached. Perform the requested action.')
        : (this.npcLanguage === 'vi' ? 'Đã tới '+(label||'địa điểm')+'.' : 'Reached '+(label||'your destination')+'.');
    const path = findAvatarPathInGrid(createAvatarWalkabilityGrid(this.world), this.position, target, radius);
    if (!path) {
      dispatchWindowEvent('astrix:play-interaction', {
        message: this.npcLanguage === 'vi'
          ? 'Không tìm được lối đi an toàn tới '+(label||'địa điểm')+'.'
          : 'No safe route to '+(label||'this destination')+' was found.'
      });
      return;
    }
    if (!path.length) {
      dispatchWindowEvent('astrix:play-interaction', {
        message: this.npcLanguage === 'vi' ? 'Bạn đã ở gần '+(label||'địa điểm')+'.' : 'You are already near '+(label||'your destination')+'.'
      });
      return;
    }
    this.coopNavigationPath = path;
    this.drawCoopNavigationPath();
    this.coopNavigationTimer = this.time.addEvent({
      delay: 220,
      loop: true,
      callback: () => {
        const next = this.coopNavigationPath[0];
        if (!next || this.isShuttingDown) {
          this.stopCoopStationNavigation();
          return;
        }
        const dx = next.x - this.position.x;
        const dy = next.y - this.position.y;
        const direction: AvatarDirection | null = dx === 1 && dy === 0 ? 'right'
          : dx === -1 && dy === 0 ? 'left'
            : dx === 0 && dy === 1 ? 'down'
              : dx === 0 && dy === -1 ? 'up' : null;
        if (!direction) {
          this.stopCoopStationNavigation();
          return;
        }
        const before = { ...this.position };
        this.move(direction);
        if (this.position.x === before.x && this.position.y === before.y) {
          this.stopCoopStationNavigation();
          dispatchWindowEvent('astrix:play-interaction', {
            message: this.npcLanguage === 'vi'
              ? 'Lối đi tới '+(label||'địa điểm')+' đã bị chặn. Hãy tự di chuyển.'
              : 'The route to '+(label||'your destination')+' is blocked. Move manually or choose another destination.'
          });
          return;
        }
        this.coopNavigationPath.shift();
        this.drawCoopNavigationPath();
        if (!this.coopNavigationPath.length) {
          const arrivalMessage=this.navigationArrivalMessage || 'Destination reached.';
          this.stopCoopStationNavigation();
          dispatchWindowEvent('astrix:play-interaction', { message: arrivalMessage });
        }
      }
    });
  };

  private onPlayMapRequest = (event: Event): void => {
    const detail = (event as CustomEvent<{ open?: boolean }>).detail;
    this.miniMapIsOpen = detail?.open === true;
    if (this.miniMapIsOpen) this.emitMiniMap(true);
  };

  private emitMiniMap(force = false): void {
    if (!this.miniMapIsOpen) return;
    const now = this.time.now;
    if (!force && now - this.lastMiniMapEmitAt < 750) return;
    this.lastMiniMapEmitAt = now;
    dispatchWindowEvent('astrix:play-map', {
      width: this.world.width,
      height: this.world.height,
      tiles: this.world.tiles,
      decorations: this.world.decorations.map((item) => ({ type: item.type, x: item.x, y: item.y })),
      player: { x: this.position.x, y: this.position.y }
    });
  }

  private findNearbyNpc(maxDistance=NEXUS_NPC_INTERACTION_RANGE):PlacedDecoration|undefined{
    return this.world.decorations
      .filter((npc)=>isNpcDecoration(npc)&&!this.npcIndoorResidents.has(npc.id))
      .map((npc)=>({npc,distance:Math.abs(npc.x-this.position.x)+Math.abs(npc.y-this.position.y)}))
      .filter((entry)=>entry.distance<=maxDistance)
      .sort((left,right)=>left.distance-right.distance||left.npc.id.localeCompare(right.npc.id))[0]?.npc;
  }

  /**
   * NPCs retain the normal conversation priority, but a portal directly under
   * the player's approach path must remain usable when a resident is nearby.
   * A closer resident still wins, preserving the existing social interaction.
   */
  private findPreferredNearbyTarget():PlacedDecoration|undefined{
    const npc=this.findNearbyNpc();
    const object=this.findNearbyInteractionTarget(2);
    if(npc&&object?.type==='house'&&getNexusBuildingDoorDistance(this.position,object)===0)return object;
    if(npc&&object?.type==='portal'){
      const npcDistance=Math.abs(npc.x-this.position.x)+Math.abs(npc.y-this.position.y);
      const portalDistance=Math.abs(object.x-this.position.x)+Math.abs(object.y-this.position.y);
      if(portalDistance<npcDistance)return object;
    }
    return npc??object;
  }

  private emitNearbyPrompt(): void {
    // A resident always wins over benches, signs, portals and foliage. The
    // prompt and social tray therefore describe the same character on touch.
    const target=this.findPreferredNearbyTarget();
    if(!target){
      if(this.nearbyPromptKey){
        this.nearbyPromptKey='';
        delete document.documentElement.dataset.nearbyInteractionType;
        delete document.documentElement.dataset.nearbyInteractionId;
        dispatchWindowEvent('astrix:play-nearby',null);
      }
      return;
    }
    const isNpc=isNpcDecoration(target);
    const name=isNpc
      ? getWorldCharacter(target.type==='npc'?'npc_mira':target.type).name
      : target.type==='land-plot'?'Empty homestead'
        : target.type==='portal'?MULTIVERSE_GATEWAYS.find((item)=>target.id.endsWith(item.id))?.title??'Gateway'
          : target.type==='house'?'Home'
            : target.type==='tree'?'Tree':'Flower';
    const action=isNpc?'Talk'
      : target.type==='land-plot'?'Buy land'
        : target.type==='portal'?'Explore'
          : target.type==='tree'||target.type==='flower'?'Gather':'Inspect';
    const key=target.id+':'+action;
    document.documentElement.dataset.nearbyInteractionType=isNpc?'npc':target.type;
    document.documentElement.dataset.nearbyInteractionId=target.id;
    this.nearbyPromptKey=key;
    // Re-emit even when the same NPC remains selected. Other UI panels can
    // close/reopen while residents move independently of the player.
    dispatchWindowEvent('astrix:play-nearby',{id:target.id,name,action,key:'E',isNpc});
  }

  private applySavedEstateBuildings(): void {
    if (this.world.id !== 'astrix-multiverse-lobby') return;
    try {
      const save = readPlayerSave(window.localStorage);
      for (const building of save.estate.buildings) {
        const plot = getEstatePlot(building.plotId);
        if (!plot) continue;
        this.world.decorations = this.world.decorations.filter((item) => item.id !== building.plotId);
        this.world.decorations.push({
          id: 'estate-house-' + building.style + '-' + building.plotId,
          type: 'house',
          x: plot.x,
          y: plot.y,
          rotation: 0,
          scale: 1,
          locked: true
        });
      }
    } catch {
      dispatchWindowEvent('astrix:play-interaction', {
        message: 'Your estate could not be loaded; the original world and Player Save were left unchanged.'
      });
    }
  }

  private async persistOnlineGroupHangout(
    residentIds: string[],
    kind: NpcHangoutKind
  ): Promise<void> {
    const cloud = getPlayerSaveCloudClient();
    const result = await retryPlayerSaveVersionConflicts(async () => {
      const remote = await cloud.get<PlayerSaveDocument>();
      if (!remote.save || remote.version < 1) {
        throw new Error('Create or upload your Player Save before saving online group memories.');
      }
      const rawVersion = (remote.save as { schemaVersion?: unknown }).schemaVersion;
      const remoteSave = parsePlayerSave(JSON.stringify(remote.save));
      let expectedVersion = remote.version;
      if (rawVersion !== 8) {
        const upgraded = await cloud.put(expectedVersion, remoteSave);
        expectedVersion = upgraded.version;
      }
      if (remoteSave.worldClock.paused) {
        throw new Error('Resume the shared town clock before saving an online group hangout.');
      }
      if (remoteSave.worldClock.schemaVersion !== 2 || remoteSave.worldClock.serverSyncAt === null) {
        const synchronized = await cloud.syncWorldClock<PlayerSaveDocument>(expectedVersion, 'resume');
        expectedVersion = synchronized.version;
      }
      return cloud.performSocialAction(expectedVersion, {
        type: 'group-hangout',
        residentIds,
        kind,
        language: this.npcLanguage
      });
    });
    const authoritative = parsePlayerSave(JSON.stringify(result.save));
    updatePlayerSave(window.localStorage, {
      friendAdventure: authoritative.friendAdventure,
      npcChat: authoritative.npcChat,
      worldClock: authoritative.worldClock
    });
    this.worldClock = authoritative.worldClock;
    this.updateWorldAtmosphere();
    dispatchWindowEvent('astrix:play-interaction', {
      message: this.npcLanguage === 'vi'
        ? 'Đã đồng bộ bond và ký ức buổi gặp nhóm cho ' + residentIds.length + ' cư dân.'
        : result.message
    });
  }
  private async persistOnlineResidentHangout(
    residentId: string,
    kind: NpcHangoutKind
  ): Promise<void> {
    const cloud = getPlayerSaveCloudClient();
    const result = await retryPlayerSaveVersionConflicts(async () => {
      const remote = await cloud.get<PlayerSaveDocument>();
      if (!remote.save || remote.version < 1) {
        throw new Error('Create or upload your Player Save before saving online resident memories.');
      }
      const rawVersion = (remote.save as { schemaVersion?: unknown }).schemaVersion;
      const remoteSave = parsePlayerSave(JSON.stringify(remote.save));
      let expectedVersion = remote.version;
      if (rawVersion !== 8) {
        const upgraded = await cloud.put(expectedVersion, remoteSave);
        expectedVersion = upgraded.version;
      }
      if (remoteSave.worldClock.paused) {
        throw new Error('Resume the shared town clock before saving a resident hangout.');
      }
      if (remoteSave.worldClock.schemaVersion !== 2 || remoteSave.worldClock.serverSyncAt === null) {
        const synchronized = await cloud.syncWorldClock<PlayerSaveDocument>(expectedVersion, 'resume');
        expectedVersion = synchronized.version;
      }
      return cloud.performSocialAction(expectedVersion, {
        type: 'hangout',
        residentId,
        kind,
        language: this.npcLanguage
      });
    });
    const authoritative = parsePlayerSave(JSON.stringify(result.save));
    updatePlayerSave(window.localStorage, {
      friendAdventure: authoritative.friendAdventure,
      npcChat: authoritative.npcChat,
      worldClock: authoritative.worldClock
    });
    this.worldClock = authoritative.worldClock;
    this.updateWorldAtmosphere();
    dispatchWindowEvent('astrix:play-interaction', {
      message: this.npcLanguage === 'vi'
        ? 'Đã đồng bộ kỷ niệm và bond của cư dân lên tài khoản.'
        : result.message
    });
  }
  private async persistOnlineResidentReply(
    residentId: string,
    replyId: 'listen' | 'cheer' | 'joke'
  ): Promise<void> {
    const cloud = getPlayerSaveCloudClient();
    const result = await retryPlayerSaveVersionConflicts(async () => {
      const remote = await cloud.get<PlayerSaveDocument>();
      if (!remote.save || remote.version < 1) {
        throw new Error('Create or upload your Player Save before saving online resident replies.');
      }
      const rawVersion = (remote.save as { schemaVersion?: unknown }).schemaVersion;
      const remoteSave = parsePlayerSave(JSON.stringify(remote.save));
      let expectedVersion = remote.version;
      if (rawVersion !== 8) {
        const upgraded = await cloud.put(expectedVersion, remoteSave);
        expectedVersion = upgraded.version;
      }
      if (remoteSave.worldClock.paused) {
        throw new Error('Resume the shared town clock before sending a resident reply.');
      }
      if (remoteSave.worldClock.schemaVersion !== 2 || remoteSave.worldClock.serverSyncAt === null) {
        const synchronized = await cloud.syncWorldClock<PlayerSaveDocument>(expectedVersion, 'resume');
        expectedVersion = synchronized.version;
      }
      return cloud.performSocialAction(expectedVersion, {
        type: 'reply',
        residentId,
        replyId
      });
    });
    const authoritative = parsePlayerSave(JSON.stringify(result.save));
    updatePlayerSave(window.localStorage, {
      friendAdventure: authoritative.friendAdventure,
      npcChat: authoritative.npcChat,
      worldClock: authoritative.worldClock
    });
    this.worldClock = authoritative.worldClock;
    this.updateWorldAtmosphere();
    dispatchWindowEvent('astrix:play-interaction', {
      message: this.npcLanguage === 'vi'
        ? 'Đã đồng bộ phản hồi và bond với cư dân lên tài khoản.'
        : result.message
    });
  }
  private onEstateAction = (event: Event): void => {
    const detail = (event as CustomEvent<PlayerEstateCloudAction>).detail;
    if (!detail || typeof detail.action !== 'string') return;
    void this.performEstateAction(detail);
  };

  private async performEstateAction(detail:PlayerEstateCloudAction):Promise<void>{
    let onlineTransactionCommitted = false;
    try {
      const localSave = readPlayerSave(window.localStorage);
      let result: EstateActionResult | NexusCityEconomyResult;

      if (isOnlineAccountConfigured()) {
        // Online purchases must be decided by Neon, never by browser-held coins.
        const cloudClient = getPlayerSaveCloudClient();
        const remote = await cloudClient.get<PlayerSaveDocument>();
        let expectedVersion = remote.version;

        if (remote.save === null) {
          // Offline XP is local-only. A new cloud account starts with clean,
          // server-owned skill progression rather than importing unverifiable XP.
          const initialCloudSave = {
            ...localSave,
            worldSystems: {
              ...localSave.worldSystems,
              skillProgress: createDefaultNexusSkillProgress()
            }
          };
          const created = await cloudClient.put(0, initialCloudSave);
          expectedVersion = created.version;
          const initializedClock = await cloudClient.syncWorldClock<PlayerSaveDocument>(expectedVersion, 'resume');
          expectedVersion = initializedClock.version;
        } else {
          // parsePlayerSave migrates supported v2-v7 documents to the current Player Save v8 shape.
          const rawCloudVersion = (remote.save as { schemaVersion?: unknown }).schemaVersion;
          const cloudSave = parsePlayerSave(JSON.stringify(remote.save));
          const localEconomy = JSON.stringify({
            estate: serializeEstateState(localSave.estate),
            inventory: serializeInventoryState(localSave.inventory),
            farm: serializeFarmState(localSave.farm)
          });
          const cloudEconomy = JSON.stringify({
            estate: serializeEstateState(cloudSave.estate),
            inventory: serializeInventoryState(cloudSave.inventory),
            farm: serializeFarmState(cloudSave.farm)
          });
          if (localEconomy !== cloudEconomy) {
            throw new Error('Your local and cloud coins, land or inventory differ. Use the Player Save sync panel to resolve this before an online estate action; neither copy was replaced.');
          }
          const localForCloudSync = {
            ...localSave,
            worldClock: cloudSave.worldClock,
            worldSystems: {
              ...localSave.worldSystems,
              skillProgress: cloudSave.worldSystems.skillProgress
            }
          };
          if (rawCloudVersion !== 8 || serializePlayerSave(cloudSave) !== serializePlayerSave(localForCloudSync)) {
            const synchronized = await cloudClient.put(remote.version, localForCloudSync);
            expectedVersion = synchronized.version;
          }
          if (cloudSave.worldClock.schemaVersion !== 2 || cloudSave.worldClock.serverSyncAt === null ||
              cloudSave.worldClock.paused) {
            const initializedClock = await cloudClient.syncWorldClock<PlayerSaveDocument>(expectedVersion, 'resume');
            expectedVersion = initializedClock.version;
          }
        }

        let action: PlayerEstateCloudAction;
        if (detail.action === 'buy-plot' && detail.plotId) {
          action = { action: 'buy-plot', plotId: detail.plotId };
        } else if (detail.action === 'buy-material' && detail.plotId && detail.materialId) {
          action = { action: 'buy-material', plotId: detail.plotId, materialId: detail.materialId, packs: detail.packs ?? 1 };
        } else if (detail.action === 'build-house' && detail.plotId && detail.style) {
          action = { action: 'build-house', plotId: detail.plotId, style: detail.style };
        } else if (
          detail.action === 'city-gather' || detail.action === 'city-buy-stock' ||
          detail.action === 'city-sell-stock' || detail.action === 'city-order' ||
          detail.action === 'city-festival' || detail.action === 'city-crop' ||
          detail.action === 'city-craft' || detail.action === 'city-sell-crafted'
        ) {
          action = detail;
        } else {
          throw new Error('Choose a valid town service action.');
        }

        // Keep a recovery copy before the one-time economy transaction.
        backupPlayerSaveBeforeCloudReplace(window.localStorage, serializePlayerSave(localSave));
        const committed = await retryPlayerSaveVersionConflicts(async (attempt) => {
          let actionVersion = expectedVersion;
          if (attempt > 0) {
            // A conflict means the previous action was not committed. Re-read
            // the latest cloud document but never push stale local social data
            // back over progress from the other device.
            const latest = await cloudClient.get<PlayerSaveDocument>();
            if (!latest.save || latest.version < 1) {
              throw new Error('The cloud Player Save changed while processing this action. Sync the account and retry.');
            }
            const latestRawSchemaVersion = (latest.save as { schemaVersion?: unknown }).schemaVersion;
            const latestSave = parsePlayerSave(JSON.stringify(latest.save));
            const latestEconomy = JSON.stringify({
              estate: serializeEstateState(latestSave.estate),
              inventory: serializeInventoryState(latestSave.inventory),
              farm: serializeFarmState(latestSave.farm)
            });
            if (latestEconomy !== JSON.stringify({
              estate: serializeEstateState(localSave.estate),
              inventory: serializeInventoryState(localSave.inventory),
              farm: serializeFarmState(localSave.farm)
            })) {
              throw new Error('Another device changed your coins, land or inventory. Sync the Player Save before retrying this estate action.');
            }
            if (latestRawSchemaVersion !== 8 || latestSave.worldClock.paused ||
                latestSave.worldClock.schemaVersion !== 2 || latestSave.worldClock.serverSyncAt === null) {
              throw new Error('The latest account save needs synchronization before this estate action can continue.');
            }
            actionVersion = latest.version;
          }
          return cloudClient.performEstateAction<PlayerSaveDocument>(actionVersion, action);
        });
        onlineTransactionCommitted = true;
        const nextSave = parsePlayerSave(JSON.stringify(committed.save));
        writePlayerSave(window.localStorage, nextSave);
        this.worldClock = nextSave.worldClock;
        this.profile = nextSave.profile;
        result = {
          ok: true,
          state: nextSave.estate,
          inventory: nextSave.inventory,
          farm: nextSave.farm,
          message: committed.message
        };
      } else {
        // Offline Preview/Play remains playable, but never claims to be cloud-secure.
        let actionResult:EstateActionResult|NexusCityEconomyResult;
        if(detail.action==='city-gather'||detail.action==='city-buy-stock'||
           detail.action==='city-sell-stock'||detail.action==='city-order'||detail.action==='city-festival'||detail.action==='city-crop'||detail.action==='city-craft'||detail.action==='city-sell-crafted'){
          actionResult=applyNexusCityEconomyAction(localSave.estate,localSave.inventory,detail as NexusCityEconomyAction,this.getSimulationDate(),localSave.farm,localSave.worldSystems.skillProgress);
        }else if(detail.action==='buy-plot'&&detail.plotId){
          actionResult=buyEstatePlot(localSave.estate,localSave.inventory,detail.plotId);
        }else if(detail.action==='buy-material'&&detail.materialId&&detail.plotId){
          actionResult=buyEstateMaterial(localSave.estate,localSave.inventory,detail.materialId,detail.packs??1);
        }else if(detail.action==='build-house'&&detail.plotId&&detail.style){
          actionResult=buildEstateHouse(localSave.estate,localSave.inventory,detail.plotId,detail.style);
        }else{
          throw new Error('Choose a valid estate or town service action.');
        }
        if (actionResult.ok) {
          const award = getNexusSkillAwardForEstateAction(
            detail as NexusSkillActionInput,
            this.getSimulationDate(),
            localSave.farm.planters['garden-planter']?.plantedDay ?? undefined
          );
          const worldSystems = award ? {
            ...localSave.worldSystems,
            skillProgress: recordNexusSkillXp(
              localSave.worldSystems.skillProgress,
              award.skillId,
              award.xp,
              award.actionId
            )
          } : localSave.worldSystems;
          updatePlayerSave(window.localStorage, {
            estate: actionResult.state,
            inventory: actionResult.inventory,
            farm: ('farm' in actionResult && actionResult.farm) ? actionResult.farm : localSave.farm,
            worldSystems
          });
        }
        result = actionResult;
      }

      if(result.ok&&detail.action==='build-house'){
        const plot = getEstatePlot(detail.plotId);
        const building = result.state.buildings.find((item) => item.plotId === detail.plotId);
        if (plot && building && !this.world.decorations.some((item) => item.id === 'estate-house-' + building.style + '-' + detail.plotId)) {
          const houseDecoration: WorldDocument['decorations'][number] = {
            id: 'estate-house-' + building.style + '-' + detail.plotId,
            type: 'house',
            x: plot.x,
            y: plot.y,
            rotation: 0,
            scale: 1,
            locked: true
          };
          const previousPlotGraphic = this.worldDecorationGraphics.get(detail.plotId);
          previousPlotGraphic?.destroy();
          this.worldDecorationGraphics.delete(detail.plotId);
          this.world.decorations = this.world.decorations.filter((item) => item.id !== detail.plotId);
          this.world.decorations.push(houseDecoration);
          // Only replace the one estate prop. Repainting 14,400 terrain tiles,
          // all NPCs and every city fixture here can block the Play Mode UI.
          this.drawWorldDecorationGraphic(houseDecoration);
          this.emitMiniMap();
        }
      }

      if (result.ok && detail.action === 'city-gather') {
        this.recordDailyActivityAction(['gather-materials'], detail.buildingId + ':' + detail.interactionId);
      }
      if (result.ok && detail.action === 'city-crop') {
        this.recordDailyActivityAction(['tend-garden'], detail.buildingId + ':' + detail.interactionId);
      }
      if (result.ok && detail.action === 'city-festival') {
        this.recordDailyActivityAction(['attend-festival'], undefined, detail.festivalId);
      }
      if (result.ok && detail.action === 'city-craft') {
        this.recordDailyActivityAction(['workshop-production'], detail.recipeId);
      }
      dispatchWindowEvent('astrix:play-interaction',{message:translateNexusCityCopy(result.message,this.npcLanguage)});
      if(detail.action==='city-gather'||detail.action==='city-buy-stock'||detail.action==='city-sell-stock'||detail.action==='city-order'||detail.action==='city-festival'||detail.action==='city-crop'||detail.action==='city-craft'||detail.action==='city-sell-crafted'){
        dispatchWindowEvent('astrix:city-economy-result',{
          ok:result.ok,
          message:translateNexusCityCopy(result.message,this.npcLanguage),
          buildingId:detail.buildingId,
          interactionId:detail.interactionId,
          ...(result.ok?{}:{code:result.code}),
          estate:result.state,
          inventory:result.inventory
        });
      }else{
        dispatchWindowEvent('astrix:estate-result',{
          ok:result.ok,
          message:result.message,
          ...('plotId' in detail?{plotId:detail.plotId}:{}),
          ...(!result.ok?{code:result.code}:{}),
          estate:result.state,
          inventory:result.inventory
        });
      }
    }catch(error){
      const isCityAction=detail.action==='city-gather'||detail.action==='city-buy-stock'||detail.action==='city-sell-stock'||detail.action==='city-order'||detail.action==='city-festival'||detail.action==='city-crop'||detail.action==='city-craft'||detail.action==='city-sell-crafted';
      const message=onlineTransactionCommitted
        ? 'The online transaction already completed on the server, but this browser could not refresh its local copy. Do not repeat it; use Download cloud Player Save to reconcile.'
        : error instanceof Error?error.message
          :'The economy update could not be saved. Your previous Player Save was preserved.';
      dispatchWindowEvent('astrix:play-interaction',{message:translateNexusCityCopy(message,this.npcLanguage)});
      if(isCityAction){
        dispatchWindowEvent('astrix:city-economy-result',{
          ok:false,message:translateNexusCityCopy(message,this.npcLanguage),
          buildingId:detail.buildingId,interactionId:detail.interactionId
        });
      }else{
        dispatchWindowEvent('astrix:estate-result',{ok:false,message});
      }
    }
  }

  private checkOwnerAccess(): void {
    if (!isOnlineAccountConfigured()) return;
    void getPlayerSafetyClient().getOwnerAdminRole().then((role) => {
      if (!this.isShuttingDown) dispatchWindowEvent('astrix:play-owner-state', role);
    }).catch(() => {
      // Non-owners and previews stay in normal Player Mode without an admin UI.
    });
  }

  private refreshNexusCityAmbientEffects():void{
    for(const sprite of this.nexusAmbientSprites){this.tweens.killTweensOf(sprite);sprite.destroy();}
    this.nexusAmbientSprites=[];
    if(!this.usesNexusIsoProjection()||!this.currentAtmosphere)return;

    // Draw deterministic native pixels instead of stretching atlas crops into
    // diagonal streaks across the meadow. Each effect follows the shared
    // World Clock's season, weather and day-part.
    const effect=this.currentAtmosphere.dayPart==='night' ? 'night-star'
      : this.currentAtmosphere.season==='spring' ? 'spring-petal'
        : this.currentAtmosphere.season==='summer' ? 'summer-mote'
          : this.currentAtmosphere.season==='autumn' ? 'autumn-leaf' : 'winter-snow';
    const anchors=effect==='winter-snow'
      ? [{x:24,y:46},{x:72,y:88},{x:108,y:58}]
      : [{x:12,y:36},{x:38,y:84},{x:84,y:48},{x:108,y:104}];
    const alpha=this.currentAtmosphere.weather==='misty'?0.34
      :this.currentAtmosphere.weather==='drizzle'?0.46
        :this.currentAtmosphere.dayPart==='night'?0.62
          :effect==='winter-snow'?0.42:0.5;

    for(let index=0;index<anchors.length;index++){
      const anchor=anchors[index]!;
      const worldX=(anchor.x+0.5)*TILE_SIZE,worldY=(anchor.y+0.5)*TILE_SIZE;
      const point=this.getWorldRenderPoint(worldX,worldY);
      const graphic=this.add.graphics().setPosition(point.x,point.y-12);
      drawNexusIsoAmbientEffect(graphic,0,0,effect,index,alpha);
      graphic.setDepth(this.getWorldRenderDepth(worldX,worldY)+0.25);
      this.nexusAmbientSprites.push(graphic);
      this.tweens.add({
        targets:graphic,y:point.y-16,duration:2_800+(index%3)*450,
        yoyo:true,repeat:-1,ease:'Sine.InOut'
      });
    }
    if(this.currentAtmosphere.dayPart==='night'||this.currentAtmosphere.dayPart==='evening'){
      // Warm pools follow the existing lamps and share their depth ordering.
      for(const fixture of this.cityFixtures){
        if(fixture.type!=='lamp'&&fixture.type!=='star-lantern')continue;
        const worldX=(fixture.x+0.5)*TILE_SIZE,worldY=(fixture.y+0.5)*TILE_SIZE;
        const point=this.getWorldRenderPoint(worldX,worldY);
        const glow=this.add.graphics().setPosition(point.x,point.y)
          .setDepth(this.getWorldRenderDepth(worldX,worldY)+0.15);
        const strength=this.currentAtmosphere.dayPart==='night'?1:0.55;
        glow.fillStyle(0xffcf79,0.09*strength).fillEllipse(0,5,52,21);
        glow.fillStyle(0xffdb8e,0.12*strength).fillEllipse(0,-16,30,24);
        glow.fillStyle(0xffe6a8,0.16*strength).fillEllipse(0,-16,16,14);
        this.nexusAmbientSprites.push(glow);
      }
    }
  }

  /** Weather is drawn in the current camera view and remains independent of seasonal scenery. */
  private updateNexusViewportWeather(time:number):void{
    const weather=this.currentAtmosphere?.weather;
    if(this.world.id!=='astrix-multiverse-lobby'||this.nexusInteriorOverlay||
       (weather!=='drizzle'&&weather!=='misty')){
      this.nexusWeatherGraphic?.setVisible(false);
      return;
    }
    if(time-this.nexusWeatherFrameMs<66 && this.nexusWeatherGraphic?.visible)return;
    this.nexusWeatherFrameMs=time;
    const camera=this.cameras.main,view=camera.worldView,zoom=camera.zoom;
    if(!view.width||!view.height||!Number.isFinite(zoom)||zoom<=0)return;
    const graphic=this.nexusWeatherGraphic??=this.add.graphics().setDepth(1_000_000);
    graphic.clear().setVisible(true).setPosition(view.x,view.y).setScale(1/zoom);
    if(weather==='drizzle'){
      for(const drop of getNexusRainFrame(camera.width,camera.height,time)){
        graphic.lineStyle(1,0xbcd7e7,drop.opacity);
        graphic.beginPath().moveTo(drop.x,drop.y).lineTo(drop.x-drop.length*0.27,drop.y+drop.length).strokePath();
      }
    }else{
      for(const band of getNexusMistFrame(camera.width,camera.height,time)){
        graphic.fillStyle(0xd9e8e4,band.opacity);
        graphic.fillRect(band.x,band.y,band.width,band.height);
        graphic.fillStyle(0xe7f2ec,band.opacity*0.6);
        graphic.fillRect(band.x+band.width*0.12,band.y-3,band.width*0.72,5);
      }
    }
  }

  private updateWorldAtmosphere = (): void => {
    const previousSeason=this.currentAtmosphere?.season;
    const next = getNexusWorldAtmosphere(this.getSimulationDate(), this.getActiveNexusPackId());
    const changed = !this.currentAtmosphere ||
      this.currentAtmosphere.dayPart !== next.dayPart ||
      this.currentAtmosphere.weather !== next.weather ||
      this.currentAtmosphere.season !== next.season;
    const seasonChanged=previousSeason!==undefined&&previousSeason!==next.season;
    this.currentAtmosphere = next;
    dispatchWindowEvent('astrix:play-atmosphere', { ...next, worldId: this.world.id });
    if (!changed) {
      if(this.world.id==='astrix-multiverse-lobby'&&this.nexusAmbientSprites.length===0)this.refreshNexusCityAmbientEffects();
      return;
    }
    if(seasonChanged&&this.usesNexusIsoProjection()){
      // Seasonal terrain is a display layer. Rebuild only static map art when
      // the shared season changes; navigation, saved tiles and collision stay flat.
      this.drawWorld();
      this.updateWorldRenderVisibility();
    }
    if(this.world.id==='astrix-multiverse-lobby')this.refreshNexusCityAmbientEffects();

    // Repaint seasonal terrain and roof/window graphics; navigation and saved tiles remain untouched.
    for (const decoration of this.world.decorations) {
      if (decoration.type !== 'house') continue;
      const sprite = this.worldDecorationImages.get(decoration.id);
      if (sprite) {
        if (next.weather === 'drizzle') sprite.setTint(0xd3dce5);
        else if (next.dayPart === 'night') sprite.setTint(0xc9c7e4);
        else sprite.setTint(0xffffff);
        continue;
      }
      const graphic = this.worldDecorationGraphics.get(decoration.id);
      if (!graphic) continue;
      graphic.clear();
      const anchor = this.getDecorationGroundAnchor(decoration);
      const point = this.getWorldRenderPoint(anchor.x, anchor.y);
      const foundationAnchor = this.drawNexusProceduralBuildingFoundation(graphic, decoration);
      drawWorldDecoration(graphic, decoration.type, point.x, point.y, decoration.id, next);
      const depthAnchor = foundationAnchor ?? anchor;
      graphic.setDepth(this.getWorldRenderDepth(depthAnchor.x, depthAnchor.y) + 2);
    }
    this.updateNpcVisualAnimations();
  };

  private directionForKey(key: string): AvatarDirection | null {
    const directions: Record<string, AvatarDirection> = {
      arrowup: 'up', w: 'up', arrowdown: 'down', s: 'down',
      arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right'
    };
    return directions[key.toLowerCase()] ?? null;
  }

  private onKeyDown = (event: KeyboardEvent): void => {
    const target = event.target;
    if (target instanceof HTMLElement && (
      target.isContentEditable ||
      ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
    )) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    const key = event.key.toLowerCase();
    if(this.nexusInteriorOverlay){
      if(key==='escape'){
        event.preventDefault();
        this.closeNexusCityInterior();
        return;
      }
      if(key==='e'||key==='enter'){
        event.preventDefault();
        this.interactNexusCityInterior();
        return;
      }
      const interiorDirection=this.directionForKey(key);
      if(interiorDirection){
        event.preventDefault();
        if(!event.repeat)this.moveNexusCityInterior(interiorDirection);
      }
      return;
    }
    if (key === 'shift') {
      event.preventDefault();
      this.heldRun = true;
      return;
    }
    const direction = this.directionForKey(key);
    if (direction) {
      event.preventDefault();
      this.stopCoopStationNavigation();
      if (!event.repeat) this.keyboardTaps.press(direction, this.position);
      this.heldDirections.add(direction);
      return;
    }
    if (event.repeat) return;
    if (key === 'e' || key === 'enter') {
      event.preventDefault();
      this.interact();
    } else if (key === 'escape') {
      event.preventDefault();
      this.exitToBuild();
    }
  };

  private onKeyUp = (event: KeyboardEvent): void => {
    if (event.key.toLowerCase() === 'shift') this.heldRun = false;
    const direction = this.directionForKey(event.key);
    if (!direction) return;
    this.heldDirections.delete(direction);
    if (this.keyboardTaps.release(direction, this.position)) this.move(direction);
  };

  private clearHeldDirections = (): void => {
    this.heldDirections.clear();
    this.keyboardTaps.clear();
    this.heldRun = false;
    if (this.walkFrame !== 0) {
      this.walkFrame = 0;
      if (!this.isShuttingDown) this.drawAvatar();
    }
  };

  private onVisibilityChange = (): void => {
    if (document.hidden) this.clearHeldDirections();
    this.worldClock = setWorldClockPaused(this.worldClock, document.hidden);
    this.persistWorldClock();
    if (this.world.id === 'astrix-multiverse-lobby' && isOnlineAccountConfigured()) {
      void this.syncOnlineWorldClock(document.hidden ? 'pause' : 'resume');
    }
  };

  private onPlayMoveStart = (event: Event): void => {
    const direction = (event as CustomEvent<AvatarDirection>).detail;
    if (direction !== 'up' && direction !== 'down' && direction !== 'left' && direction !== 'right') return;
    this.stopCoopStationNavigation();
    // A room has its own bounded movement grid and never changes the saved city
    // coordinates. A tap advances one interior step; city movement remains held.
    if(this.nexusInteriorOverlay){
      this.moveNexusCityInterior(direction);
      return;
    }
    // Start with an immediate grid step so pointer/touch holds respond without
    // waiting for the next RAF simulation tick. Continue smoothly while held.
    if (!this.heldDirections.has(direction)) this.move(direction);
    this.heldDirections.add(direction);
  };

  private onPlayMoveStop = (event: Event): void => {
    const direction = (event as CustomEvent<AvatarDirection>).detail;
    if (direction === 'up' || direction === 'down' || direction === 'left' || direction === 'right') {
      this.heldDirections.delete(direction);
    }
  };

  private onPlayMove = (event: Event): void => {
    const direction = (event as CustomEvent<AvatarDirection>).detail;
    if (direction === 'up' || direction === 'down' || direction === 'left' || direction === 'right') {
      this.stopCoopStationNavigation();
      this.move(direction);
    }
  };

  private onPlayInteract = (): void => {
    if (this.cityOverview) {
      this.onCityOverviewRequest(new CustomEvent('astrix:city-overview-request', { detail: { enabled: false } }));
      return;
    }
    if(this.nexusInteriorOverlay){
      this.interactNexusCityInterior();
      return;
    }
    this.interact();
  };

  private onPlayEmote = (event: Event): void => {
    const emote = (event as CustomEvent<NpcEmote>).detail;
    if (emote !== 'wave' && emote !== 'heart' && emote !== 'dance' && emote !== 'cheer') return;
    const icons: Record<NpcEmote, string> = { wave: '👋', heart: '♡', dance: '♪', cheer: '✦' };
    this.playerEmote = emote;
    this.playerEmoteUntil = this.time.now + 1_200;
    this.drawAvatar();
    this.showPlayerEmoteBubble(icons[emote], 1_800);

    const target=this.findNearbyNpc();
    if (target) {
      const characterId = target.type === 'npc' ? 'npc_mira' : target.type;
      const character = getWorldCharacter(characterId);
      this.faceNpcAt(target, this.position);
      this.time.delayedCall(400, () => {
        if (this.isShuttingDown) return;
        this.setNpcAction(target.id, emote === 'wave' ? 'wave' : 'emote', 1_200);
        this.showNpcEmotion(target.id,emote === 'wave' || emote === 'heart' ? 'happy' : 'excited',1_800);
        this.showNpcLifeBubble(target.id, icons[emote], 1_800);
      });
      dispatchWindowEvent('astrix:play-interaction', {
        id: target.id,
        type: target.type,
        worldId: this.world.id,
        position: { x: target.x, y: target.y },
        speaker: character.name,
        role: character.role,
        lineNumber: 1,
        lineCount: 1,
        message: getNpcEmoteResponse(characterId, emote, this.npcLanguage)
      });
      return;
    }
    const messages: Record<NpcEmote, string> = {
      wave: 'You wave to the world. Maybe someone will wave back.',
      heart: 'You send a little heart into the air. It floats away like a tiny wish.',
      dance: 'You dance for a moment. The meadow feels a little more cheerful.',
      cheer: 'You cheer for your little world. Every small step counts!'
    };
    dispatchWindowEvent('astrix:play-interaction', { message: messages[emote] });
  };

  private onPlayEmotion = (event: Event): void => {
    const emotion = (event as CustomEvent<NpcCharacterEmotion>).detail;
    if (!['neutral','happy','excited','sad','surprised','angry','curious','sleepy'].includes(emotion)) return;
    const icons: Record<NpcCharacterEmotion,string> = {
      neutral:'😐',happy:'😊',excited:'🤩',sad:'😢',surprised:'😲',angry:'😠',curious:'🤔',sleepy:'😴'
    };
    this.showPlayerEmoteBubble(icons[emotion],2_200);
    const target=this.findNearbyNpc();
    const noTarget:Record<NpcChatLanguage,string>={
      en:'You shared how you are feeling.',vi:'Bạn đã thể hiện cảm xúc của mình.',
      ja:'今の気持ちを表現しました。','zh-CN':'你表达了此刻的心情。',
      hi:'आपने अपनी भावना साझा की।',ko:'지금 느끼는 감정을 표현했어요.'
    };
    if(!target){
      dispatchWindowEvent('astrix:play-interaction',{message:noTarget[this.npcLanguage]});
      return;
    }
    const id=target.type==='npc'?'npc_mira':target.type;
    const character=getWorldCharacter(id);
    const response:Record<NpcCharacterEmotion,NpcCharacterEmotion>={
      neutral:'curious',happy:'happy',excited:'excited',sad:'happy',
      surprised:'curious',angry:'curious',curious:'excited',sleepy:'happy'
    };
    this.faceNpcAt(target,this.position);
    this.showNpcEmotion(target.id,response[emotion],2_500);
    this.setNpcAction(target.id,emotion==='excited'?'emote':'chat_npc',1_500);
    const replies:Record<NpcChatLanguage,Record<NpcCharacterEmotion,string>>={
      en:{
        neutral:'smiles and waits to hear more.',happy:'shares your happiness.',
        excited:'matches your excitement!',sad:'offers a gentle, reassuring smile.',
        surprised:'looks surprised, then laughs softly.',angry:'listens patiently and tries to understand.',
        curious:'tilts their head, curious to hear more.',sleepy:'smiles and hopes you get some rest.'
      },
      vi:{
        neutral:'mỉm cười và chờ bạn kể thêm.',happy:'vui vẻ chia sẻ niềm vui cùng bạn.',
        excited:'hào hứng đáp lại năng lượng của bạn!',sad:'dịu dàng an ủi bạn.',
        surprised:'ngạc nhiên rồi bật cười nhẹ.',angry:'kiên nhẫn lắng nghe và cố thấu hiểu.',
        curious:'nghiêng đầu tò mò muốn nghe thêm.',sleepy:'mỉm cười rồi chúc bạn nghỉ ngơi nhé.'
      },
      ja:{
        neutral:'微笑みながら、もっと話してくれるのを待っています。',
        happy:'あなたの喜びを一緒に分かち合います。',
        excited:'あなたのわくわくした気持ちに応えてくれます！',
        sad:'そっと寄り添うように微笑みます。',
        surprised:'驚いたあと、やさしく笑います。',
        angry:'落ち着いて話を聞き、気持ちを理解しようとします。',
        curious:'首をかしげて、もっと知りたそうにしています。',
        sleepy:'微笑みながら、ゆっくり休んでねと伝えます。'
      },
      'zh-CN':{
        neutral:'微笑着等你继续分享。',
        happy:'和你一起分享这份快乐。',
        excited:'也被你的热情感染了！',
        sad:'温柔地安慰你。',
        surprised:'先是惊讶，随后轻轻笑了。',
        angry:'耐心倾听，努力理解你的心情。',
        curious:'好奇地歪着头，想听你多说一些。',
        sleepy:'微笑着，希望你能好好休息。'
      },
      hi:{
        neutral:'मुस्कुराकर आपकी बात सुनने का इंतज़ार करता है।',
        happy:'आपकी खुशी में शामिल होकर मुस्कुराता है।',
        excited:'आपके उत्साह का जोश से जवाब देता है!',
        sad:'प्यार से आपको दिलासा देता है।',
        surprised:'पहले चौंकता है, फिर धीरे से हँसता है।',
        angry:'धैर्य से सुनता है और आपकी बात समझने की कोशिश करता है।',
        curious:'सिर तिरछा करके और जानना चाहता है।',
        sleepy:'मुस्कुराकर आपको आराम करने की शुभकामना देता है।'
      },
      ko:{
        neutral:'미소 지으며 이야기를 더 들려주길 기다려요.',
        happy:'당신의 기쁨을 함께 나눠요.',
        excited:'당신의 들뜬 기분에 맞춰 신나게 반응해요!',
        sad:'따뜻한 미소로 다정하게 위로해요.',
        surprised:'깜짝 놀랐다가 부드럽게 웃어요.',
        angry:'차분히 듣고 당신의 마음을 이해하려고 해요.',
        curious:'고개를 갸웃하며 더 듣고 싶어 해요.',
        sleepy:'미소 지으며 푹 쉬라고 말해요.'
      }
    };
    dispatchWindowEvent('astrix:play-interaction',{
      id:target.id,type:target.type,worldId:this.world.id,
      position:{x:target.x,y:target.y},speaker:character.name,role:character.role,
      lineNumber:1,lineCount:1,message:character.name+' '+replies[this.npcLanguage][emotion]
    });
  };

  private getNexusCityDistrictAt(position: AvatarPosition): string | null {
    if (this.world.id !== 'astrix-multiverse-lobby') return null;
    let nearestId: string | null = null;
    let nearestDistance = Number.POSITIVE_INFINITY;
    for (const district of NEXUS_CITY_DISTRICTS) {
      for (const point of district.spawnPoints) {
        const dx = position.x - point.x;
        const dy = position.y - point.y;
        const distance = dx * dx + dy * dy;
        if (distance < nearestDistance) {
          nearestDistance = distance;
          nearestId = district.id;
        }
      }
    }
    return nearestId;
  }

  private findNearbyNpcGroup(anchor:PlacedDecoration):PlacedDecoration[] {
    const anchorId=getNpcCharacterId(anchor);
    if(!anchorId)return [];
    const city=this.world.id==='astrix-multiverse-lobby'&&this.world.width>=120&&this.world.height>=120;
    const anchorDistrict=city?this.getNexusCityDistrictAt(anchor):null;
    const radius=city?8:4;
    const candidates=[...this.npcDecorationsById.values()]
      .filter((npc)=>{
        if(npc.id===anchor.id||this.npcIndoorResidents.has(npc.id)||!getNpcCharacterId(npc))return false;
        const distance=Math.abs(npc.x-anchor.x)+Math.abs(npc.y-anchor.y);
        if(distance>radius)return false;
        if(city&&anchorDistrict&&this.getNexusCityDistrictAt(npc)!==anchorDistrict)return false;
        return true;
      })
      .sort((left,right)=>{
        const distanceLeft=Math.abs(left.x-anchor.x)+Math.abs(left.y-anchor.y);
        const distanceRight=Math.abs(right.x-anchor.x)+Math.abs(right.y-anchor.y);
        return distanceLeft-distanceRight||left.id.localeCompare(right.id);
      });
    const seen=new Set<string>([anchorId]);
    const group:PlacedDecoration[]=[anchor];
    for(const npc of candidates){
      const id=getNpcCharacterId(npc);
      if(!id||seen.has(id))continue;
      seen.add(id);
      group.push(npc);
      if(group.length>=5)break;
    }
    return group;
  }

  private recordDailyActivityAction(
    activityIds: readonly string[],
    targetId?: string,
    eventId?: string
  ): void {
    if (this.world.id !== 'astrix-multiverse-lobby' || activityIds.length === 0) return;
    this.dailyActivityActionSequence += 1;
    dispatchWindowEvent('astrix:daily-activity-action', {
      actionId: 'city:' + Math.floor(Date.now()) + ':' + this.dailyActivityActionSequence,
      activityIds: [...new Set(activityIds)],
      ...(targetId ? { targetId } : {}),
      ...(eventId ? { eventId } : {})
    });
  }

  private onPlayNpcInteraction = (event: Event): void => {
    const action = (event as CustomEvent<string>).detail;
    const actions: Record<string, {
      pose: CharacterActionState;
      emotion: NpcCharacterEmotion;
      icon: string;
      duration: number;
      hangout?: NpcHangoutKind;
      groupHangout?: NpcHangoutKind;
      prompt?: string;
      response?: Partial<Record<NpcChatLanguage, string>>;
    }> = {
      wave: { pose: 'wave', emotion: 'happy', icon: '👋', duration: 1_600, prompt: 'I waved to you.' },
      'high-five': {
        pose: 'emote', emotion: 'excited', icon: '🙌', duration: 1_600, prompt: 'I gave you a high-five.',
        response: {
          en: 'reaches up and returns your high-five with a bright smile!',
          vi: 'giơ tay lên đập tay với bạn thật vui vẻ!',
          ja: '嬉しそうに手を上げてハイタッチを返します！',
          'zh-CN': '开心地举起手和你击掌！',
          hi: 'खुशी से हाथ उठाकर तुम्हें हाई-फाइव देता है!',
          ko: '환하게 웃으며 손을 들어 하이파이브해요!'
        }
      },
      hug: {
        pose: 'chat_npc', emotion: 'happy', icon: '💗', duration: 2_000, prompt: 'I gave you a warm hug.',
        response: {
          en: 'gives you a soft, warm hug and stays close for a moment.',
          vi: 'trao cho bạn một cái ôm ấm áp rồi nán lại bên bạn một chút.',
          ja: '優しくぎゅっと抱きしめて、少しそばにいてくれます。',
          'zh-CN': '轻轻给你一个温暖的拥抱，并陪在你身边片刻。',
          hi: 'प्यार से गले लगाकर कुछ पल तुम्हारे पास ठहरता है।',
          ko: '따뜻하게 꼭 안아 주고 잠시 곁에 머물러요.'
        }
      },
      dance: { pose: 'emote', emotion: 'excited', icon: '♪', duration: 2_000, prompt: 'I danced with you.' },
      compliment: {
        pose: 'chat_npc', emotion: 'happy', icon: '✨', duration: 1_800, prompt: 'I gave you a kind compliment.',
        response: {
          en: 'smiles brightly at your kind words and shares a compliment in return.',
          vi: 'mỉm cười rạng rỡ trước lời khen và cũng dành cho bạn một lời dễ thương.',
          ja: '優しい言葉にぱっと笑顔になり、あなたにも褒め言葉を返します。',
          'zh-CN': '听到你的称赞后灿烂地笑了，也回赠你一句夸奖。',
          hi: 'तुम्हारी तारीफ़ सुनकर खिल उठता है और तुम्हें भी एक प्यारी बात कहता है।',
          ko: '칭찬을 듣고 환하게 웃으며 당신에게도 다정한 칭찬을 건네요.'
        }
      },
      details: { pose: 'chat_npc', emotion: 'curious', icon: '🔎', duration: 3_600 },
      picnic: { pose: 'sit', emotion: 'happy', icon: '🧺', duration: 2_800, hangout: 'picnic' },
      stargazing: { pose: 'sit', emotion: 'excited', icon: '🌌', duration: 3_200, hangout: 'stargazing' },
      'stroll-together': { pose: 'walk', emotion: 'happy', icon: '🚶', duration: 3_200, hangout: 'stroll' },
      'tea-date': { pose: 'sit', emotion: 'happy', icon: '☕', duration: 3_400, hangout: 'tea-date' },
      'dance-together': { pose: 'emote', emotion: 'excited', icon: '💃', duration: 2_800, hangout: 'dance' },
      'group-picnic': { pose: 'sit', emotion: 'happy', icon: '🧺', duration: 3_600, groupHangout: 'picnic' },
      'group-stargazing': { pose: 'stargaze', emotion: 'excited', icon: '🌌', duration: 3_600, groupHangout: 'stargazing' },
      'group-photo': { pose: 'emote', emotion: 'happy', icon: '📸', duration: 3_600, groupHangout: 'photo' },
      'group-stroll': { pose: 'walk', emotion: 'happy', icon: '🚶', duration: 3_600, groupHangout: 'stroll' },
      'group-tea-date': { pose: 'sit', emotion: 'happy', icon: '☕', duration: 3_600, groupHangout: 'tea-date' },
      'group-dance': { pose: 'emote', emotion: 'excited', icon: '💃', duration: 3_600, groupHangout: 'dance' },
      'sit-together': {
        pose: 'sit', emotion: 'happy', icon: '🪑', duration: 2_800, prompt: 'Let us sit together for a quiet moment.',
        response: {
          en: 'That sounds lovely. Let us sit here and enjoy a little peace together.',
          vi: 'Nghe thật hay. Chúng ta ngồi đây và tận hưởng chút yên bình cùng nhau nhé.',
          ja: 'いいね。ここに座って、一緒に静かな時間を楽しもう。',
          'zh-CN': '听起来不错。我们坐在这里，一起享受片刻宁静吧。',
          hi: 'यह अच्छा रहेगा। चलो यहाँ बैठकर कुछ शांत पल साथ बिताएँ।',
          ko: '좋아. 여기 앉아서 잠시 조용한 시간을 함께 보내자.'
        }
      },
      'work-together': {
        pose: 'work_craft', emotion: 'curious', icon: '🛠️', duration: 2_800, prompt: 'Let us make something small together.',
        response: {
          en: 'Let us make something together. I can help with the first step!',
          vi: 'Cùng làm một món gì đó nhỏ nhé. Mình sẽ giúp bạn từ bước đầu tiên!',
          ja: '一緒に小さなものを作ろう。最初の一歩は私が手伝うよ！',
          'zh-CN': '我们一起做点小东西吧！第一步我来帮你。',
          hi: 'चलो साथ मिलकर कुछ छोटा-सा बनाते हैं। पहले कदम में मैं मदद करूँगा!',
          ko: '우리 함께 작은 걸 만들어 보자. 첫 단계는 내가 도와줄게!'
        }
      },
      joke: { pose: 'emote', emotion: 'excited', icon: '😂', duration: 2_400, prompt: 'Tell me a joke.' },
      story: { pose: 'chat_npc', emotion: 'curious', icon: '📖', duration: 3_000, prompt: 'Tell me a story about this quiet place.' }
    };
    const selected = actions[action];
    if (!selected) return;

    const target = this.findNearbyNpc() ?? findNearbyDecoration(this.world, this.position, 2);
    const approach: Record<NpcChatLanguage, string> = {
      en: 'Move closer to a character first.',
      vi: 'Hãy đến gần một nhân vật trước nhé.',
      ja: 'まずキャラクターに近づいてください。',
      'zh-CN': '请先靠近一位角色。',
      hi: 'पहले किसी किरदार के पास जाएँ।',
      ko: '먼저 캐릭터에게 가까이 다가가 주세요.'
    };
    if (!target || !(target.type === 'npc' || isWorldCharacterId(target.type))) {
      dispatchWindowEvent('astrix:play-interaction', { message: approach[this.npcLanguage] });
      return;
    }

    const characterId = target.type === 'npc' ? 'npc_mira' : target.type;
    const character = getWorldCharacter(characterId);
    const groupMembers=selected.groupHangout?this.findNearbyNpcGroup(target):[];
    if(selected.groupHangout&&groupMembers.length<2){
      const copy:Record<NpcChatLanguage,string>={
        en:'Invite at least one more nearby resident to start a group hangout.',
        vi:'Hãy mời thêm ít nhất một cư dân ở gần để bắt đầu buổi tụ họp nhóm.',
        ja:'グループで集まるには、近くの住民をもう一人誘ってください。',
        'zh-CN':'再邀请至少一位附近居民，才能开始多人聚会。',
        hi:'समूह मिलन शुरू करने के लिए पास के कम-से-कम एक और निवासी को बुलाएँ।',
        ko:'그룹 모임을 시작하려면 근처 주민을 한 명 더 초대하세요.'
      };
      dispatchWindowEvent('astrix:play-interaction',{message:copy[this.npcLanguage]});
      return;
    }
    this.faceNpcAt(target, this.position);
    this.facing = resolveFacingDirection(target.x - this.position.x, target.y - this.position.y);
    const playerEmote: NpcEmote = action === 'wave' ? 'wave'
      : action === 'dance' || action === 'stargazing' || action === 'dance-together' ? 'dance'
        : action === 'hug' || action === 'compliment' || action === 'picnic' ? 'heart' : 'cheer';
    this.playerEmote = playerEmote;
    this.playerEmoteUntil = this.time.now + Math.min(selected.duration,1_400);
    this.drawAvatar();
    this.showPlayerEmoteBubble(selected.icon,selected.duration);
    this.setNpcAction(target.id, selected.pose, selected.duration);
    this.showNpcEmotion(target.id, selected.emotion, selected.duration);
    this.showNpcLifeBubble(target.id, selected.icon, selected.duration);
    if (action === 'details') this.showNpcDetails(target.id, selected.duration);

    let message: string;
    if(selected.groupHangout){
      const currentSave=readPlayerSave(window.localStorage);
      const friendIds=groupMembers.flatMap((member)=>{
        const id=getNpcCharacterId(member);
        return id?[id]:[];
      });
      let alignedChat=currentSave.npcChat;
      for(const friendId of friendIds){
        const previousMemory=getNpcChatMemory(alignedChat,friendId);
        const startingBond=Math.max(previousMemory.rapport,currentSave.friendAdventure.friendship[friendId]??0);
        if(startingBond!==previousMemory.rapport){
          alignedChat=withNpcChatMemory(alignedChat,friendId,{...previousMemory,rapport:startingBond});
        }
      }
      const group=shareNpcGroupHangout(
        alignedChat,friendIds,selected.groupHangout,this.npcLanguage,getWorldClockTownDate(this.worldClock)
      );
      if (isOnlineAccountConfigured()) {
        // Keep the local transcript for responsiveness, but do not expose the
        // optimistic rapport increase until Neon confirms the group action.
        let previewChat = group.save;
        for (const friendId of friendIds) {
          const previous = getNpcChatMemory(alignedChat, friendId);
          const preview = getNpcChatMemory(previewChat, friendId);
          previewChat = withNpcChatMemory(previewChat, friendId, {
            ...preview,
            rapport: Math.max(previous.rapport, currentSave.friendAdventure.friendship[friendId] ?? 0)
          });
        }
        updatePlayerSave(window.localStorage,{npcChat:previewChat});
        void this.persistOnlineGroupHangout(friendIds,selected.groupHangout).catch((error) => {
          dispatchWindowEvent('astrix:play-interaction', {
            message: this.npcLanguage === 'vi'
              ? 'Buổi gặp đã diễn ra, nhưng chưa đồng bộ được bond và ký ức NPC lên tài khoản: ' + (error instanceof Error ? error.message : 'Hãy đồng bộ Player Save rồi thử lại.')
              : 'The hangout played locally, but resident bonds and memories were not synced to your account: ' + (error instanceof Error ? error.message : 'Sync your Player Save and retry.')
          });
        });
      } else {
        let friendship=currentSave.friendAdventure;
        for(const participant of group.participants){
          friendship=syncFriendshipBond(friendship,participant.friendId,participant.rapport).state;
        }
        updatePlayerSave(window.localStorage,{npcChat:group.save,friendAdventure:friendship});
      }
      const groupEventId='npc-group:'+group.townDate+':'+group.kind+':'+friendIds.slice().sort().join('-');
      for(let index=0;index<group.participants.length;index+=1){
        const participant=group.participants[index]!;
        const member=groupMembers[index];
        if(member){
          this.npcSocialPauseUntil.set(member.id,this.time.now+selected.duration);
          this.faceNpcAt(member,this.position);
          this.setNpcAction(member.id,selected.pose,selected.duration);
          this.showNpcEmotion(member.id,selected.emotion,selected.duration);
          this.showNpcLifeBubble(member.id,selected.icon,selected.duration);
          this.time.delayedCall(450*(index+1),()=>{
            if(this.isShuttingDown||!this.npcActorContainers.has(member.id))return;
            this.showNpcLifeBubble(member.id,participant.response.slice(participant.response.indexOf(':')+1).trim(),2_500);
          });
        }
        const activityIds=selected.groupHangout==='picnic'?['share-hangout','picnic']
          :selected.groupHangout==='stargazing'?['share-hangout','stargazing']
            :selected.groupHangout==='stroll'?['share-hangout','stroll']
              :selected.groupHangout==='tea-date'?['share-hangout','tea-date']
                :selected.groupHangout==='dance'?['share-hangout','dance']
                  :['share-hangout','photo'];
        this.recordDailyActivityAction(activityIds,participant.friendId,groupEventId);
      }
      message=group.summary+' ('+group.participants.length+' residents)';
    } else if (selected.hangout) {
      const currentSave = readPlayerSave(window.localStorage);
      const previousMemory = getNpcChatMemory(currentSave.npcChat, characterId);
      const startingBond = Math.max(
        previousMemory.rapport,
        currentSave.friendAdventure.friendship[characterId] ?? 0
      );
      const alignedChat = startingBond === previousMemory.rapport
        ? currentSave.npcChat
        : withNpcChatMemory(currentSave.npcChat, characterId, { ...previousMemory, rapport: startingBond });
      const hangout = shareNpcHangout(alignedChat, characterId, selected.hangout, this.npcLanguage, getWorldClockTownDate(this.worldClock));
      const displayBond = isOnlineAccountConfigured() ? startingBond : hangout.rapport;
      if (isOnlineAccountConfigured()) {
        const preview = getNpcChatMemory(hangout.save, characterId);
        const previewSave = withNpcChatMemory(hangout.save, characterId, {
          ...preview,
          rapport: startingBond
        });
        updatePlayerSave(window.localStorage, { npcChat: previewSave });
        void this.persistOnlineResidentHangout(characterId, selected.hangout).catch((error) => {
          dispatchWindowEvent('astrix:play-interaction', {
            message: this.npcLanguage === 'vi'
              ? 'Chưa đồng bộ được kỷ niệm và bond với cư dân: ' + (error instanceof Error ? error.message : 'Hãy đồng bộ Player Save rồi thử lại.')
              : 'The resident hangout was not synced to your account: ' + (error instanceof Error ? error.message : 'Sync your Player Save and retry.')
          });
        });
      } else {
        const friendship = syncFriendshipBond(currentSave.friendAdventure, characterId, hangout.rapport);
        updatePlayerSave(window.localStorage, {
          npcChat: hangout.save,
          friendAdventure: friendship.state
        });
      }
      const hangoutActivities = selected.hangout === 'picnic' ? ['share-hangout', 'picnic']
        : selected.hangout === 'stargazing' ? ['share-hangout', 'stargazing']
          : selected.hangout === 'stroll' ? ['share-hangout', 'stroll']
            : selected.hangout === 'tea-date' ? ['share-hangout', 'tea-date']
              : selected.hangout === 'dance' ? ['share-hangout', 'dance'] : ['share-hangout'];
      this.recordDailyActivityAction(hangoutActivities, characterId);
      const relationshipEmotion = getNpcCharacterRapportEmotion(displayBond);
      if (relationshipEmotion) this.showNpcEmotion(target.id, relationshipEmotion, selected.duration);
      message = hangout.response + ' · ' + getNpcRapportLabel(displayBond, this.npcLanguage);
    } else if (action === 'details') {
      const details: Record<NpcChatLanguage, string> = {
        en: 'shows you a few favourite details from their outfit and keepsakes.',
        vi: 'khoe với bạn vài chi tiết yêu thích trên trang phục và món đồ kỷ niệm.',
        ja: 'お気に入りの服の飾りや大切な小物を見せてくれます。',
        'zh-CN': '向你展示服装上的小巧细节和珍藏的小物件。',
        hi: 'अपने पहनावे और पसंदीदा छोटी चीज़ों की खास बातें दिखाता है।',
        ko: '옷의 장식과 소중한 소지품의 작은 디테일을 보여 줘요.'
      };
      message = character.name + ' ' + details[this.npcLanguage];
    } else {
      const currentSave = readPlayerSave(window.localStorage);
      const previousMemory = getNpcChatMemory(currentSave.npcChat, characterId);
      const startingBond = Math.max(
        previousMemory.rapport,
        currentSave.friendAdventure.friendship[characterId] ?? 0
      );
      const alignedMemory = startingBond === previousMemory.rapport
        ? previousMemory
        : { ...previousMemory, rapport: startingBond };
      const replyOverride = selected.response?.[this.npcLanguage]
        ?? (action === 'wave' || action === 'dance' ? getNpcEmoteResponse(characterId, action, this.npcLanguage) : undefined);
      const turn = buildNpcChatTurn(
        characterId,
        selected.prompt ?? 'I enjoyed spending time with you.',
        alignedMemory,
        this.world.id,
        replyOverride,
        this.npcLanguage,
        this.world.id === 'astrix-multiverse-lobby' ? this.getSimulationDate() : undefined
      );
      const onlineReplyId = action === 'joke' ? 'joke'
        : action === 'story' ? 'listen'
          : action === 'compliment' ? 'cheer' : null;
      const acceptedBond = isOnlineAccountConfigured()
        ? startingBond
        : turn.memory.rapport;
      const persistedMemory = { ...turn.memory, rapport: acceptedBond };
      const nextChat = withNpcChatMemory(currentSave.npcChat, characterId, persistedMemory);
      if (isOnlineAccountConfigured()) {
        // Keep dialogue local for responsiveness, but only the versioned social
        // endpoint can award rapport for a supported reply.
        updatePlayerSave(window.localStorage, { npcChat: nextChat });
        if (onlineReplyId) {
          void this.persistOnlineResidentReply(characterId, onlineReplyId).catch((error) => {
            dispatchWindowEvent('astrix:play-interaction', {
              message: this.npcLanguage === 'vi'
                ? 'Chưa đồng bộ được bond với cư dân: ' + (error instanceof Error ? error.message : 'Hãy đồng bộ Player Save rồi thử lại.')
                : 'The resident reply was not synced to your account: ' + (error instanceof Error ? error.message : 'Sync your Player Save and retry.')
            });
          });
        }
      } else {
        const friendship = syncFriendshipBond(currentSave.friendAdventure, characterId, turn.memory.rapport);
        updatePlayerSave(window.localStorage, { npcChat: nextChat, friendAdventure: friendship.state });
      }
      if (action === 'wave' || action === 'high-five' || action === 'hug') {
        this.recordDailyActivityAction(['greet-resident'], characterId);
      } else if (action === 'compliment' || action === 'joke') {
        this.recordDailyActivityAction(['kind-reply'], characterId);
      } else if (action === 'dance') {
        this.recordDailyActivityAction(['dance'], characterId);
      }
      const relationshipEmotion = getNpcCharacterRapportEmotion(acceptedBond);
      if (relationshipEmotion) this.showNpcEmotion(target.id, relationshipEmotion, selected.duration);
      message = turn.reply + ' · ' + getNpcRapportLabel(acceptedBond, this.npcLanguage);
    }

    dispatchWindowEvent('astrix:play-interaction', {
      id: target.id,
      type: target.type,
      worldId: this.world.id,
      position: { x: target.x, y: target.y },
      speaker: character.name,
      role: character.role,
      ...(selected.hangout ? { friendId: characterId, hangoutKind: selected.hangout } : {}),
      ...(selected.groupHangout ? { friendIds: groupMembers.flatMap((member)=>{const id=getNpcCharacterId(member);return id?[id]:[];}), hangoutKind:selected.groupHangout } : {}),
      lineNumber: 1,
      lineCount: 1,
      message
    });
  };

  private onPlayLanguage = (event: Event): void => {
    const language = (event as CustomEvent<NpcChatLanguage>).detail;
    if (isAppLanguage(language)) {
      const openBuildingId=this.nexusInteriorLayout?.buildingId;
      const roomPosition=this.nexusInteriorPosition?{...this.nexusInteriorPosition}:undefined;
      this.npcLanguage = language;
      this.playHud?.setLanguage(language);
      // Rebuild an open interior in the newly selected language without
      // resetting the player's local room position or changing city saves.
      if(openBuildingId&&this.nexusInteriorOverlay){
        const textureKey=getNexusCityInteriorTextureKey(openBuildingId);
        if(textureKey&&this.textures.exists(textureKey)){
          this.closeNexusCityInterior();
          this.openNexusCityInterior(openBuildingId,textureKey,roomPosition);
        }
      }
    }
  };

  private onPlayExit = (): void => {
    this.exitToBuild();
  };

  private onNexusWorldTravel = (event: Event): void => {
    if (this.isShuttingDown || this.world.id !== 'astrix-multiverse-lobby') return;
    const detail = (event as CustomEvent<{ worldId?: unknown }>).detail;
    if (!isNexusRealmId(detail?.worldId)) return;
    let destination: WorldDocument;
    try {
      destination = createNexusRealmWorld(detail.worldId);
      if (!isValidWorldDocument(destination)) return;
    } catch {
      dispatchWindowEvent('astrix:play-interaction', {
        message: translateNexusCityCopy('This realm could not be opened. Please try again.', this.npcLanguage)
      });
      return;
    }
    this.persistPlayerPosition();
    this.scene.start('PlayScene', {
      world: destination,
      arrivalWorldName: destination.name
    });
  };

  private move(direction: AvatarDirection): void {
    if(this.nexusInteriorOverlay){
      this.moveNexusCityInterior(direction);
      return;
    }
    const next = moveAvatar(this.world, this.position, direction);
    if (this.isNpcDestinationReserved(next)) return;
    if (next.x === this.position.x && next.y === this.position.y) return;
    this.facing = resolveFacingDirection(next.x - this.position.x, next.y - this.position.y);
    this.position = next;
    this.lastPlayerMovedAt = this.time.now;
    this.runtimeX = (next.x + 0.5) * TILE_SIZE;
    this.runtimeY = (next.y + 0.5) * TILE_SIZE;
    this.previousRuntimeX = this.runtimeX;
    this.previousRuntimeY = this.runtimeY;
    this.renderX = this.runtimeX;
    this.renderY = this.runtimeY;
    this.movementAccumulatorMs = 0;
    this.walkAnimationAccumulatorMs = 0;
    this.walkFrame = 0;
    this.drawAvatar();
    this.centerCamera();
    this.persistPlayerPosition();
    this.recordDailyActivityAction(['stroll']);
    const districtId = this.getNexusCityDistrictAt(next);
    if (districtId) this.recordDailyActivityAction(['visit-districts'], districtId);
    this.emitPosition();
  }

  private findNearbyInteractionTarget(maxDistance=2):PlacedDecoration|undefined{
    const decorations:readonly PlacedDecoration[]=this.world.id==='astrix-multiverse-lobby'
      ? [...this.world.decorations,...NEXUS_SECONDARY_BUILDINGS.map(building=>({
          id:building.id,type:'house' as const,x:building.x,y:building.y,rotation:0 as const,scale:1
        }))]
      : this.world.decorations;
    // Residents are selected separately so an occupied doorway remains enterable.
    const candidates=decorations.filter(decoration=>!isNpcDecoration(decoration)).map(decoration=>{
      const doorDistance=decoration.type==='house'?getNexusBuildingDoorDistance(this.position,decoration):undefined;
      const distance=doorDistance??Math.abs(decoration.x-this.position.x)+Math.abs(decoration.y-this.position.y);
      return {decoration,distance};
    }).filter(item=>item.distance<=maxDistance);
    candidates.sort((a,b)=>a.distance-b.distance||
      Number(!isNpcDecoration(a.decoration))-Number(!isNpcDecoration(b.decoration))||
      a.decoration.id.localeCompare(b.decoration.id));
    return candidates[0]?.decoration;
  }

  private interact(): void {
    if(this.nexusInteriorOverlay){this.closeNexusCityInterior();return;}
    // Residents can wander from their home tile; measure buildings from their
    // footprint edge so entrances remain reachable regardless of house size.
    const target = this.findPreferredNearbyTarget();
    if (!target) {
      dispatchWindowEvent('astrix:play-interaction', {
        message: 'There is nothing close enough to interact with.'
      });
      return;
    }
    if (target.type === 'house') {
      const interiorKey=getNexusCityInteriorTextureKey(target.id);
      if(interiorKey&&this.textures.exists(interiorKey)){
        const serviceBuildingId=getNexusSecondaryBuilding(target.id)?.templateId??target.id;
        const businessHours=getNexusCityBusinessHours(serviceBuildingId,this.getSimulationDate());
        if(businessHours&&!businessHours.open){
          const formatClock=(hour:number)=>String(hour).padStart(2,'0')+':00';
          dispatchWindowEvent('astrix:play-interaction',{
            message:translateNexusCityCopy('This place is closed right now.',this.npcLanguage)+' '+
              translateNexusCityCopy(businessHours.message,this.npcLanguage,{
                time:formatClock(businessHours.closesAt),
                opensAt:formatClock(businessHours.opensAt),
                closesAt:formatClock(businessHours.closesAt)
              })
          });
          return;
        }
        this.openNexusCityInterior(target.id,interiorKey);
        return;
      }
    }
    if (target.type === 'land-plot') {
      const save = readPlayerSave(window.localStorage);
      dispatchWindowEvent('astrix:estate-open', {
        plotId: target.id,
        plot: getEstatePlot(target.id),
        estate: save.estate,
        inventory: save.inventory
      });
      return;
    }
    if(target.type==='portal'){
      if(target.id===NEXUS_REALM_RETURN_PORTAL_ID){
        this.persistPlayerPosition();
        this.scene.start('PlayScene',{
          world:createMultiverseLobbyWorld(),
          returnedToNexusCity:true
        });
        return;
      }
      if(target.id==='multiverse-return-to-nexus-city'){
        this.persistPlayerPosition();
        this.scene.start('PlayScene',{
          world:createMultiverseLobbyWorld(),
          returnedToNexusCity:true
        });
        return;
      }
      const gatewayId=target.id.replace(/^lobby-portal-/,'');
      const gateway=MULTIVERSE_GATEWAYS.find(item=>item.id===gatewayId);
      if(gateway){
        if(gateway.id==='storybook'){
          dispatchWindowEvent('astrix:lobby-open-storybook',true);
          return;
        }
        if(gateway.destinationReady && isMultiverseDestinationId(gateway.id)){
          const destination=createMultiverseDestinationWorld(gateway.id);
          if(destination){
            this.persistPlayerPosition();
            dispatchWindowEvent('astrix:lobby-gateway',{
              id:gateway.id,title:gateway.title,subtitle:gateway.subtitle,zone:gateway.zone,
              destinationReady:true,
              message:gateway.title+' · local ASTRIX exploration preview'
            });
            this.scene.start('PlayScene',{
              world:destination,
              arrivalWorldName:destination.name
            });
            return;
          }
        }
        const status=gateway.id==='voice'
          ? 'Voice Plaza is a preview. Real-time voice requires the shared multiplayer and voice service to be configured.'
          : gateway.destinationReady
            ? 'This area is part of the local prototype. Its complete multiplayer destination is not connected yet.'
            : 'Gateway preview only. The destination world has not been connected yet.';
        dispatchWindowEvent('astrix:lobby-gateway',{
          id:gateway.id,title:gateway.title,subtitle:gateway.subtitle,zone:gateway.zone,
          destinationReady:gateway.destinationReady,
          message:gateway.title+' · '+gateway.subtitle+' '+status
        });
        return;
      }
    }
    if (target.type === 'npc' || isWorldCharacterId(target.type)) {
      const characterId = target.type === 'npc' ? 'npc_mira' : target.type;
      const character = getWorldCharacter(characterId);
      this.faceNpcAt(target, this.position);
      this.setNpcAction(target.id, 'chat_npc', 4_500);
      this.showNpcEmotion(target.id,'curious',2_600);
      const dialogue = this.npcLanguage === 'en' || this.npcLanguage === 'vi'
        ? getWorldCharacterDialogue(characterId)
        : getNpcLocalizedDialogue(characterId, this.npcLanguage);
      const lines = [...dialogue, getNpcAmbientDialogue(characterId, this.getActiveNexusPackId(), this.getSimulationDate(), this.npcLanguage)];
      const step = this.dialogueProgress.get(target.id) ?? 0;
      const lineIndex = step % lines.length;
      this.dialogueProgress.set(target.id, step + 1);
      dispatchWindowEvent('astrix:play-interaction', {
        id: target.id,
        type: target.type,
        position: { x: target.x, y: target.y },
        speaker: character.name,
        role: character.role,
        lineNumber: lineIndex + 1,
        lineCount: lines.length,
        message: lines[lineIndex]
      });
      return;
    }
    dispatchWindowEvent('astrix:play-interaction', {
      id: target.id,
      type: target.type,
      worldId: this.world.id,
      position: { x: target.x, y: target.y },
      message: INTERACTION_COPY[target.type]
    });
  }

  /** Create compact native 16×32 player frames for the city interior. */
  private getNexusInteriorDefaultPlayerTexture(facing:AvatarDirection,walkFrame=0):string{
    const frame=Math.max(0,Math.min(4,Math.floor(walkFrame)));
    const character=this.activePlayerCharacter;
    const identity=character?.id??'default';
    const key='astrix-nexus-room-player-'+identity+'-'+facing+'-'+frame;
    if(this.textures.exists(key))return key;
    const graphics=this.add.graphics();
    if(character){
      drawFineVoxelCharacter(graphics,8,32,{
        id:character.id,
        bodyBase:character.appearance.bodyBase,
        style:character.appearance.style,
        palette:character.appearance.palette
      },frame,facing,{emotion:'neutral'});
    }else{
      drawAstrixPlayerPixelCharacter(
        graphics,8,32,frame,facing,
        {action:frame===0?'idle':'walk',frame}
      );
    }
    graphics.generateTexture(key,16,32);
    graphics.destroy();
    return key;
  }

  private openNexusCityInterior(buildingId:string,textureKey:string,restorePosition?:AvatarPosition):void{
    this.closeNexusCityInterior();
    this.clearHeldDirections();
    const width=this.scale.width;
    const height=this.scale.height;
    const panelWidth=Math.min(width-24,920);
    const sourceLayout=getNexusInteriorLayout(buildingId);
    if(!sourceLayout){
      dispatchWindowEvent('astrix:play-interaction',{
        message:translateNexusCityCopy('This building interior is not available yet.',this.npcLanguage)
      });
      return;
    }
    if (sourceLayout.kind === 'cottage' || sourceLayout.kind === 'forest-cabin' || sourceLayout.kind === 'garden-house') {
      this.recordDailyActivityAction(['visit-homes'], buildingId);
    }
    const layout=localizeNexusInteriorLayout(sourceLayout,this.npcLanguage);
    // Translate only display copy; geometry, IDs and saved world coordinates
    // remain the canonical values from the source layout.
    const title=layout.title;
    const roomWidth=Math.min(panelWidth-32,760);
    const maxRoomHeight=Math.max(180,Math.min(460,height-170));
    const roomScale=Math.min(roomWidth/256,maxRoomHeight/192);
    const renderedRoomWidth=256*roomScale;
    const renderedRoomHeight=192*roomScale;
    const panelHeight=Math.min(height-24,Math.ceil(renderedRoomHeight)+112);
    const backdrop=this.add.rectangle(0,0,panelWidth,panelHeight,0x10111b,0.97)
      .setStrokeStyle(3,0x9b7bff,0.9);
    const roomOffsetY=12;
    const room=this.add.image(0,roomOffsetY,textureKey).setDisplaySize(renderedRoomWidth,renderedRoomHeight);
    // Render the authored interaction stations on top of the room art. These
    // are real, walk-up fixtures (not just invisible action coordinates), so
    // every secondary frontage reads as its own usable place.
    const roomFurniture=this.add.graphics().setDepth(2);
    const furnitureLabels:Phaser.GameObjects.Text[]=[];
    const furniturePalette:Readonly<Record<string,{base:number;accent:number}>>={
      shop:{base:0x9a6b42,accent:0xf4c56a},
      workshop:{base:0x65758f,accent:0xa7d7ee},
      bakery:{base:0xb87543,accent:0xffd28a},
      greenhouse:{base:0x4c8a68,accent:0xb7e8a1},
      inn:{base:0x825d72,accent:0xf2c2a0},
      guild:{base:0x7761a8,accent:0xe2c7ff},
      observatory:{base:0x3f5c92,accent:0x9edcff},
      clocktower:{base:0x8a7449,accent:0xffdc84},
      archive:{base:0x655b88,accent:0xc9b8f4},
      gallery:{base:0x936a9b,accent:0xffd3ef},
      boathouse:{base:0x477e91,accent:0xa5e4e8},
      'forest-cabin':{base:0x6c7950,accent:0xd5d89a},
      'herbalist-cabin':{base:0x58805d,accent:0xbce2a2},
      'garden-house':{base:0x6d9b70,accent:0xe0f0a9},
      cottage:{base:0x876b56,accent:0xf0d3a0}
    };
    const furnitureColor=furniturePalette[layout.kind]??furniturePalette.cottage!;
    for(const [index,station] of layout.interactions.entries()){
      const sx=(station.position.x-128)*roomScale;
      const sy=(station.position.y-96)*roomScale+roomOffsetY;
      const stationWidth=Math.max(13,22*roomScale);
      const stationHeight=Math.max(7,12*roomScale);
      roomFurniture.fillStyle(0x171624,0.28);
      roomFurniture.fillEllipse(sx,sy+stationHeight*0.72,stationWidth*1.55,stationHeight*0.7);
      roomFurniture.fillStyle(furnitureColor.base,1);
      roomFurniture.fillRoundedRect(sx-stationWidth/2,sy-stationHeight/2,stationWidth,stationHeight,2);
      roomFurniture.lineStyle(Math.max(1,1.4*roomScale),furnitureColor.accent,0.95);
      roomFurniture.strokeRoundedRect(sx-stationWidth/2,sy-stationHeight/2,stationWidth,stationHeight,2);
      roomFurniture.fillStyle(furnitureColor.accent,0.95);
      if(index===0){
        roomFurniture.fillRect(sx-2*roomScale,sy-3*roomScale,4*roomScale,6*roomScale);
      }else if(index===1){
        roomFurniture.fillCircle(sx,sy,Math.max(2,3*roomScale));
      }else{
        roomFurniture.lineBetween(sx-4*roomScale,sy,sx+4*roomScale,sy);
        roomFurniture.lineBetween(sx,sy-3*roomScale,sx,sy+3*roomScale);
      }
      const label=this.add.text(sx,sy-stationHeight-5*roomScale,station.label,{
        fontFamily:'Trebuchet MS, sans-serif',
        fontSize:String(Math.max(7,8*roomScale))+'px',
        fontStyle:'bold',color:'#fff5d8',
        backgroundColor:'#171624cc',
        padding:{left:3,right:3,top:1,bottom:1},
        align:'center'
      }).setOrigin(0.5,1).setDepth(3);
      furnitureLabels.push(label);
    }
    // Each building has its own walk grid, furniture blockers and action points.
    const initialPosition=restorePosition&&isNexusInteriorWalkable(restorePosition,layout)
      ? {...restorePosition}
      : {...layout.spawn};
    this.nexusInteriorLayout=layout;
    this.nexusInteriorUsesDefaultAvatar=!(this.avatarTextureKey&&this.textures.exists(this.avatarTextureKey));
    const roomActorScale=this.nexusInteriorUsesDefaultAvatar
      ? roomScale*NEXUS_INTERIOR_DEFAULT_AVATAR_SCALE
      : roomScale*0.3;
    let actor:Phaser.GameObjects.Image|Phaser.GameObjects.Sprite|undefined;
    this.nexusInteriorFacing='down';
    if(!this.nexusInteriorUsesDefaultAvatar&&this.avatarTextureKey){
      actor=this.add.image(0,0,this.avatarTextureKey)
        .setOrigin(0.5,0.92)
        .setScale(roomActorScale);
    }else{
      // A true 16×32 texture has no 112px transparent border. One world tile
      // now produces a readable, foot-anchored avatar on both desktop and phone.
      const roomPlayerTexture=this.getNexusInteriorDefaultPlayerTexture('down',0);
      actor=this.add.image(0,0,roomPlayerTexture)
        .setOrigin(0.5,1)
        .setScale(roomActorScale);
    }
    actor?.setPosition(
      (initialPosition.x-128)*roomScale,
      (initialPosition.y-96)*roomScale+roomOffsetY
    ).setDepth(4);
    const roomFloorBottom=roomOffsetY+renderedRoomHeight/2;
    const door=this.add.rectangle(0,roomFloorBottom-14,42,8,0xd8b454,0.9)
      .setStrokeStyle(2,0xffe6a8,0.85).setDepth(3)
      .setInteractive({useHandCursor:true});
    door.on('pointerdown',()=>this.closeNexusCityInterior());
    const doorLabel=this.add.text(0,roomFloorBottom-30,translateNexusCityCopy('EXIT',this.npcLanguage),{
      fontFamily:'monospace',fontSize:'9px',fontStyle:'bold',color:'#fff0bd'
    }).setOrigin(0.5).setDepth(4);
    const heading=this.add.text(0,-panelHeight/2+26,title,{
      fontFamily:'Trebuchet MS, sans-serif',fontSize:'22px',fontStyle:'bold',color:'#f3f1ff'
    }).setOrigin(0.5).setDepth(5);
    const noteCopy=translateNexusCityCopy(
      width<560?'MOVE: D-PAD · E: USE · ESC: EXIT':'WASD / ARROWS / D-PAD TO WALK · E: INTERACT · ESC: EXIT',
      this.npcLanguage
    );
    const note=this.add.text(0,panelHeight/2-22,noteCopy,{
      fontFamily:'Trebuchet MS, sans-serif',fontSize:width<560?'11px':'13px',
      color:'#c9c5e5',align:'center',wordWrap:{width:panelWidth-32}
    }).setOrigin(0.5).setDepth(5);
    const close=this.add.text(panelWidth/2-26,-panelHeight/2+25,'×',{
      fontFamily:'Trebuchet MS, sans-serif',fontSize:'30px',fontStyle:'bold',color:'#f3f1ff',
      backgroundColor:'#292642',padding:{left:8,right:8,top:1,bottom:3}
    }).setOrigin(0.5).setDepth(6).setInteractive({useHandCursor:true});
    close.on('pointerdown',()=>this.closeNexusCityInterior());
    const roomObjects:Phaser.GameObjects.GameObject[]=[backdrop,room,roomFurniture,...furnitureLabels,door,doorLabel,heading,note,close];
    if(actor)roomObjects.splice(4,0,actor);
    const roomUiScale=1/Math.max(0.5,this.cameras.main.zoom);
    this.nexusInteriorOverlay=this.add.container(width/2,height/2,roomObjects)
      .setScrollFactor(0).setDepth(100_000).setScale(roomUiScale);
    this.nexusInteriorPlayer=actor;
    this.nexusInteriorPosition=initialPosition;
    this.nexusInteriorRoomScale=roomScale;
    this.nexusInteriorRestoreVisibility={
      avatarImage:Boolean(this.avatarImage?.visible),
      avatarGraphics:Boolean(this.avatarGraphics?.visible),
      avatarShadowGraphics:Boolean(this.avatarShadowGraphics?.visible),
      avatarNameLabel:Boolean(this.avatarNameLabel?.visible),
      playerEmoteLabel:Boolean(this.playerEmoteLabel?.visible)
    };
    this.avatarImage?.setVisible(false);
    this.avatarGraphics?.setVisible(false);
    this.avatarShadowGraphics?.setVisible(false);
    this.avatarNameLabel?.setVisible(false);
    this.playerEmoteLabel?.setVisible(false);
    document.documentElement.dataset.nexusInterior=buildingId;
    document.documentElement.dataset.nexusInteriorProjection='room-perspective';
    document.documentElement.dataset.nexusInteriorLayoutKind=layout.kind;
    document.documentElement.dataset.nexusInteriorAvatar=this.activePlayerCharacter
      ? 'player-character'
      : this.avatarTextureKey?'custom':'astrix-default';
    document.documentElement.dataset.nexusInteriorActorWidth=String(Math.round((this.nexusInteriorUsesDefaultAvatar?16:128)*roomActorScale));
    document.documentElement.dataset.nexusInteriorActorHeight=String(Math.round((this.nexusInteriorUsesDefaultAvatar?32:128)*roomActorScale));
    document.documentElement.dataset.nexusInteriorFacing='down';
    document.documentElement.dataset.nexusInteriorWalkFrame='0';
    document.documentElement.dataset.nexusInteriorUiScale=String(roomUiScale);
    document.documentElement.dataset.nexusInteriorCameraZoom=String(this.cameras.main.zoom);
    document.documentElement.dataset.nexusInteriorRoomWidth=String(Math.round(renderedRoomWidth));
    document.documentElement.dataset.nexusInteriorRoomHeight=String(Math.round(renderedRoomHeight));
    document.documentElement.dataset.nexusInteriorPanelWidth=String(Math.round(panelWidth));
    document.documentElement.dataset.nexusInteriorPanelHeight=String(Math.round(panelHeight));
    document.documentElement.dataset.nexusInteriorX=String(initialPosition.x);
    document.documentElement.dataset.nexusInteriorY=String(initialPosition.y);
    document.documentElement.dataset.nexusInteriorKind=layout.kind;
    document.documentElement.dataset.nexusInteriorWalkableCells=String(
      ((layout.bounds.maxX-layout.bounds.minX)/layout.bounds.step+1)*
      ((layout.bounds.maxY-layout.bounds.minY)/layout.bounds.step+1)-layout.blocked.length
    );
    // Entering a valid home interior counts as a unique house visit objective.
    // No worldId is attached, so this does not grant a gatherable inventory drop.
    dispatchWindowEvent('astrix:play-interaction',{
      id: buildingId,
      type: 'house',
      message:translateNexusCityCopy(
        'Entered {title}. Move around the room, press E near furniture to interact, and use Esc to return to Nexus City.',
        this.npcLanguage,
        {title}
      )
    });
  }

  private interactNexusCityInterior():void{
    if(!this.nexusInteriorPosition||!this.nexusInteriorLayout)return;
    const action=getNexusInteriorAction(this.nexusInteriorPosition,this.nexusInteriorLayout);
    if(action.kind==='exit'){
      dispatchWindowEvent('astrix:play-interaction',{
        message:translateNexusCityCopy(action.message,this.npcLanguage)
      });
      this.closeNexusCityInterior();
      return;
    }
    document.documentElement.dataset.nexusInteriorLastAction=action.kind==='interact'?action.id:'none';
    if(action.kind==='interact'){
      const buildingId=getNexusSecondaryBuilding(this.nexusInteriorLayout.buildingId)?.templateId??this.nexusInteriorLayout.buildingId;
      if(buildingId===ASTRIX_MUSEUM_GALLERY_BUILDING_ID){
        dispatchWindowEvent('astrix:museum-open',{
          buildingId,
          interactionId:action.id,
          interactionLabel:action.label
        });
        dispatchWindowEvent('astrix:play-interaction',{
          message:translateNexusCityCopy('The Moon Archive opens its Curio galleries.',this.npcLanguage)
        });
        return;
      }
      if(buildingId==='city-building-greenhouse-02'||buildingId==='city-building-garden-house-19'){
        dispatchWindowEvent('astrix:worldseed-open',{
          buildingId,
          interactionId:action.id,
          worldTimeMs:this.worldClock.worldTimeMs
        });
        dispatchWindowEvent('astrix:play-interaction',{
          message:translateNexusCityCopy('The Worldseed Garden is ready for seasonal planting.',this.npcLanguage)
        });
        return;
      }
      if(buildingId==='city-building-artisan-guild-12'){
        dispatchWindowEvent('astrix:creator-studio-open',{
          buildingId,
          interactionId:action.id,
          worldId:this.world.id,
          sceneId:buildingId,
          worldTimeMs:this.worldClock.worldTimeMs
        });
        dispatchWindowEvent('astrix:play-interaction',{
          message:translateNexusCityCopy('The Creator Studio is ready for your private memories and storyboards.',this.npcLanguage)
        });
        return;
      }
      const save=readPlayerSave(window.localStorage);
      const offers=getNexusCityEconomyOffers(
        buildingId,action.id,save.inventory,save.estate.coins,this.npcLanguage,this.getSimulationDate(),save.farm,save.worldSystems.skillProgress
      );
      if(offers.length>0){
        this.recordDailyActivityAction(['browse-shops'], buildingId);
        dispatchWindowEvent('astrix:city-economy-open',{
          buildingId,interactionId:action.id,title:this.nexusInteriorLayout.title,interactionTitle:action.label
        });
        dispatchWindowEvent('astrix:play-interaction',{
          message:translateNexusCityCopy('Use the town service panel to complete this action.',this.npcLanguage)
        });
        return;
      }
    }
    dispatchWindowEvent('astrix:play-interaction',{
      message:action.kind==='interact'
        ? action.label+'. '+action.message
        : translateNexusCityCopy(action.message,this.npcLanguage)
    });
  }

  private moveNexusCityInterior(direction:AvatarDirection):void{
    if(!this.nexusInteriorOverlay||!this.nexusInteriorPosition||!this.nexusInteriorLayout)return;
    const current=this.nexusInteriorPosition;
    const next=moveNexusInteriorPosition(current,direction,this.nexusInteriorLayout);
    if(next.x===current.x&&next.y===current.y)return;
    this.nexusInteriorPosition=next;
    document.documentElement.dataset.nexusInteriorX=String(next.x);
    document.documentElement.dataset.nexusInteriorY=String(next.y);
    const actor=this.nexusInteriorPlayer;
    if(!actor||!actor.scene)return;
    actor.setPosition((next.x-128)*this.nexusInteriorRoomScale,(next.y-96)*this.nexusInteriorRoomScale+12);
    this.nexusInteriorFacing=direction;
    document.documentElement.dataset.nexusInteriorFacing=direction;
    if(this.nexusInteriorUsesDefaultAvatar){
      const walkFrame=1+(Math.floor(this.time.now/140)%4);
      document.documentElement.dataset.nexusInteriorWalkFrame=String(walkFrame);
      actor.setFlipX(false).setTexture(this.getNexusInteriorDefaultPlayerTexture(direction,walkFrame));
      this.nexusInteriorWalkTimer?.remove(false);
      this.nexusInteriorWalkTimer=this.time.delayedCall(180,()=>{
        if(this.nexusInteriorOverlay&&actor.scene){
          actor.setTexture(this.getNexusInteriorDefaultPlayerTexture(this.nexusInteriorFacing,0));
          document.documentElement.dataset.nexusInteriorWalkFrame='0';
        }
      });
    }else{
      actor.setFlipX(direction==='left');
    }
  }

  private closeNexusCityInterior():void{
    this.nexusInteriorWalkTimer?.remove(false);
    this.nexusInteriorWalkTimer=undefined;
    this.nexusInteriorUsesDefaultAvatar=false;
    this.nexusInteriorFacing='down';
    this.nexusInteriorOverlay?.destroy(true);
    this.nexusInteriorOverlay=undefined;
    this.nexusInteriorPlayer=undefined;
    this.nexusInteriorPosition=undefined;
    this.nexusInteriorLayout=undefined;
    const restore=this.nexusInteriorRestoreVisibility;
    if(restore){
      this.avatarImage?.setVisible(restore.avatarImage);
      this.avatarGraphics?.setVisible(restore.avatarGraphics);
      this.avatarShadowGraphics?.setVisible(restore.avatarShadowGraphics);
      this.avatarNameLabel?.setVisible(restore.avatarNameLabel);
      this.playerEmoteLabel?.setVisible(restore.playerEmoteLabel);
    }
    this.nexusInteriorRestoreVisibility=undefined;
    delete document.documentElement.dataset.nexusInterior;
    delete document.documentElement.dataset.nexusInteriorKind;
    delete document.documentElement.dataset.nexusInteriorWalkableCells;
    delete document.documentElement.dataset.nexusInteriorLastAction;
    delete document.documentElement.dataset.nexusInteriorAvatar;
    delete document.documentElement.dataset.nexusInteriorActorWidth;
    delete document.documentElement.dataset.nexusInteriorActorHeight;
    delete document.documentElement.dataset.nexusInteriorFacing;
    delete document.documentElement.dataset.nexusInteriorWalkFrame;
    delete document.documentElement.dataset.nexusInteriorProjection;
    delete document.documentElement.dataset.nexusInteriorLayoutKind;
    delete document.documentElement.dataset.nexusInteriorUiScale;
    delete document.documentElement.dataset.nexusInteriorCameraZoom;
    delete document.documentElement.dataset.nexusInteriorRoomWidth;
    delete document.documentElement.dataset.nexusInteriorRoomHeight;
    delete document.documentElement.dataset.nexusInteriorPanelWidth;
    delete document.documentElement.dataset.nexusInteriorPanelHeight;
    delete document.documentElement.dataset.nexusInteriorX;
    delete document.documentElement.dataset.nexusInteriorY;
    this.clearHeldDirections();
  }

  private exitToBuild(): void {
    this.scene.start('WorldScene');
  }

  private usesNexusIsoProjection(): boolean {
    // Every playable outdoor world shares the same display projection. The editor
    // remains on its precise orthographic grid; saved coordinates never change.
    return getWorldProjectionMode('play') === 'isometric';
  }

  private getWorldRenderPoint(worldX: number, worldY: number): { x: number; y: number } {
    if (!this.usesNexusIsoProjection()) return { x: worldX, y: worldY };
    const cellX = Math.max(0, Math.min(this.world.width - 1, Math.floor(worldX / TILE_SIZE)));
    const cellY = Math.max(0, Math.min(this.world.height - 1, Math.floor(worldY / TILE_SIZE)));
    const elevation = this.pendingNexusCityAssets
      ? getNexusCitySurfaceElevation(worldX / TILE_SIZE, worldY / TILE_SIZE, this.world.tiles[cellY]?.[cellX])
      : getWorldTerrainElevationLevel(cellX,cellY,this.world.tiles[cellY]?.[cellX],false);
    return nexusGridToIso(worldX / TILE_SIZE, worldY / TILE_SIZE, elevation, this.world.height);
  }

  private getWorldRenderDepth(worldX: number, worldY: number): number {
    return this.usesNexusIsoProjection() ? nexusIsoDepth(worldX, worldY) : worldY;
  }

  private canTraverseWorldCells(from:AvatarPosition,to:AvatarPosition):boolean{
    if(isNexusBridgeCrossing(this.world,from)||isNexusBridgeCrossing(this.world,to))return true;
    const fromElevation=getWorldTerrainElevationLevel(
      from.x+0.5,from.y+0.5,this.world.tiles[from.y]?.[from.x],this.pendingNexusCityAssets
    );
    const toElevation=getWorldTerrainElevationLevel(
      to.x+0.5,to.y+0.5,this.world.tiles[to.y]?.[to.x],this.pendingNexusCityAssets
    );
    return canTraverseNexusIsoSlope(fromElevation,toElevation);
  }

  private getDecorationGroundAnchor(decoration: WorldDocument['decorations'][number]): { x: number; y: number } {
    if (this.usesNexusIsoProjection()) {
      // Wall-mounted portals sit on the south/front edge of their tile.
      if (decoration.type === 'portal') {
        return { x: (decoration.x + 0.5) * TILE_SIZE, y: (decoration.y + 1) * TILE_SIZE };
      }
      // Multi-cell Nexus buildings share the exact bottom-centre ground anchor
      // used by the raster renderer and their raised diamond foundation.
      // This is essential for the code-blueprint fallback to occupy the same
      // footprint instead of being drawn from the top-left tile centre.
      if (decoration.type === 'house') {
        const footprint = getNexusBuildingFootprint(decoration.id);
        if (footprint) {
          return {
            x: (decoration.x - Math.floor(footprint[0] / 2) + footprint[0] / 2) * TILE_SIZE,
            y: (decoration.y - Math.floor(footprint[1] / 2) + footprint[1]) * TILE_SIZE
          };
        }
      }
    }
    return { x: (decoration.x + 0.5) * TILE_SIZE, y: (decoration.y + 0.5) * TILE_SIZE };
  }

  /** Draw the raised diamond plinth under the four procedural fallback buildings. */
  private drawNexusProceduralBuildingFoundation(
    graphics: Phaser.GameObjects.Graphics, decoration: WorldDocument['decorations'][number]
  ): { x: number; y: number } | undefined {
    if (!this.usesNexusIsoProjection()) return undefined;
    if (decoration.type === 'portal') {
      const cellX = decoration.x;
      const cellY = decoration.y;
      const elevation = getWorldTerrainElevationLevel(cellX, cellY, this.world.tiles[cellY]?.[cellX], this.pendingNexusCityAssets);
      drawNexusIsoBuildingFoundation(graphics, cellX, cellY, 1, 1, elevation, this.world.height);
      return { x: (cellX + 0.5) * TILE_SIZE, y: (cellY + 1) * TILE_SIZE };
    }
    if (decoration.type !== 'house') return undefined;
    const footprint = getNexusBuildingFootprint(decoration.id);
    if (!footprint) return undefined;
    const origin = getNexusBuildingGridOrigin(decoration, footprint);
    const centerCellX = Math.floor(origin.x + footprint[0] / 2);
    const centerCellY = Math.max(0, Math.floor(origin.y + footprint[1] / 2));
    const elevation = getWorldTerrainElevationLevel(centerCellX, centerCellY, this.world.tiles[centerCellY]?.[centerCellX], this.pendingNexusCityAssets);
    drawNexusIsoBuildingFoundation(graphics, origin.x, origin.y, footprint[0], footprint[1], elevation, this.world.height);
    return { x: (decoration.x - Math.floor(footprint[0] / 2) + footprint[0] / 2) * TILE_SIZE, y: (decoration.y - Math.floor(footprint[1] / 2) + footprint[1]) * TILE_SIZE };
  }
  private drawNexusPortalAura(
    decoration:WorldDocument['decorations'][number],
    anchor:{x:number;y:number},
    point:{x:number;y:number}
  ):void{
    const textureKey=getNexusCityDecorationTextureKey('portal',decoration.id);
    if(!textureKey||!this.textures.exists(textureKey))return;
    // The original pavilion remains the readable architectural silhouette.
    // This independent ring texture is a subtle layer behind its doorway.
    const aura=this.add.image(point.x,point.y-50,textureKey)
      .setOrigin(0.5,0.5).setDisplaySize(46,34).setAlpha(0.38)
      .setDepth(nexusIsoDepth(anchor.x,anchor.y)+1.6);
    this.worldDecorationImages.set(decoration.id,aura);
  }

  private drawNexusNatureSprite(decoration: WorldDocument['decorations'][number]): boolean {
    // Twenty-two stable legacy tree records remain in saved worlds for
    // compatibility. Their old overlapping clusters are hidden in Nexus City;
    // reviewed district fixtures below replace them with individual trees,
    // ecology props and the single World Tree landmark.
    return this.pendingNexusCityAssets && decoration.type === 'tree' &&
      isNexusCityLegacyTreeDecorationId(decoration.id);
  }

  /** Mark the actual interactive facade with a small projected stone threshold. */
  private drawNexusDoorThreshold(
    graphic:Phaser.GameObjects.Graphics, building:{id:string;x:number;y:number}, footprint:readonly [number,number]
  ):void{
    if(!this.pendingNexusCityAssets)return;
    const {side,edge}=getNexusBuildingDoorThreshold(building,footprint);
    const [a,b]=edge;
    const dx=side==='east'?0.42:0,dy=side==='south'?0.42:0;
    const project=(x:number,y:number)=>{
      const elevation=getNexusCitySurfaceElevation(x,y);
      return nexusGridToIso(x,y,elevation,this.world.height);
    };
    const p=project(a.x,a.y),q=project(b.x,b.y);
    const r=project(b.x+dx,b.y+dy),t=project(a.x+dx,a.y+dy);
    graphic.fillStyle(0x645b51,1);
    graphic.fillTriangle(p.x,p.y+2,q.x,q.y+2,r.x,r.y+2);
    graphic.fillTriangle(p.x,p.y+2,r.x,r.y+2,t.x,t.y+2);
    graphic.fillStyle(0xd2bd94,1);
    graphic.fillTriangle(p.x,p.y,q.x,q.y,r.x,r.y);
    graphic.fillTriangle(p.x,p.y,r.x,r.y,t.x,t.y);
  }

  private drawNexusBuildingSprite(decoration: WorldDocument['decorations'][number]): boolean {
    if (decoration.type !== 'house') return false;
    const footprint = getNexusBuildingFootprint(decoration.id);
    if (!footprint) return false;

    // The generated raster atlas is intentionally not a runtime dependency.
    // Resolve every canonical, secondary-frontage and player-estate identity
    // to its authored code blueprint so houses never fall back to the flat
    // generic world-decoration painter.
    const secondaryBuilding = getNexusSecondaryBuilding(decoration.id);
    const identity = secondaryBuilding?.templateId
      ?? getNexusEstateHouseTemplateId(decoration.id)
      ?? decoration.id;
    const origin = getNexusBuildingGridOrigin(decoration, footprint);
    const anchorGridX = origin.x + footprint[0] / 2;
    const anchorGridY = origin.y + footprint[1];
    const anchorCellX = Math.max(0, Math.min(this.world.width - 1, Math.floor(anchorGridX)));
    const anchorCellY = Math.max(0, Math.min(this.world.height - 1, Math.floor(anchorGridY - 0.01)));
    const elevation = getWorldTerrainElevationLevel(
      anchorCellX, anchorCellY, this.world.tiles[anchorCellY]?.[anchorCellX], this.pendingNexusCityAssets
    );
    const foundation = this.add.graphics();
    const ground = drawNexusIsoBuildingFoundation(
      foundation, origin.x, origin.y, footprint[0], footprint[1], elevation, this.world.height
    );
    this.drawNexusDoorThreshold(foundation, decoration, footprint);
    const groundWorldX = anchorGridX * TILE_SIZE;
    const groundWorldY = anchorGridY * TILE_SIZE;
    foundation.setDepth(nexusIsoDepth(groundWorldX, groundWorldY) + 0.5);
    this.worldDecorationGraphics.set(decoration.id, foundation);

    const building = this.add.graphics();
    drawNexusBuilding(building, ground.x, ground.y, identity, this.currentAtmosphere, secondaryBuilding?.id);
    building.setDepth(nexusIsoDepth(groundWorldX, groundWorldY) + 2);
    this.worldDecorationGraphics.set(decoration.id + ':art', building);
    return true;
  }

  private drawNexusCityFixtureBuildingSprite(fixture: typeof NEXUS_CITY_FIXTURES[number]): boolean {
    if (fixture.type !== 'residential-house' || !fixture.buildingId) return false;
    const secondaryBuilding = getNexusSecondaryBuilding(fixture.buildingId);
    const identity = secondaryBuilding?.templateId
      ?? getNexusEstateHouseTemplateId(fixture.buildingId)
      ?? fixture.buildingId;
    const footprint = getNexusBuildingFootprint(fixture.buildingId);
    if (!footprint) return false;

    const origin = getNexusBuildingGridOrigin(fixture, footprint);
    const anchorGridX = origin.x + footprint[0] / 2;
    const anchorGridY = origin.y + footprint[1];
    const anchorCellX = Math.max(0, Math.min(this.world.width - 1, Math.floor(anchorGridX)));
    const anchorCellY = Math.max(0, Math.min(this.world.height - 1, Math.floor(anchorGridY - 0.01)));
    const elevation = getWorldTerrainElevationLevel(
      anchorCellX, anchorCellY, this.world.tiles[anchorCellY]?.[anchorCellX], this.pendingNexusCityAssets
    );
    const foundation = this.add.graphics();
    const ground = drawNexusIsoBuildingFoundation(
      foundation, origin.x, origin.y, footprint[0], footprint[1], elevation, this.world.height
    );
    this.drawNexusDoorThreshold(foundation, fixture, footprint);
    const groundWorldX = anchorGridX * TILE_SIZE;
    const groundWorldY = anchorGridY * TILE_SIZE;
    foundation.setDepth(nexusIsoDepth(groundWorldX, groundWorldY) + 0.5);
    this.cityFixtureGraphics.set(fixture.id, foundation);

    const building = this.add.graphics();
    drawNexusBuilding(building, ground.x, ground.y, identity, this.currentAtmosphere, secondaryBuilding?.id);
    building.setDepth(nexusIsoDepth(groundWorldX, groundWorldY) + 2);
    this.cityFixtureGraphics.set(fixture.id + ':art', building);
    return true;
  }

    private drawWorldDecorationGraphic(decoration: WorldDocument['decorations'][number]): void {
    const previous = this.worldDecorationGraphics.get(decoration.id);
    previous?.destroy();
    this.worldDecorationGraphics.delete(decoration.id);
    const previousBlueprintArt = this.worldDecorationGraphics.get(decoration.id + ':art');
    previousBlueprintArt?.destroy();
    this.worldDecorationGraphics.delete(decoration.id + ':art');
    const previousImage = this.worldDecorationImages.get(decoration.id);
    previousImage?.destroy();
    this.worldDecorationImages.delete(decoration.id);
    if (this.usesNexusIsoProjection() && this.drawNexusNatureSprite(decoration)) return;
    const anchor = this.getDecorationGroundAnchor(decoration);
    const point = this.getWorldRenderPoint(anchor.x, anchor.y);
    if(this.usesNexusIsoProjection()&&decoration.type==='portal')this.drawNexusPortalAura(decoration,anchor,point);
    // A newly built player home uses the same reviewed pixel architecture,
    // footprint, raised plinth and entrance threshold as its city template.
    if(this.usesNexusIsoProjection()&&this.drawNexusBuildingSprite(decoration))return;
    const graphic = this.add.graphics();
    const foundationAnchor = this.drawNexusProceduralBuildingFoundation(graphic, decoration);
    drawWorldDecoration(graphic, decoration.type, point.x, point.y, decoration.id, this.currentAtmosphere);
    const depthAnchor = foundationAnchor ?? anchor;
    graphic.setDepth(this.getWorldRenderDepth(depthAnchor.x, depthAnchor.y) + 2);
    this.worldDecorationGraphics.set(decoration.id, graphic);
  }

  private drawNexusCityPathOverlay(graphics:Phaser.GameObjects.Graphics):void{
    const traceRuns=(
      route:typeof NEXUS_CITY_SAND_ROUTES[number],
      expectedTile:'sand'|'water',
      color:number,
      width:number,
      alpha:number,
      steps=24
    ):void=>{
      const samples=sampleNexusCitySpline(route,steps);
      let run:Array<{x:number;y:number}>=[];
      const strokeRun=():void=>{
        if(run.length<2){run=[];return;}
        graphics.lineStyle(width,color,alpha);
        graphics.beginPath();
        graphics.moveTo(run[0]!.x,run[0]!.y);
        for(let index=1;index<run.length;index+=1){
          const point=run[index]!;
          graphics.lineTo(point.x,point.y);
        }
        graphics.strokePath();
        run=[];
      };
      for(const sample of samples){
        const cellX=Math.max(0,Math.min(this.world.width-1,Math.round(sample.x)));
        const cellY=Math.max(0,Math.min(this.world.height-1,Math.round(sample.y)));
        if(!canDrawNexusCitySplineOnSurface(expectedTile,this.world.tiles[cellY]?.[cellX])){
          strokeRun();
          continue;
        }
        run.push(this.getWorldRenderPoint((sample.x+0.5)*TILE_SIZE,(sample.y+0.5)*TILE_SIZE));
      }
      strokeRun();
    };

    // Render every authored district connector, not only the river. Each route
    // gets a soft offset shadow and a narrow warm highlight so the one-cell
    // navigation lanes read as continuous, hand-laid paths in the 2.5D view.
    for (const route of NEXUS_CITY_SAND_ROUTES) {
      traceRuns(route, 'sand', 0x514b42, 5.5, 0.16, 32);
      traceRuns(route, 'sand', 0xd9c39b, 2.6, 0.38, 32);
      traceRuns(route, 'sand', 0xf2dfb8, 1.0, 0.34, 32);
    }
    // The river uses a cool, restrained edge glint so it stays distinct from
    // the warm pedestrian network without becoming a bright outline.
    traceRuns(NEXUS_CITY_RIVER_ROUTE as typeof NEXUS_CITY_SAND_ROUTES[number],
      'water',0x285b68,4,0.2,32);
    traceRuns(NEXUS_CITY_RIVER_ROUTE as typeof NEXUS_CITY_SAND_ROUTES[number],
      'water',0xc3e4d7,1.8,0.42,32);
    document.documentElement.dataset.nexusCitySmoothRoadPaths=String(NEXUS_CITY_SAND_ROUTES.length);
    document.documentElement.dataset.nexusCitySmoothRiverPaths='1';
  }

  private drawWorld(): void {
    const isoProjection = this.usesNexusIsoProjection();
    this.worldTerrainBaseGraphic?.destroy();
    this.worldTerrainBaseGraphic=undefined;
    this.worldTerrainPathOverlay?.destroy();
    this.worldTerrainPathOverlay=undefined;
    for(const sprite of this.nexusAmbientSprites)sprite.destroy();
    this.nexusAmbientSprites=[];
    for (const chunk of this.worldTerrainChunks) chunk.graphic.destroy();
    this.worldTerrainChunks = [];
    for (const chunk of this.worldTerrainSideChunks) chunk.graphic.destroy();
    this.worldTerrainSideChunks = [];
    for (const graphic of this.worldDecorationGraphics.values()) graphic.destroy();
    this.worldDecorationGraphics.clear();
    for (const image of this.worldDecorationImages.values()) image.destroy();
    this.worldDecorationImages.clear();
    for (const graphic of this.cityFixtureGraphics.values()) graphic.destroy();
    this.cityFixtureGraphics.clear();
    for (const canopy of this.cityTreeCanopyGraphics.values()) canopy.destroy();
    this.cityTreeCanopyGraphics.clear();
    for (const image of this.cityFixtureImages.values()) image.destroy();
    this.cityFixtureImages.clear();

    if(isoProjection){
      const base=this.add.graphics().setDepth(-2);
      base.fillStyle(NEXUS_ISO_BASE_GRASS_COLOR,1);
      const corners=[
        nexusGridToIso(0,0,0,this.world.height),
        nexusGridToIso(this.world.width,0,0,this.world.height),
        nexusGridToIso(this.world.width,this.world.height,0,this.world.height),
        nexusGridToIso(0,this.world.height,0,this.world.height)
      ].map(point=>new Phaser.Math.Vector2(point.x,point.y));
      base.fillPoints(corners,true);
      this.worldTerrainBaseGraphic=base;
    }

    for (const bounds of getWorldTerrainChunkBounds(this.world.width, this.world.height)) {
      const graphic = this.add.graphics()
        .setPosition(isoProjection ? 0 : bounds.startX * TILE_SIZE, isoProjection ? 0 : bounds.startY * TILE_SIZE)
        .setDepth(0);
      const sideGraphic = isoProjection ? this.add.graphics().setDepth(1) : undefined;
      for (let localY = 0; localY < bounds.height; localY += 1) {
        const y = bounds.startY + localY;
        for (let localX = 0; localX < bounds.width; localX += 1) {
          const x = bounds.startX + localX;
          const tile = this.world.tiles[y]?.[x] ?? 'grass';
          const neighbours = {
            north: y > 0 ? this.world.tiles[y - 1]?.[x] : undefined,
            east: x + 1 < this.world.width ? this.world.tiles[y]?.[x + 1] : undefined,
            south: y + 1 < this.world.height ? this.world.tiles[y + 1]?.[x] : undefined,
            west: x > 0 ? this.world.tiles[y]?.[x - 1] : undefined
          };
          if (isoProjection) {
            const elevation = getWorldTerrainElevationLevel(x + 0.5,y + 0.5,tile,this.pendingNexusCityAssets);
            const center = nexusGridToIso(x + 0.5, y + 0.5, elevation, this.world.height);
            const season=this.currentAtmosphere?.season??'summer';
            drawNexusIsoTileTop(graphic, center.x, center.y, tile, x, y, neighbours, season, this.pendingNexusCityAssets);
            // Keep tall modular props separate from the continuous ground surface.
            if (sideGraphic) drawNexusIsoTileCliffs(sideGraphic,x,y,tile,neighbours.east,neighbours.south,this.world.height,this.currentAtmosphere?.season??'summer',this.pendingNexusCityAssets);
          } else {
            drawWorldTile(graphic, localX * TILE_SIZE, localY * TILE_SIZE, tile, x, y, neighbours);
          }
        }
      }
      this.worldTerrainChunks.push({ graphic, ...bounds });
      if (sideGraphic) this.worldTerrainSideChunks.push({ graphic: sideGraphic, ...bounds });
    }

    if(isoProjection&&this.world.id==='astrix-multiverse-lobby'){
      const overlay=this.add.graphics().setDepth(1.15);
      this.drawNexusCityPathOverlay(overlay);
      this.worldTerrainPathOverlay=overlay;
    }

    // All city and estate houses now use the reviewed 2px code-blueprint renderer.
    // Raster atlas crops remain archival references and are not a runtime dependency.
    document.documentElement.dataset.nexusCityBuildingRenderer = 'code-blueprint';
    document.documentElement.dataset.nexusCityBuildingCodeBlueprintCoverage = '20/20';
    document.documentElement.dataset.nexusCityBuildingRasterDisplayCoverage = '0/20';
    // Props and buildings use their projected ground anchors; art remains upright.
    for (const decoration of this.world.decorations) {
      if (isNpcDecoration(decoration)) continue;
      const anchor = this.getDecorationGroundAnchor(decoration);
      if (isoProjection && this.drawNexusBuildingSprite(decoration)) continue;
      if (isoProjection && this.drawNexusNatureSprite(decoration)) continue;
      const point = this.getWorldRenderPoint(anchor.x, anchor.y);
      if(isoProjection&&decoration.type==='portal')this.drawNexusPortalAura(decoration,anchor,point);
      const graphic = this.add.graphics();
      const foundationAnchor = this.drawNexusProceduralBuildingFoundation(graphic, decoration);
      drawWorldDecoration(graphic, decoration.type, point.x, point.y, decoration.id, this.currentAtmosphere);
      const depthAnchor = foundationAnchor ?? anchor;
      graphic.setDepth(this.getWorldRenderDepth(depthAnchor.x, depthAnchor.y) + 2);
      this.worldDecorationGraphics.set(decoration.id, graphic);
    }

    if (this.pendingNexusCityAssets) {
      // Fixed street fixtures belong to Nexus City only; each realm renders its own authored decorations.
      document.documentElement.dataset.nexusCityCodeFixtureArt=String(NEXUS_CITY_FIXTURES.length);
      const activeFestival=getNexusCityFestival(this.getSimulationDate());
      let animatedWildlifeCount=0;
      for (const fixture of this.cityFixtures) {
        if(fixture.festival&&fixture.festival!==activeFestival?.id)continue;
        const fixtureBuildingFootprint=fixture.type==='residential-house'&&fixture.buildingId
          ?getNexusBuildingFootprint(fixture.buildingId):undefined;
        const worldX = fixtureBuildingFootprint
          ?(fixture.x-Math.floor(fixtureBuildingFootprint[0]/2)+fixtureBuildingFootprint[0]/2)*TILE_SIZE
          :(fixture.x+0.5)*TILE_SIZE;
        const worldY = fixtureBuildingFootprint
          ?(fixture.y-Math.floor(fixtureBuildingFootprint[1]/2)+fixtureBuildingFootprint[1])*TILE_SIZE
          :(fixture.y+0.5)*TILE_SIZE;
        const point = this.getWorldRenderPoint(worldX, worldY);
        const graphic = this.add.graphics();
        if(this.drawNexusCityFixtureBuildingSprite(fixture)){
          graphic.destroy();
          continue;
        }
        const fixtureTextureKey=getNexusCityFixtureTextureKey(fixture.id,fixture.type);
        if(fixtureTextureKey&&this.textures.exists(fixtureTextureKey)){
          const spriteScale=fixture.type==='tree'?getNexusCityTreeFixtureDisplayScale(fixture.id)
            :fixture.type==='bridge'||fixture.type==='waterfall'||fixture.type==='market-stall'||fixture.type==='flower-cart'
              ?NEXUS_CITY_VISUAL_SCALE.fixtureLarge
              :NEXUS_CITY_VISUAL_SCALE.fixtureMedium;
          const image=this.add.image(point.x,point.y+31,fixtureTextureKey)
            .setOrigin(0.5,1)
            .setScale(spriteScale)
            .setDepth(this.getWorldRenderDepth(worldX,worldY)+1.5);
          this.cityFixtureImages.set(fixture.id,image);
          graphic.setDepth(this.getWorldRenderDepth(worldX,worldY)+1.5).setVisible(false);
        }else{
          const fixtureIdentity=fixture.type==='world-tree'
            ? fixture.id+':'+(this.currentAtmosphere?.season??'summer')
            : fixture.buildingId??fixture.id;
          drawCityFixture(graphic,fixture.type,point.x,point.y,fixtureIdentity,this.currentAtmosphere);
          if(fixture.type==='world-tree'){
            // Scale around the true root contact point so the landmark stays
            // grounded and its visible/culling bounds use the same dimensions.
            const landmarkScale=WORLD_TREE_HERO_DISPLAY_SCALE;
            graphic.setPosition(point.x*(1-landmarkScale),point.y*(1-landmarkScale))
              .setScale(landmarkScale);
          }
          if(fixture.type==='tree'){
            const treeScale=getNexusCityTreeFixtureDisplayScale(fixture.id);
            // Scale the source drawing around its ground anchor so the trunk stays on its tile.
            graphic.setPosition(point.x*(1-treeScale),point.y*(1-treeScale)).setScale(treeScale);
            // Keep foreground boughs depth-sorted separately so residents can
            // pass beneath the tree and be partially occluded by its leaves.
            const canopy=this.add.graphics();
            drawTreeCanopyForeground(
              canopy,point.x,point.y,fixture.id,
              this.currentAtmosphere??getNexusWorldAtmosphere(this.getSimulationDate(),this.world.id)
            );
            canopy.setPosition(point.x*(1-treeScale),point.y*(1-treeScale))
              .setScale(treeScale)
              .setDepth(this.getWorldRenderDepth(worldX,worldY)+2.25);
            this.cityTreeCanopyGraphics.set(fixture.id,canopy);
          }else if(fixture.type!=='world-tree'){
            // Larger secondary props keep the fixed city dressing readable
            // beside the unified 72px resident scale, without moving anchors.
            const fixtureScale=getNexusCityProceduralFixtureDisplayScale(fixture.type);
            if(fixtureScale!==1){
              graphic.setPosition(point.x*(1-fixtureScale),point.y*(1-fixtureScale))
                .setScale(fixtureScale);
            }
          }
          graphic.setDepth(this.getWorldRenderDepth(worldX,worldY)+1.5).setVisible(true);
        }
        this.cityFixtureGraphics.set(fixture.id,graphic);
        const ambientMotion=fixtureTextureKey?undefined:getCityFixtureAmbientMotion(fixture.type);
        if(ambientMotion){
          animatedWildlifeCount+=1;
          this.tweens.add({
            targets:graphic,
            x:ambientMotion.offsetX,
            y:ambientMotion.offsetY,
            alpha:ambientMotion.alpha,
            duration:ambientMotion.durationMs,
            delay:(fixture.x*31+fixture.y*17)%ambientMotion.durationMs,
            yoyo:true,
            repeat:-1,
            ease:'Sine.easeInOut'
          });
        }
      }
      document.documentElement.dataset.nexusCityAnimatedWildlifeFixtures=String(animatedWildlifeCount);
      const secondaryHouses=NEXUS_CITY_FIXTURES.filter(fixture=>fixture.type==='residential-house');
      document.documentElement.dataset.nexusCitySecondaryHouseRasterArt=String(
        secondaryHouses.filter(fixture=>this.cityFixtureImages.has(fixture.id)).length
      )+'/'+secondaryHouses.length;
      const fixedTreeCount=NEXUS_CITY_FIXTURES.filter(f=>f.type==='tree').length;
      document.documentElement.dataset.nexusCityRasterTreeArt='0/'+fixedTreeCount;
      document.documentElement.dataset.nexusCityCodeTreeArt=fixedTreeCount+'/'+fixedTreeCount;
      const bridgeFixtures=NEXUS_CITY_FIXTURES.filter(fixture=>fixture.type==='bridge');
      // Count visible rendered bridges independently from whether a fixture
      // uses a raster texture or the reviewed 2px code-drawn renderer.
      document.documentElement.dataset.nexusBridgeArt=String(bridgeFixtures.length);
      document.documentElement.dataset.nexusBridgeRasterArt=String(
        bridgeFixtures.filter(fixture=>this.cityFixtureImages.has(fixture.id)).length
      );
    }
  }
  /**
   * Phaser 4 Graphics has no Size component, so its command buffer is not
   * camera-culled automatically. Apply explicit camera visibility to static
   * terrain chunks, props, street fixtures and resident containers.
   */
  private updateWorldRenderVisibility(): void {
    if (this.isShuttingDown) return;
    const view = this.cameras.main.worldView;
    const isoProjection = this.usesNexusIsoProjection();
    const occlusionPlayer = isoProjection && !this.cityOverview && !this.nexusInteriorOverlay
      ? this.getWorldRenderPoint(this.renderX, this.renderY) : undefined;
    const occlusionDepth = this.getWorldRenderDepth(this.renderX, this.renderY);
    let playerVisualDepth = occlusionDepth + 3;
    const intersects = (left: number, top: number, right: number, bottom: number, padding = 0): boolean =>
      right >= view.x - padding && left <= view.right + padding &&
      bottom >= view.y - padding && top <= view.bottom + padding;

    const updateChunkVisibility = (chunk: TerrainRenderChunk): void => {
      const bounds = isoProjection
        ? getNexusIsoChunkBounds(chunk.startX, chunk.startY, chunk.width, chunk.height, this.world.height)
        : {
            x: chunk.startX * TILE_SIZE, y: chunk.startY * TILE_SIZE,
            width: chunk.width * TILE_SIZE, height: chunk.height * TILE_SIZE
          };
      const visible = intersects(bounds.x, bounds.y, bounds.x + bounds.width, bounds.y + bounds.height, TILE_SIZE);
      if (chunk.graphic.visible !== visible) chunk.graphic.setVisible(visible);
    };
    for (const chunk of this.worldTerrainChunks) updateChunkVisibility(chunk);
    for (const chunk of this.worldTerrainSideChunks) updateChunkVisibility(chunk);

    for (const decoration of this.world.decorations) {
      if (isNpcDecoration(decoration)) {
        const container = this.npcActorContainers.get(decoration.id);
        if (!container) continue;
        const visible = !this.npcIndoorResidents.has(decoration.id) && intersects(container.x - 8, container.y - 80, container.x + 8, container.y + 8, TILE_SIZE * 3);
        if (container.visible !== visible) container.setVisible(visible);
        continue;
      }
      const anchor = this.getDecorationGroundAnchor(decoration);
      const point = this.getWorldRenderPoint(anchor.x, anchor.y);
      const image = this.worldDecorationImages.get(decoration.id);
      if (image) {
        const visible = intersects(point.x - TILE_SIZE * 6, point.y - TILE_SIZE * 8, point.x + TILE_SIZE * 6, point.y + TILE_SIZE, TILE_SIZE * 2);
        if (image.visible !== visible) image.setVisible(visible);
        const foundation = this.worldDecorationGraphics.get(decoration.id);
        if (foundation && foundation.visible !== visible) foundation.setVisible(visible);
        if (decoration.type === 'house') {
          const bounds = image.getBounds();
          const depth = this.getWorldRenderDepth(anchor.x, anchor.y);
          const alpha = occlusionPlayer && visible ? getNexusOcclusionAlpha(
            {left:bounds.left,top:bounds.top,right:bounds.right,bottom:bounds.bottom}, depth, occlusionPlayer, occlusionDepth
          ) : 1;
          if (alpha < 1) playerVisualDepth = Math.max(playerVisualDepth, depth + 3);
          if (image.alpha !== alpha) image.setAlpha(alpha);
        }
        continue;
      }
      const graphic = this.worldDecorationGraphics.get(decoration.id);
      if (!graphic) continue;
      const padding = decoration.type === 'house' || decoration.type === 'land-plot' ? TILE_SIZE * 8 : TILE_SIZE * 3;
      const visible = intersects(point.x, point.y - padding, point.x, point.y + TILE_SIZE, padding);
      if (graphic.visible !== visible) graphic.setVisible(visible);
      if (decoration.type === 'house' && isoProjection) {
        const footprint = getNexusBuildingFootprint(decoration.id);
        const span = footprint ? footprint[0] + footprint[1] : 10;
        const halfWidth = (span * 32 + 24) / 2;
        const bounds = {left:point.x-halfWidth,top:point.y-(span*16+144),right:point.x+halfWidth,bottom:point.y+TILE_SIZE};
        const depth = this.getWorldRenderDepth(anchor.x, anchor.y);
        const alpha = occlusionPlayer && visible ? getNexusOcclusionAlpha(bounds, depth, occlusionPlayer, occlusionDepth) : 1;
        if (alpha < 1) playerVisualDepth = Math.max(playerVisualDepth, depth + 3);
        if (graphic.alpha !== alpha) graphic.setAlpha(alpha);
      }
    }

    for (const [fixtureId,graphic] of this.cityFixtureGraphics) {
      const fixture = this.cityFixturesById.get(fixtureId);
      if (!fixture) continue;
      const fixtureBuildingFootprint=fixture.type==='residential-house'&&fixture.buildingId
        ?getNexusBuildingFootprint(fixture.buildingId):undefined;
      const worldX=fixtureBuildingFootprint
        ?(fixture.x-Math.floor(fixtureBuildingFootprint[0]/2)+fixtureBuildingFootprint[0]/2)*TILE_SIZE
        :(fixture.x+0.5)*TILE_SIZE;
      const worldY=fixtureBuildingFootprint
        ?(fixture.y-Math.floor(fixtureBuildingFootprint[1]/2)+fixtureBuildingFootprint[1])*TILE_SIZE
        :(fixture.y+0.5)*TILE_SIZE;
      const point = this.getWorldRenderPoint(worldX, worldY);
      const woodlandTree=fixture.id.startsWith('woods-tree-');
      const treeHalfWidth=fixture.type==='tree'?(woodlandTree?120:104):fixture.type==='residential-house'?160:0;
      const visualBounds=fixture.type==='world-tree'
        ? getWorldTreeHeroRenderBounds(point.x,point.y)
        : fixture.type==='residential-house'
          ? {left:point.x-160,top:point.y-256,right:point.x+160,bottom:point.y+64}
          : {
              left:point.x-treeHalfWidth,
              top:point.y-(fixture.type==='tree'?TILE_SIZE*9:TILE_SIZE*4),
              right:point.x+treeHalfWidth,
              bottom:point.y+TILE_SIZE
            };
      const visible=intersects(visualBounds.left,visualBounds.top,visualBounds.right,visualBounds.bottom,TILE_SIZE*5);
      const showVector=visible&&(!this.cityFixtureImages.has(fixture.id)||fixture.type==='residential-house');
      if (graphic.visible !== showVector) graphic.setVisible(showVector);
      const canopy=this.cityTreeCanopyGraphics.get(fixture.id);
      if(canopy&&canopy.visible!==showVector)canopy.setVisible(showVector);
      if (fixture.type === 'tree' || fixture.type === 'world-tree' || fixture.type === 'residential-house') {
        const alpha = occlusionPlayer && visible
          ? getNexusOcclusionAlpha(visualBounds, this.getWorldRenderDepth(worldX, worldY), occlusionPlayer, occlusionDepth) : 1;
        if (alpha < 1) playerVisualDepth = Math.max(playerVisualDepth, this.getWorldRenderDepth(worldX, worldY) + 3);
        if (graphic.alpha !== alpha) graphic.setAlpha(alpha);
        if (canopy && canopy.alpha !== alpha) canopy.setAlpha(alpha);
      }
    }
    for(const [fixtureId,image] of this.cityFixtureImages){
      const fixture=this.cityFixturesById.get(fixtureId);
      if(!fixture)continue;
      const fixtureBuildingFootprint=fixture.type==='residential-house'&&fixture.buildingId
        ?getNexusBuildingFootprint(fixture.buildingId):undefined;
      const worldX=fixtureBuildingFootprint
        ?(fixture.x-Math.floor(fixtureBuildingFootprint[0]/2)+fixtureBuildingFootprint[0]/2)*TILE_SIZE
        :(fixture.x+0.5)*TILE_SIZE;
      const worldY=fixtureBuildingFootprint
        ?(fixture.y-Math.floor(fixtureBuildingFootprint[1]/2)+fixtureBuildingFootprint[1])*TILE_SIZE
        :(fixture.y+0.5)*TILE_SIZE;
      const point=this.getWorldRenderPoint(worldX,worldY);
      const woodlandTree=fixture.id.startsWith('woods-tree-');
      const treeHalfWidth=fixture.type==='tree'?(woodlandTree?120:104):fixture.type==='residential-house'?160:64;
      const topPadding=fixture.type==='residential-house'?256:fixture.type==='tree'?TILE_SIZE*9:fixture.type==='waterfall'?160:128;
      const bottomPadding=fixture.type==='residential-house'?64:TILE_SIZE;
      const visible=intersects(point.x-treeHalfWidth,point.y-topPadding,point.x+treeHalfWidth,point.y+bottomPadding,TILE_SIZE*5);
      if(image.visible!==visible)image.setVisible(visible);
      if (fixture.type === 'tree' || fixture.type === 'world-tree' || fixture.type === 'residential-house') {
        const bounds = {left:point.x-treeHalfWidth,top:point.y-topPadding,right:point.x+treeHalfWidth,bottom:point.y+bottomPadding};
        const alpha = occlusionPlayer && visible
          ? getNexusOcclusionAlpha(bounds, this.getWorldRenderDepth(worldX, worldY), occlusionPlayer, occlusionDepth) : 1;
        if (alpha < 1) playerVisualDepth = Math.max(playerVisualDepth, this.getWorldRenderDepth(worldX, worldY) + 3);
        if (image.alpha !== alpha) image.setAlpha(alpha);
      }
    }
    // Keep the local actor legible above a faded foreground canopy.
    if (occlusionPlayer) {
      this.avatarGraphics?.setDepth(playerVisualDepth);
      this.avatarImage?.setDepth(playerVisualDepth);
    }
  }

  private drawNpcCharacters(): void {
    const activeIds = new Set<string>();
    for (const decoration of this.world.decorations) {
      if (!isNpcDecoration(decoration)) continue;
      activeIds.add(decoration.id);
      let graphic = this.npcGraphics.get(decoration.id);
      if (!graphic || !graphic.scene) {
        graphic = this.add.graphics();
        this.npcGraphics.set(decoration.id, graphic);
      }
      const logicalCenterX = (decoration.x + 0.5) * TILE_SIZE;
      const logicalCenterY = (decoration.y + 0.5) * TILE_SIZE;
      const projectedCenter = this.getWorldRenderPoint(logicalCenterX, logicalCenterY);
      const centerX = projectedCenter.x;
      const centerY = projectedCenter.y;
      const groundDepth = this.getWorldRenderDepth(logicalCenterX, logicalCenterY);
      const characterId = decoration.type === 'npc' ? 'npc_mira' : decoration.type;
      const character = getWorldCharacter(characterId);
      const textureKey = getNpcCharacterArtTextureKey(characterId);
      let actorImage = this.npcActorImages.get(decoration.id);
      let shadowGraphic = this.npcShadowGraphics.get(decoration.id);
      if (!shadowGraphic || !shadowGraphic.scene) {
        shadowGraphic = this.add.graphics();
        if (this.usesNexusIsoProjection()) drawNexusIsoGroundShadow(shadowGraphic,0,2,NEXUS_CITY_VISUAL_SCALE.actorShadowWidthPx,NEXUS_CITY_VISUAL_SCALE.actorShadowHeightPx,0x263a35,0.42);
        this.npcShadowGraphics.set(decoration.id,shadowGraphic);
      }

      if (textureKey && this.textures.exists(textureKey)) {
        if (!actorImage || !actorImage.scene) {
          actorImage = this.add.sprite(0, 0, textureKey, getNpcCharacterArtFrameIndex(this.npcFacings.get(decoration.id) ?? 'down'))
            .setOrigin(0.5, NPC_CHARACTER_ART_FOOT_PIVOT.y / NPC_CHARACTER_ART_RIG_SIZE)
            .setScale(this.getNpcActorDisplayScale())
            .setFlipX(npcArtFacesLeft(this.npcFacings.get(decoration.id) ?? 'down'));
          this.npcActorImages.set(decoration.id, actorImage);
        } else {
          if (actorImage.texture.key !== textureKey) actorImage.setTexture(textureKey);
          actorImage
            .setOrigin(0.5, NPC_CHARACTER_ART_FOOT_PIVOT.y / NPC_CHARACTER_ART_RIG_SIZE)
            .setScale(this.getNpcActorDisplayScale())
            .setFrame(getNpcCharacterArtFrameIndex(this.npcFacings.get(decoration.id) ?? 'down'))
            .setFlipX(npcArtFacesLeft(this.npcFacings.get(decoration.id) ?? 'down'))
            .setPosition(0, 0);
        }
        graphic.clear().setVisible(false);
      } else {
        if (actorImage) {
          actorImage.destroy();
          this.npcActorImages.delete(decoration.id);
          actorImage = undefined;
        }
        graphic.setVisible(true).setScale(this.getNativeCharacterPixelScale());
      }

      if (!this.npcNextBlinkAt.has(decoration.id)) {
        this.npcNextBlinkAt.set(decoration.id, this.time.now + 3_000 + (this.hashNpcId(decoration.id) % 2_001));
      }
      if (this.world.id === 'astrix-multiverse-lobby') {
        const routine = getNexusNpcRoutine(characterId, this.getSimulationDate());
        const routineAction = routine?.action ?? '';
        this.npcRoutineActions.set(decoration.id, this.getRoutineVisualAction(routineAction));
        this.npcRoutineMoodActions.set(decoration.id, routineAction);
        this.npcEmotionStates.set(decoration.id, getNpcCharacterRoutineEmotion(routineAction));
        if(routine&&shouldHideNpcForIndoorSleep(routine,decoration))this.npcIndoorResidents.add(decoration.id);
        else this.npcIndoorResidents.delete(decoration.id);
      } else {
        this.npcRoutineActions.set(decoration.id, 'idle');
        this.npcRoutineMoodActions.set(decoration.id, '');
        this.npcEmotionStates.set(decoration.id, 'neutral');
        this.npcIndoorResidents.delete(decoration.id);
      }

      const currentEmotion=this.npcEmotionStates.get(decoration.id) ?? 'neutral';
      const authoredEmotionFrame=getNpcCharacterAuthoredEmotionFrameIndex(characterId,currentEmotion);
      let emotionImage=this.npcEmotionImages.get(decoration.id);
      if(textureKey&&this.textures.exists(textureKey)&&authoredEmotionFrame!==undefined){
        if(!emotionImage||!emotionImage.scene){
          emotionImage=this.add.sprite(0,this.getNpcActorEmotionAnchorY(),textureKey,authoredEmotionFrame)
            .setOrigin(0.5,0)
            .setScale(this.getNpcActorEmotionDisplayScale())
            .setFlipX(npcArtFacesLeft(this.npcFacings.get(decoration.id) ?? 'down'));
          this.npcEmotionImages.set(decoration.id,emotionImage);
        }else{
          emotionImage.setTexture(textureKey)
            .setFrame(authoredEmotionFrame)
            .setOrigin(0.5,0)
            .setScale(NPC_CHARACTER_ART_EMOTION_DISPLAY_SCALE)
            .setPosition(0,this.getNpcActorEmotionAnchorY())
            .setFlipX(npcArtFacesLeft(this.npcFacings.get(decoration.id) ?? 'down'))
            .setVisible(true);
        }
      }else if(emotionImage){
        emotionImage.setVisible(false);
      }

      let label = this.npcNameLabels.get(decoration.id);
      if (!label || !label.scene) {
        label = this.add.text(0, this.getNpcNameLabelOffsetY(), character.name, {
          fontFamily: 'monospace',
          fontSize: '9px',
          color: '#f7f3ff',
          backgroundColor: '#17192b',
          padding: { x: 4, y: 2 },
          align: 'center'
        }).setOrigin(0.5, 1).setVisible(false);
        this.npcNameLabels.set(decoration.id, label);
      } else {
        label.setText(character.name).setPosition(0, this.getNpcNameLabelOffsetY());
      }

      let bubble = this.npcLifeBubbleLabels.get(decoration.id);
      if (!bubble || !bubble.scene) {
        bubble = this.add.text(0, this.getNpcLifeBubbleOffsetY(), '', {
          fontFamily: 'sans-serif',
          fontSize: '9px',
          color: '#2a2233',
          backgroundColor: '#fff4d8',
          padding: { x: 5, y: 3 },
          align: 'center',
          wordWrap: { width: 190 },
          stroke: '#fff4d8',
          strokeThickness: 1
        }).setOrigin(0.5, 1).setVisible(false);
        this.npcLifeBubbleLabels.set(decoration.id, bubble);
      }


      let container = this.npcActorContainers.get(decoration.id);
      if (!container || !container.scene) {
        const children: Phaser.GameObjects.GameObject[] = [shadowGraphic,graphic];
        if (actorImage) children.push(actorImage);
        if (emotionImage) children.push(emotionImage);
        children.push(label,bubble);
        container = this.add.container(centerX, centerY, children);
        this.npcActorContainers.set(decoration.id, container);
      } else {
        container.setPosition(centerX, centerY);
        if (!container.list.includes(shadowGraphic)) container.addAt(shadowGraphic,0);
        if (actorImage && !container.list.includes(actorImage)) container.add(actorImage);
        if (emotionImage && !container.list.includes(emotionImage)) container.add(emotionImage);
      }

      if (actorImage) {
        this.renderNpcCharacter(decoration.id, 0);
        actorImage.setPosition(0, 0);
      } else {
        graphic.setPosition(0, 0).setVisible(true).clear();
        drawPixelCharacter(
          graphic, 0, 0, characterId, 0,
          this.npcFacings.get(decoration.id) ?? 'down',
          this.getNpcPose(decoration.id),
          this.getNativeCharacterHorizontalOutputScale()
        );
        graphic.setScale(this.getNativeCharacterPixelScale());
      }
      label.setPosition(0, this.getNpcNameLabelOffsetY());
      bubble.setPosition(0, this.getNpcLifeBubbleOffsetY());
      container.setDepth(groundDepth + 2).setVisible(!this.npcIndoorResidents.has(decoration.id));
    }

    for (const [id, container] of this.npcActorContainers) {
      if (activeIds.has(id)) continue;
      container.destroy(true);
      this.npcActorContainers.delete(id);
      this.npcIndoorResidents.delete(id);
      this.npcGraphics.delete(id);
      this.npcActorImages.delete(id);
      this.npcShadowGraphics.delete(id);
      this.npcEmotionImages.delete(id);
      this.npcEmotionTimers.get(id)?.remove(false);
      this.npcEmotionTimers.delete(id);
      this.npcEmotionStates.delete(id);
      this.npcRoutineMoodActions.delete(id);
      this.npcDetailTimers.get(id)?.remove(false);
      this.npcDetailTimers.delete(id);
      // The parent actor container was destroyed above; its detail panel is
      // already destroyed as a child, so only release the lookup here.
      this.npcDetailPanels.delete(id);
      this.npcNameLabels.delete(id);
      this.npcLifeBubbleLabels.delete(id);
      this.npcLifeBubbleTimers.get(id)?.remove(false);
      this.npcLifeBubbleTimers.delete(id);
    }
    const totalNpcCount = this.npcDecorationsById.size;
    const sourceRigCount=this.pendingNexusCityAssets?this.npcActorImages.size:0;
    const nativeRendererCount=this.pendingNexusCityAssets?Math.max(0,totalNpcCount-sourceRigCount):0;
    const nativeIdentityIds=new Set(NEXUS_NATIVE_IDENTITY_REDRAW_IDS);
    // Count the renderer actually attached to each actor. The playable-source
    // allow-list can contain identities whose source rigs remain blocked by
    // per-sheet QA; those characters still use the native identity redraw.
    const nativeIdentityCount=this.pendingNexusCityAssets
      ? [...this.npcDecorationsById.values()].filter((decoration)=>{
          const id=decoration.type==='npc'?'npc_mira':decoration.type;
          return !this.npcActorImages.has(decoration.id)&&nativeIdentityIds.has(id);
        }).length
      : 0;
    const nativeProceduralCount=Math.max(0,nativeRendererCount-nativeIdentityCount);
    // Nexus City combines only exact/review-cleared source rigs with the native
    // renderer. Both use a shared 64px foot-to-head display height; flagged and
    // provisional mappings never become live assets automatically.
    document.documentElement.dataset.npcArtState = getNpcCharacterArtCoverage(
      this.pendingNexusCityAssets ? [...this.npcGraphics.keys()] : [...this.npcActorImages.keys()],
      totalNpcCount
    );
    document.documentElement.dataset.npcArtMode = this.pendingNexusCityAssets
      ? 'mixed-reviewed-source-rigs'
      : 'sprite-sheet';
    document.documentElement.dataset.npcSourceArtState = this.pendingNexusCityAssets
      ? sourceRigCount + '/' + totalNpcCount
      : 'not-applicable';
    document.documentElement.dataset.npcNativeFallbackState = this.pendingNexusCityAssets
      ? nativeRendererCount + '/' + totalNpcCount
      : 'not-applicable';
    document.documentElement.dataset.npcNativeRendererState = this.pendingNexusCityAssets
      ? nativeRendererCount + '/' + totalNpcCount
      : 'not-applicable';
    document.documentElement.dataset.npcReviewedSourceArtReferenceState = this.pendingNexusCityAssets
      ? NEXUS_PLAYABLE_SOURCE_ART_IDS.length + '/80'
      : 'not-applicable';
    document.documentElement.dataset.npcNativeProceduralStyleState = this.pendingNexusCityAssets
      ? nativeProceduralCount + '/' + totalNpcCount
      : 'not-applicable';
    document.documentElement.dataset.npcSourceArtDisplayScale = this.pendingNexusCityAssets
      ? NEXUS_CITY_NPC_CHARACTER_ART_DISPLAY_SCALE.toFixed(4)
      : 'not-applicable';
    document.documentElement.dataset.npcNativeRendererScale = this.pendingNexusCityAssets
      ? String(NEXUS_CITY_NATIVE_CHARACTER_PIXEL_SCALE)
      : 'not-applicable';
    // Backward-compatible diagnostic: the city now uses one native scale for all NPCs.
    document.documentElement.dataset.npcNativeFallbackDisplayScale = this.pendingNexusCityAssets
      ? String(NEXUS_CITY_NATIVE_CHARACTER_PIXEL_SCALE)
      : 'not-applicable';
    document.documentElement.dataset.nexusCityActorHeightPx = this.pendingNexusCityAssets
      ? String(NEXUS_CITY_VISUAL_SCALE.actorHeightPx)
      : 'not-applicable';
    document.documentElement.dataset.npcReferenceProfileState = this.pendingNexusCityAssets
      ? NEXUS_REFERENCE_GUIDED_CHARACTER_IDS.length + '/80'
      : 'not-applicable';
    document.documentElement.dataset.npcNativeIdentityRedrawState = this.pendingNexusCityAssets
      ? nativeIdentityCount + '/' + totalNpcCount
      : 'not-applicable';
    document.documentElement.dataset.npcVerifiedReferenceSourceState = this.pendingNexusCityAssets
      ? NEXUS_VERIFIED_REFERENCE_SOURCE_IDS.length + '/80'
      : 'not-applicable';
    document.documentElement.dataset.npcSupplementalReferenceSourceState = this.pendingNexusCityAssets
      ? NEXUS_SUPPLEMENTAL_REFERENCE_SOURCE_IDS.length + '/80'
      : 'not-applicable';
    document.documentElement.dataset.npcReferenceArtReviewRequiredState = this.pendingNexusCityAssets
      ? NEXUS_REFERENCE_ART_REVIEW_REQUIRED_IDS.length + '/80'
      : 'not-applicable';
    document.documentElement.dataset.npcRuntimeMappedSourceState = this.pendingNexusCityAssets
      ? NEXUS_RUNTIME_MAPPED_SOURCE_IDS.length + '/80'
      : 'not-applicable';
    document.documentElement.dataset.npcProvisionalSourceMappingState = this.pendingNexusCityAssets
      ? NEXUS_PROVISIONAL_REFERENCE_SOURCE_IDS.length + '/80'
      : 'not-applicable';
    if (this.pendingNexusCityAssets && !document.documentElement.dataset.nexusCityNpcQualityResidents) {
      const quality = getNexusCityNpcQualityReport();
      document.documentElement.dataset.nexusCityNpcQualityResidents = String(quality.residentCount);
      document.documentElement.dataset.nexusCityNpcQualityDistricts = String(quality.districtCount);
      document.documentElement.dataset.nexusCityNpcQualitySchedules = String(quality.residentsWithScheduleCoverage) + '/80';
      document.documentElement.dataset.nexusCityNpcQualityBirthdays = String(quality.residentsWithBirthdays) + '/80';
      document.documentElement.dataset.nexusCityNpcQualitySourceArt = String(quality.sourceArtResidents);
      document.documentElement.dataset.nexusCityNpcQualityNativeIdentityRedraws = String(quality.nativeIdentityRedraws);
      document.documentElement.dataset.nexusCityNpcQualityNativeProceduralFallbacks = String(quality.nativeProceduralFallbacks);
      document.documentElement.dataset.nexusCityNpcQualityBlockedArt = String(quality.blockedArtIdentities);
    }
    document.documentElement.dataset.nexusIndoorResidentCount=String(this.npcIndoorResidents.size);
    this.updateNpcNameLabels();
  }
  private updateNpcNameLabels(): void {
    for (const [id, label] of this.npcNameLabels) {
      const container = this.npcActorContainers.get(id);
      if (!container || !container.scene || !label.scene) continue;
      label.setPosition(0, -88);
      const npc = this.npcDecorationsById.get(id);
      const logicalX = npc ? (npc.x + 0.5) * TILE_SIZE : container.x;
      const logicalY = npc ? (npc.y + 0.5) * TILE_SIZE : container.y;
      const gridDistance = npc
        ? Math.max(Math.abs(npc.x - this.position.x), Math.abs(npc.y - this.position.y))
        : Number.POSITIVE_INFINITY;
      // Names appear when a visitor approaches, not as 80 floating labels across the map.
      label.setVisible(gridDistance <= 4);
      if (!this.tweens.isTweening(container)) container.setDepth(this.getWorldRenderDepth(logicalX, logicalY) + 2);
    }
  }

  private updateNpcIdleRoutines = (): void => {
    if (this.isShuttingDown) return;
    const residents = [...this.npcDecorationsById.values()];
    if (!residents.length) return;

    const isNexusCity = this.world.id === 'astrix-multiverse-lobby' && this.world.width >= 120 && this.world.height >= 120;
    const now = this.getSimulationDate();
    const clock = this.time.now;
    const attendanceMinute = Math.floor(now.getTime() / 60_000);
    if (isNexusCity && attendanceMinute !== this.npcAttendanceMinute) {
      this.npcAttendanceMinute = attendanceMinute;
      this.npcAttendanceByResident = new Map(getNexusNpcEventAttendance(
        this.worldClock,
        residents.flatMap((npc) => { const id = getNpcCharacterId(npc); return id ? [id] : []; }),
        getSavedAppLanguage()
      ).map((attendance) => [attendance.residentId, attendance]));
    }
    const start = this.npcWanderCursor % residents.length;
    let checked = 0;
    let moved = 0;
    let emotesShown = 0;
    // Eight residents per slice covers the city every 1.8 seconds without a frame-sized burst.
    const maxChecks = isNexusCity ? Math.min(residents.length, 8) : residents.length;
    const maxMoves = isNexusCity ? 8 : 4;
    let npcNavigationGrid: ReturnType<typeof createAvatarWalkabilityGrid> | undefined;
    while (checked < maxChecks && moved < maxMoves) {
      const npc = residents[(start + checked) % residents.length];
      checked += 1;
      if (!npc) continue;
      if (isNexusCity) {
        if ((this.npcSocialPauseUntil.get(npc.id) ?? 0) > clock) continue;
        const characterId = getNpcCharacterId(npc);
        if (!characterId) continue;
        const routine = getNexusNpcRoutine(characterId, now);
        if (!routine) continue;
        const attendance = this.npcAttendanceByResident.get(characterId);
        const eventDistrict = attendance
          ? NEXUS_CITY_DISTRICTS.find((district) => district.id === attendance.district)
          : undefined;
        const eventPoints = eventDistrict?.socialPoints ?? eventDistrict?.outingPoints ?? [];
        const eventTarget = eventPoints.length
          ? eventPoints[eventDistrict!.residentIds.indexOf(characterId)]
          : undefined;
        const action = attendance ? 'sit_and_chat' : routine.action;
        const target = eventTarget ?? routine.target;
        this.npcRoutineActions.set(npc.id, this.getRoutineVisualAction(action));
        if (this.npcRoutineMoodActions.get(npc.id) !== action) {
          this.npcRoutineMoodActions.set(npc.id,action);
          this.showNpcEmotion(npc.id,getNpcCharacterRoutineEmotion(action),3_800);
        }
        const indoors=shouldHideNpcForIndoorSleep(routine,npc);
        if(indoors){
          this.npcIndoorResidents.add(npc.id);
          this.npcActorContainers.get(npc.id)?.setVisible(false);
          document.documentElement.dataset.nexusIndoorResidentCount=String(this.npcIndoorResidents.size);
          continue;
        }
        const wasIndoors=this.npcIndoorResidents.delete(npc.id);
        if(wasIndoors){
          this.npcActorContainers.get(npc.id)?.setVisible(true);
          document.documentElement.dataset.nexusIndoorResidentCount=String(this.npcIndoorResidents.size);
        }
        if (routine.emote && emotesShown < 4 &&
            clock - (this.npcRoutineLastEmoteAt.get(npc.id) ?? -10_000) >= 8_000) {
          this.showNpcLifeBubble(npc.id, routine.emote, 1_650);
          this.npcRoutineLastEmoteAt.set(npc.id, clock);
          emotesShown += 1;
        }
        const nextStep = (this.npcWanderSteps.get(npc.id) ?? 0) + 1;
        this.npcWanderSteps.set(npc.id, nextStep);
        if (!npcNavigationGrid) {
          npcNavigationGrid = createNpcNavigationGrid(this.world, this.npcIndoorResidents);
          for (const point of this.npcPendingDestinations.values()) {
            npcNavigationGrid.blocked[point.y * npcNavigationGrid.width + point.x] = 1;
          }
        }
        const destination = getNpcStepTowardTarget(
          this.world,
          npc,
          target,
          this.position,
          nextStep,
          this.npcPreviousPositions.get(npc.id),
          npcNavigationGrid
        );
        if (destination.x === npc.x && destination.y === npc.y) continue;
        // Reserve the destination while the tween is in progress.
        npcNavigationGrid.blocked[destination.y * npcNavigationGrid.width + destination.x] = 1;
        this.npcPendingDestinations.set(npc.id, destination);
        this.animateNpcWalk(npc, destination);
        moved += 1;
        continue;
      }

      const home = this.npcHomePositions.get(npc.id);
      if (!home) continue;
      this.npcRoutineActions.set(npc.id, 'idle');
      const nextStep = (this.npcWanderSteps.get(npc.id) ?? 0) + 1;
      this.npcWanderSteps.set(npc.id, nextStep);
      const destination = getNpcWanderDestination(
        this.world, npc, home, this.position, nextStep, this.npcPreviousPositions.get(npc.id)
      );
      if (destination.x === npc.x && destination.y === npc.y) continue;
      this.animateNpcWalk(npc, destination);
      moved += 1;
    }
    this.npcWanderCursor = (start + Math.max(1, checked)) % residents.length;
    if (isNexusCity && clock - this.npcLastSocialTickAt >= 1_800) {
      this.npcLastSocialTickAt = clock;
      this.tryAmbientNpcConversation(residents, now, clock);
      this.tryNpcPlayerGreeting(residents, clock);
    }
    // The tween completion refreshes the prompt once per slice.
    if (moved > 0) this.refreshNpcMovementUi();
    else if (clock - this.npcLastMovementUiAt >= 1_800) {
      this.npcLastMovementUiAt = clock;
      this.emitNearbyPrompt();
    }
  };

  private isNpcDestinationReserved(point: AvatarPosition): boolean {
    for (const destination of this.npcPendingDestinations.values()) {
      if (destination.x === point.x && destination.y === point.y) return true;
    }
    return false;
  }

  private refreshNpcMovementUi(): void {
    if (this.time.now - this.npcLastMovementUiAt < 150) return;
    this.npcLastMovementUiAt = this.time.now;
    this.updateNpcNameLabels();
    this.playHud?.refreshWorldActors();
    this.emitMiniMap();
    this.emitNearbyPrompt();
  }

  private hashNpcId(value: string): number {
    let hash = 2166136261;
    for (let index = 0; index < value.length; index += 1) {
      hash ^= value.charCodeAt(index);
      hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
  }

  private getRoutineVisualAction(action: string): CharacterActionState {
    if (action === 'sleep_inside') return 'sleep';
    if (action === 'eat_and_chat' || action === 'sit_and_chat' ||
        action === 'seek_warmth') return 'sit';
    if (action === 'stargaze' || action === 'use_telescope') return 'stargaze';
    if (action === 'read_or_write') return 'read';
    if (action === 'water_plants' || action === 'tend_garden') return 'garden';
    if (action === 'prepare_or_serve') return 'cook';
    if (action === 'fish_or_deliver') return 'fish';
    if (action === 'craft_or_repair') return 'work_craft';
    if (action === 'gather_and_explore') return 'walk';
    if (action === 'celebrate') return 'celebrate';
    if (action === 'help_neighbors') return 'wave';
    return 'idle';
  }

  private getNpcPose(npcId: string, frame = 0): FineVoxelCharacterPose {
    const now = this.time.now;
    const override = this.npcActionOverrides.get(npcId);
    let action = this.npcRoutineActions.get(npcId) ?? 'idle';
    if (override && override.expiresAt > now) action = override.action;
    else if (override) this.npcActionOverrides.delete(npcId);
    const coldAfternoon = this.currentAtmosphere?.dayPart === 'afternoon' &&
      this.currentAtmosphere.weather === 'cloudy' && this.currentAtmosphere.season === 'winter';
    return {
      action,
      emotion: this.npcEmotionStates.get(npcId) ?? 'neutral',
      frame,
      blink: (this.npcBlinkUntil.get(npcId) ?? 0) > now,
      winter: coldAfternoon
    };
  }

  private getNativeCharacterHorizontalOutputScale():number {
    return this.pendingNexusCityAssets ? 1.5 : 1;
  }

  private getNativeCharacterPixelScale():number {
    return this.pendingNexusCityAssets
      ? NEXUS_CITY_NATIVE_CHARACTER_PIXEL_SCALE
      : WORLD_CHARACTER_PIXEL_SCALE;
  }

  private getNpcNameLabelOffsetY():number {
    return this.pendingNexusCityAssets ? NEXUS_CITY_NPC_NAME_LABEL_OFFSET_Y : -88;
  }

  private getNpcLifeBubbleOffsetY():number {
    return this.pendingNexusCityAssets ? NEXUS_CITY_NPC_LIFE_BUBBLE_OFFSET_Y : -112;
  }

  private getNpcActorDisplayScale():number {
    return this.pendingNexusCityAssets
      ? NEXUS_CITY_NPC_CHARACTER_ART_DISPLAY_SCALE
      : getNpcCharacterArtRenderScale();
  }

  private getNpcActorEmotionDisplayScale():number {
    return this.pendingNexusCityAssets
      ? NPC_CHARACTER_ART_EMOTION_DISPLAY_SCALE * (NEXUS_CITY_NPC_CHARACTER_ART_DISPLAY_SCALE / NPC_CHARACTER_ART_DISPLAY_SCALE)
      : NPC_CHARACTER_ART_EMOTION_DISPLAY_SCALE;
  }

  private getNpcActorEmotionAnchorY():number {
    return getNpcCharacterArtEmotionAnchorY(this.getNpcActorDisplayScale());
  }

  private renderNpcCharacter(npcId: string, frame = 0): void {
    const npc = this.npcDecorationsById.get(npcId);
    const graphic = this.npcGraphics.get(npcId);
    if (!npc || !graphic) return;
    const facing = this.npcFacings.get(npcId) ?? 'down';
    const actorImage = this.npcActorImages.get(npcId);
    const action = this.npcActionOverrides.get(npcId)?.action ?? this.npcRoutineActions.get(npcId) ?? 'idle';
    const container = this.npcActorContainers.get(npcId);
    const walking = action === 'walk' || Boolean(container && this.tweens.isTweening(container));
    const characterId = npc.type === 'npc' ? 'npc_mira' : npc.type;
    if (actorImage) {
      actorImage.setVisible(true).setFrame(
        walking ? getNpcCharacterArtMotionFrameIndex(facing,'walk',frame)
          : getNpcCharacterArtFrameIndex(facing,toSpriteSheetNpcAction(action))
      ).setFlipX(false).setPosition(0,0);
      graphic.clear().setVisible(false);
    } else {
      graphic.setVisible(true).clear();
      drawPixelCharacter(graphic,0,0,characterId,frame,facing,this.getNpcPose(npcId,frame),this.getNativeCharacterHorizontalOutputScale());
      graphic.setScale(this.getNativeCharacterPixelScale());
    }
    this.updateNpcEmotionFace(npcId,0);
  }
  private updateNpcEmotionFace(npcId:string,bob=0):void{
    const image=this.npcEmotionImages.get(npcId);
    if(!image?.scene)return;
    const npc=this.npcDecorationsById.get(npcId);
    const characterId=npc?.type==='npc'?'npc_mira':npc?.type;
    const emotion=this.npcEmotionStates.get(npcId)??'neutral';
    const frame=characterId?getNpcCharacterAuthoredEmotionFrameIndex(characterId,emotion):undefined;
    if(frame===undefined){image.setVisible(false);return;}
    const facing=this.npcFacings.get(npcId)??'down';
    const action=this.npcActionOverrides.get(npcId)?.action??this.npcRoutineActions.get(npcId)??'idle';
    const frontalAction=['wave','emote','sit','sleep','work_craft','chat_npc'].includes(action);
    const frontFacing=facing==='down'||facing==='down-left'||facing==='down-right';
    image.setFrame(frame)
      .setOrigin(0.5,0)
      .setPosition(0,this.getNpcActorEmotionAnchorY()+bob)
      .setScale(NPC_CHARACTER_ART_EMOTION_DISPLAY_SCALE)
      .setFlipX(npcArtFacesLeft(facing))
      .setVisible(frontalAction||frontFacing);
  }
  private setNpcAction(npcId: string, action: CharacterActionState, duration = 1_200): void {
    this.npcActionOverrides.set(npcId, { action, expiresAt: this.time.now + duration });
    this.npcPoseSignatures.delete(npcId);
    this.renderNpcCharacter(npcId);
  }

  private npcVisualLastUpdatedAt = Number.NEGATIVE_INFINITY;
  private miniMapIsOpen = false;
  private cityOverview = false;
  private lastMiniMapEmitAt = Number.NEGATIVE_INFINITY;

  private updateNpcVisualAnimations(): void {
    if (this.isShuttingDown) return;
    const now = this.time.now;
    // Player movement remains fixed at 60Hz. Cosmetic NPC breathing/blinks
    // need only 30Hz and should not compete with camera, input or estate UI.
    if (now - this.npcVisualLastUpdatedAt < 1000 / 30) return;
    this.npcVisualLastUpdatedAt = now;
    const coldAfternoon = this.currentAtmosphere?.dayPart === 'afternoon' &&
      this.currentAtmosphere.weather === 'cloudy' && this.currentAtmosphere.season === 'winter';
    const view = this.cameras.main.worldView;
    const cullMargin = TILE_SIZE;
    const viewLeft = view.x - cullMargin;
    const viewTop = view.y - cullMargin;
    const viewRight = view.right + cullMargin;
    const viewBottom = view.bottom + cullMargin;
    for (const [npcId, graphic] of this.npcGraphics) {
      const container = this.npcActorContainers.get(npcId);
      if (!container || !container.scene || !graphic.scene || this.npcIndoorResidents.has(npcId)) continue;
      // Daily routines and movement continue for all residents; sleeping actors stay hidden indoors. Only skip
      // cosmetic breathing/blink/frame drawing outside the camera viewport.
      if (container.x < viewLeft || container.x > viewRight ||
          container.y < viewTop || container.y > viewBottom) continue;
      const override = this.npcActionOverrides.get(npcId);
      if (override && override.expiresAt <= now) {
        this.npcActionOverrides.delete(npcId);
        this.npcPoseSignatures.delete(npcId);
      }
      const action = this.npcActionOverrides.get(npcId)?.action ?? this.npcRoutineActions.get(npcId) ?? 'idle';
      const nextBlinkAt = this.npcNextBlinkAt.get(npcId) ?? (now + 3_800);
      if (action !== 'sleep' && now >= nextBlinkAt) {
        this.npcBlinkUntil.set(npcId, now + 120);
        this.npcNextBlinkAt.set(npcId, now + 3_000 + (this.hashNpcId(npcId) % 2_001));
      } else if (action === 'sleep') {
        this.npcBlinkUntil.delete(npcId);
        this.npcNextBlinkAt.set(npcId, now + 3_000);
      }
      const blinking = (this.npcBlinkUntil.get(npcId) ?? 0) > now;
      const isTweening = this.tweens.isTweening(container);
      const frame = getNpcVisualAnimationFrame(npcId, now, action, isTweening);
      const signature = [action, frame, this.npcFacings.get(npcId) ?? 'down', blinking ? 'blink' : 'open',
        this.npcEmotionStates.get(npcId) ?? 'neutral', coldAfternoon ? 'winter' : 'clear'].join('|');
      const actorImage = this.npcActorImages.get(npcId);
      const poseChanged = this.npcPoseSignatures.get(npcId) !== signature;
      if (poseChanged || isTweening) {
        this.renderNpcCharacter(npcId, frame);
        if (poseChanged && action === 'sleep') this.showNpcEmotion(npcId,'sleepy',2_200);
        this.npcPoseSignatures.set(npcId, signature);
      }
      const breathing = action === 'idle' || action === 'sit' || action === 'work_craft';
      const bob = breathing ? Math.round(Math.sin(now / 650 + (this.hashNpcId(npcId) % 100) / 100) * 1.5) : 0;
      if (actorImage?.visible) actorImage.setPosition(0, action === 'walk' ? 0 : bob).setScale(this.getNpcActorDisplayScale());
      this.updateNpcEmotionFace(npcId,action==='walk'?0:bob);
      if (graphic.visible) graphic.setPosition(0, bob).setScale(this.getNativeCharacterPixelScale());
    }
  }

  private updatePlayerVisualAnimation(): void {
    if (this.isShuttingDown || this.avatarImage || !this.avatarGraphics) return;
    const now = this.time.now;
    if (now >= this.playerNextBlinkAt && now >= this.playerBlinkUntil) {
      this.playerBlinkUntil = now + 120;
      this.playerNextBlinkAt = now + 3_000 + (this.hashNpcId(this.profile.displayName) % 2_001);
      this.drawAvatar();
    } else if (this.playerBlinkUntil > 0 && now >= this.playerBlinkUntil) {
      this.playerBlinkUntil = 0;
      this.drawAvatar();
    }
    const action: CharacterActionState = this.playerEmoteUntil > now
      ? this.playerEmote === 'wave' ? 'wave' : 'emote'
      : this.walkFrame > 0 ? 'walk' : 'idle';
    if (action !== this.playerLastVisualAction) this.drawAvatar();
    const breathing = action === 'idle';
    const bob = breathing ? Math.round(Math.sin(now / 650) * 1.5) : 0;
    const renderPosition = this.usesNexusIsoProjection()
      ? this.getWorldRenderPoint(this.renderX,this.renderY)
      : alignMotionPointToPixel({ x: this.renderX, y: this.renderY });
    const avatarScale = this.getNativeCharacterPixelScale();
    // Character geometry is local to the graphics object. Keep its origin at
    // the projected foot position while the idle animation adds a small bob.
    this.avatarGraphics.setPosition(renderPosition.x, renderPosition.y + bob)
      .setScale(avatarScale);
  }

  private tryNpcPlayerGreeting(
    residents: WorldDocument['decorations'],
    clock: number
  ): void {
    if (clock - this.lastPlayerMovedAt < 1_000) return;
    for (const npc of residents) {
      if(this.npcIndoorResidents.has(npc.id))continue;
      const distance = Math.hypot(npc.x - this.position.x, npc.y - this.position.y);
      if (distance > 2.5) continue;
      if ((this.npcPlayerReactionAt.get(npc.id) ?? 0) > clock) continue;
      this.npcPlayerReactionAt.set(npc.id, clock + 45_000);
      this.faceNpcAt(npc, this.position);
      this.setNpcAction(npc.id, 'wave', 1_200);
      this.showNpcEmotion(npc.id,'happy',1_800);
      this.showNpcLifeBubble(npc.id, '👋', 1_800);
      return;
    }
  }

  private showNpcDetails(npcId: string, duration = 3_600): void {
    const npc=this.npcDecorationsById.get(npcId);
    const actor=this.npcActorContainers.get(npcId);
    const characterId=npc?.type==='npc'?'npc_mira':npc?.type;
    const textureKey=characterId?getNpcCharacterArtTextureKey(characterId):undefined;
    const nativeReferenceArt=!this.npcActorImages.has(npcId);
    if(!npc||!actor||this.npcIndoorResidents.has(npcId)||this.isShuttingDown)return;
    if(!nativeReferenceArt&&(!textureKey||!this.textures.exists(textureKey)))return;

    this.npcDetailTimers.get(npcId)?.remove(false);
    this.npcDetailPanels.get(npcId)?.destroy(true);

    const background=this.add.graphics();
    background.fillStyle(0x141b2b,0.97).fillRect(-69,-22,138,44);
    background.lineStyle(2,0x9b7bff,0.82).strokeRect(-69,-22,138,44);
    const children:Phaser.GameObjects.GameObject[]=[background];
    const nativePoses:readonly Readonly<{
      action:CharacterActionState;
      emotion:NonNullable<FineVoxelCharacterPose['emotion']>;
      facing:ActorFacingDirection;
    }>[]=[
      {action:'idle',emotion:'neutral',facing:'down'},
      {action:'wave',emotion:'happy',facing:'down'},
      {action:'sit',emotion:'curious',facing:'left'},
      {action:'work_craft',emotion:'excited',facing:'right'}
    ];
    for(let index=0;index<4;index+=1){
      const x=-48+index*32;
      const tile=this.add.graphics();
      tile.fillStyle(0x242b40,0.96).fillRect(x-14,-16,28,32);
      tile.lineStyle(1,0x7c79a6,0.62).strokeRect(x-14,-16,28,32);
      if(nativeReferenceArt&&characterId){
        // Nexus City now redraws its reference-guided characters natively,
        // without a sprite-sheet texture. Build the four detail poses with
        // the same renderer used by the live NPC actor instead of silently
        // abandoning the Details interaction when no atlas texture exists.
        const pose=nativePoses[index]??nativePoses[0]!;
        const detail=this.add.graphics();
        drawPixelCharacter(detail,0,14,characterId,index,pose.facing,{
          action:pose.action,
          emotion:pose.emotion,
          frame:index
        });
        detail.setPosition(x,0);
        children.push(tile,detail);
      }else if(textureKey){
        const detail=this.add.image(x,0,textureKey,NPC_CHARACTER_ART_FRAME.detailsStart+index)
          .setOrigin(0.5,0.5).setScale(0.22);
        children.push(tile,detail);
      }else{
        tile.destroy();
      }
    }
    const panel=this.add.container(0,-145,children).setAlpha(0).setScale(0.78);
    actor.add(panel);
    this.npcDetailPanels.set(npcId,panel);
    document.documentElement.dataset.npcDetailsArtMode=nativeReferenceArt?'native-reference-redraw':'sprite-sheet';
    document.documentElement.dataset.npcDetailsState='open';
    this.tweens.add({targets:panel,alpha:1,scale:1,duration:190,ease:'Back.easeOut'});

    const timer=this.time.delayedCall(duration,()=>{
      this.npcDetailTimers.delete(npcId);
      this.tweens.add({
        targets:panel,alpha:0,scale:0.78,duration:180,ease:'Quad.easeIn',
        onComplete:()=>{
          if(panel.scene)panel.destroy(true);
          this.npcDetailPanels.delete(npcId);
          document.documentElement.dataset.npcDetailsState=this.npcDetailPanels.size?'open':'closed';
          if(this.npcDetailPanels.size===0)document.documentElement.dataset.npcDetailsArtMode='none';
        }
      });
    });
    this.npcDetailTimers.set(npcId,timer);
  }

  private showNpcEmotion(npcId: string, emotion: NpcCharacterEmotion, duration = 2_200): void {
    this.npcEmotionStates.set(npcId,emotion);
    if(this.isShuttingDown)return;
    this.npcEmotionTimers.get(npcId)?.remove(false);
    this.npcEmotionTimers.delete(npcId);
    const npc=this.npcDecorationsById.get(npcId);
    const characterId=npc?.type==='npc'?'npc_mira':npc?.type;
    const frame=characterId?getNpcCharacterAuthoredEmotionFrameIndex(characterId,emotion):undefined;
    const image=this.npcEmotionImages.get(npcId);
    if(emotion==='neutral'){
      if(image?.scene)this.tweens.killTweensOf(image);
      this.renderNpcCharacter(npcId);
      image?.setAlpha(1).setScale(NPC_CHARACTER_ART_EMOTION_DISPLAY_SCALE);
      return;
    }
    if(frame!==undefined&&image?.scene){
      this.tweens.killTweensOf(image);
      this.renderNpcCharacter(npcId);
      image.setFrame(frame).setAlpha(0.62).setScale(NPC_CHARACTER_ART_EMOTION_DISPLAY_SCALE*0.9);
      this.tweens.add({
        targets:image,alpha:1,scale:NPC_CHARACTER_ART_EMOTION_DISPLAY_SCALE,
        duration:150,ease:'Quad.easeOut'
      });
    }else{
      const icons:Record<NpcCharacterEmotion,string>={
        neutral:'',happy:'♥',excited:'✨',sad:'💧',
        surprised:'!',angry:'💢',curious:'?',sleepy:'Zz'
      };
      const icon=icons[emotion];
      if(icon)this.showNpcLifeBubble(npcId,icon,Math.min(duration,2_200));
    }
    const timer=this.time.delayedCall(duration,()=>{
      this.npcEmotionTimers.delete(npcId);
      if(this.isShuttingDown)return;
      const routineEmotion=getNpcCharacterRoutineEmotion(this.npcRoutineMoodActions.get(npcId)??'');
      this.npcEmotionStates.set(npcId,routineEmotion);
      this.renderNpcCharacter(npcId);
      const face=this.npcEmotionImages.get(npcId);
      if(face?.scene)face.setAlpha(1).setScale(NPC_CHARACTER_ART_EMOTION_DISPLAY_SCALE);
    });
    this.npcEmotionTimers.set(npcId,timer);
  }

  private showNpcLifeBubble(npcId: string, message: string, duration = 2_400): void {
    const bubble = this.npcLifeBubbleLabels.get(npcId);
    if (!bubble || this.isShuttingDown) return;
    this.npcLifeBubbleTimers.get(npcId)?.remove(false);
    this.tweens.killTweensOf(bubble);
    bubble.setText(message).setVisible(true).setAlpha(0).setScale(0);
    this.tweens.add({
      targets: bubble,
      scale: 1.1,
      alpha: 1,
      duration: 140,
      ease: 'Back.easeOut',
      onComplete: () => {
        if (bubble.scene) bubble.setScale(1);
      }
    });
    const timer = this.time.delayedCall(duration, () => {
      this.npcLifeBubbleTimers.delete(npcId);
      if (!bubble.scene) return;
      this.tweens.add({
        targets: bubble,
        scale: 0,
        alpha: 0,
        duration: 160,
        ease: 'Quad.easeIn',
        onComplete: () => bubble.setVisible(false).setText('')
      });
    });
    this.npcLifeBubbleTimers.set(npcId, timer);
  }

  private showPlayerEmoteBubble(icon: string, duration = 1_800): void {
    const bubble = this.playerEmoteLabel;
    if (!bubble || this.isShuttingDown) return;
    this.playerEmoteBubbleTimer?.remove(false);
    this.tweens.killTweensOf(bubble);
    document.documentElement.dataset.playerEmoteIcon = icon;
    bubble.setText(icon).setVisible(true).setAlpha(0).setScale(0);
    this.tweens.add({
      targets: bubble,
      scale: 1.1,
      alpha: 1,
      duration: 140,
      ease: 'Back.easeOut',
      onComplete: () => {
        if (bubble.scene) bubble.setScale(1);
      }
    });
    this.playerEmoteBubbleTimer = this.time.delayedCall(duration, () => {
      this.playerEmoteBubbleTimer = undefined;
      if (!bubble.scene || this.isShuttingDown) return;
      this.tweens.add({
        targets: bubble,
        scale: 0,
        alpha: 0,
        duration: 160,
        ease: 'Quad.easeIn',
        onComplete: () => {
          bubble.setVisible(false).setText('');
          if (document.documentElement.dataset.playerEmoteIcon === icon) delete document.documentElement.dataset.playerEmoteIcon;
        }
      });
    });
  }

  private tryAmbientNpcConversation(
    residents: WorldDocument['decorations'],
    date: Date,
    clock: number
  ): void {
    if (clock < 1_000) return;
    for (let left = 0; left < residents.length; left += 1) {
      const first = residents[left];
      if (!first||this.npcIndoorResidents.has(first.id)) continue;
      for (let right = left + 1; right < residents.length; right += 1) {
        const second = residents[right];
        if (!second||this.npcIndoorResidents.has(second.id)) continue;
        const distance = Math.abs(first.x - second.x) + Math.abs(first.y - second.y);
        if (distance > 2) continue;
        const firstId = first.type === 'npc' ? 'npc_mira' : first.type;
        const secondId = second.type === 'npc' ? 'npc_mira' : second.type;
        if (!getNexusNpcRelationship(firstId, secondId)) continue;
        if ((this.npcSocialPauseUntil.get(first.id) ?? 0) > clock ||
            (this.npcSocialPauseUntil.get(second.id) ?? 0) > clock) continue;
        const pairKey = [firstId, secondId].sort().join('|');
        if ((this.npcBarkCooldowns.get(pairKey) ?? 0) > clock) continue;

        this.npcBarkCooldowns.set(pairKey, clock + 60_000);
        this.npcSocialPauseUntil.set(first.id, clock + 4_000);
        this.npcSocialPauseUntil.set(second.id, clock + 4_000);
        this.faceNpcToward(first, second);
        this.faceNpcToward(second, first);
        this.setNpcAction(first.id, 'chat_npc', 4_000);
        this.setNpcAction(second.id, 'chat_npc', 4_000);
        this.showNpcEmotion(first.id,'happy',2_000);
        this.showNpcEmotion(second.id,'curious',2_000);
        const exchange = getNexusAmbientExchange(firstId, secondId, date, this.world.id, this.npcLanguage);
        const firstLine = stripNexusAmbientSpeaker(exchange[0]);
        const secondLine = stripNexusAmbientSpeaker(exchange[1]);
        const currentSave = readPlayerSave(window.localStorage);
        const remembered = recordNpcResidentExchange(
          currentSave.npcChat,
          firstId,
          secondId,
          firstLine,
          secondLine,
          getWorldClockTownDate(this.worldClock)
        );
        if (remembered.recorded) {
          updatePlayerSave(window.localStorage, { npcChat: remembered.save });
        }
        this.showNpcLifeBubble(first.id, firstLine, 2_000);
        this.time.delayedCall(2_000, () => {
          if (!this.isShuttingDown) this.showNpcLifeBubble(second.id, secondLine, 2_000);
        });
        if (this.npcBarkCooldowns.size > 256) {
          const oldest = this.npcBarkCooldowns.keys().next().value;
          if (oldest) this.npcBarkCooldowns.delete(oldest);
        }
        return;
      }
    }
  };

  private faceNpcAt(npc: WorldDocument['decorations'][number], target: AvatarPosition): void {
    const facing = resolveFacingDirection(target.x - npc.x, target.y - npc.y);
    this.npcFacings.set(npc.id, facing);
    this.npcPoseSignatures.delete(npc.id);
    this.renderNpcCharacter(npc.id);
  }

  private faceNpcToward(
    npc: WorldDocument['decorations'][number],
    target: WorldDocument['decorations'][number]
  ): void {
    this.faceNpcAt(npc, { x: target.x, y: target.y });
  }

  private animateNpcWalk(
    npc: WorldDocument['decorations'][number],
    destination: AvatarPosition
  ): void {
    const graphic = this.npcGraphics.get(npc.id);
    const label = this.npcNameLabels.get(npc.id);
    const container = this.npcActorContainers.get(npc.id);
    if (!graphic || !label || !container) {
      this.npcPendingDestinations.delete(npc.id);
      this.npcPreviousPositions.set(npc.id, { x: npc.x, y: npc.y });
      npc.x = destination.x;
      npc.y = destination.y;
      this.drawNpcCharacters();
      return;
    }
    const previousPosition = { x: npc.x, y: npc.y };
    this.npcActionOverrides.set(npc.id, { action: 'walk', expiresAt: this.time.now + 650 });
    this.npcPoseSignatures.delete(npc.id);
    const targetWorldX = (destination.x + 0.5) * TILE_SIZE;
    const targetWorldY = (destination.y + 0.5) * TILE_SIZE;
    const targetPoint = this.getWorldRenderPoint(targetWorldX, targetWorldY);
    const targetX = targetPoint.x;
    const targetY = targetPoint.y;
    const targetDepth = this.getWorldRenderDepth(targetWorldX, targetWorldY);
    const startWorldX = (npc.x + 0.5) * TILE_SIZE;
    const startWorldY = (npc.y + 0.5) * TILE_SIZE;
    const startDepth = this.getWorldRenderDepth(startWorldX, startWorldY);
    const walkStartedAt = this.time.now;
    const facing = resolveFacingDirection(destination.x - npc.x, destination.y - npc.y);
    this.npcFacings.set(npc.id, facing);
    const characterId = npc.type === 'npc' ? 'npc_mira' : npc.type;
    const character = getWorldCharacter(characterId);
    const actorImage = this.npcActorImages.get(npc.id);
    this.tweens.killTweensOf(container);
    let walkTimer: Phaser.Time.TimerEvent | undefined;
    if (actorImage) {
      actorImage.setFlipX(npcArtFacesLeft(facing)).setPosition(0, 0);
    } else {
      graphic.setVisible(true).clear();
      drawPixelCharacter(graphic, 0, 0, characterId, 1, facing, { action: 'walk', frame: 1 });
      let frame = 2;
      walkTimer = this.time.addEvent({
        delay: 100,
        repeat: 5,
        callback: () => {
          graphic.clear();
          drawPixelCharacter(graphic, 0, 0, characterId, frame, facing, { action: 'walk', frame: frame++ });
        }
      });
    }
    this.tweens.add({
      targets: container,
      x: targetX,
      y: targetY,
      duration: 600,
      ease: 'Linear',
      onUpdate: () => {
        const progress = Math.min(1, Math.max(0, (this.time.now - walkStartedAt) / 600));
        container.setDepth(startDepth + (targetDepth - startDepth) * progress + 2);
      },
      onComplete: () => {
        walkTimer?.remove(false);
        this.npcPendingDestinations.delete(npc.id);
        this.npcPreviousPositions.set(npc.id, previousPosition);
        npc.x = destination.x;
        npc.y = destination.y;
        this.npcActionOverrides.delete(npc.id);
        this.npcPoseSignatures.delete(npc.id);
        this.renderNpcCharacter(npc.id);
        label.setText(character.name).setPosition(0, -88);
        container.setPosition(targetX, targetY).setDepth(targetDepth + 2);
        this.refreshNpcMovementUi();
      }
    });
  }

  private onLobbyPlayers = (event: Event): void => {
    if (this.world.id !== 'astrix-multiverse-lobby') return;
    const players = (event as CustomEvent<LobbyPlayer[]>).detail;
    if (!Array.isArray(players)) return;
    const activeIds = new Set<string>();
    for (const player of players) {
      if (!player || typeof player.id !== 'string' || player.self) continue;
      activeIds.add(player.id);
      this.updateRemotePlayer(player);
    }
    for (const id of this.remotePlayers.keys()) {
      if (!activeIds.has(id)) this.removeRemotePlayer(id);
    }
  };

  private onLobbyPlayerJoined = (event: Event): void => {
    const player = (event as CustomEvent<LobbyPlayer>).detail;
    if (player) this.updateRemotePlayer(player);
  };

  private onLobbyPlayerMoved = (event: Event): void => {
    const player = (event as CustomEvent<LobbyPlayer>).detail;
    if (player) this.updateRemotePlayer(player);
  };

  private onLobbyPlayerLeft = (event: Event): void => {
    const playerId = (event as CustomEvent<string>).detail;
    if (typeof playerId === 'string') this.removeRemotePlayer(playerId);
  };

  private onLobbyPlayerEmote = (event: Event): void => {
    const detail = (event as CustomEvent<{ playerId: string; emote: LobbyEmote }>).detail;
    if (!detail || !['wave', 'heart', 'dance', 'cheer'].includes(detail.emote)) return;
    const visual = this.remotePlayers.get(detail.playerId);
    if (!visual) return;
    const icons: Record<LobbyEmote, string> = {
      wave: '👋', heart: '♥', dance: '♪', cheer: '✦'
    };
    const version = visual.emoteVersion + 1;
    visual.emoteVersion = version;
    visual.label.setText(icons[detail.emote] + ' ' + visual.label.name);
    this.time.delayedCall(1_100, () => {
      const current = this.remotePlayers.get(detail.playerId);
      if (current && current.emoteVersion === version) current.label.setText(current.label.name);
    });
  };

  private updateRemotePlayer(player: LobbyPlayer): void {
    if (this.world.id !== 'astrix-multiverse-lobby' ||
        !Number.isInteger(player.x) || !Number.isInteger(player.y) ||
        player.x < 0 || player.x >= this.world.width || player.y < 0 || player.y >= this.world.height) return;

    const logicalX = (player.x + 0.5) * TILE_SIZE;
    const logicalY = (player.y + 0.5) * TILE_SIZE;
    const projected = this.getWorldRenderPoint(logicalX, logicalY);
    const centerX = projected.x;
    const centerY = projected.y;
    let visual = this.remotePlayers.get(player.id);
    if (!visual) {
      const graphic = this.add.graphics();
      const shadow = this.add.graphics();
      drawNexusIsoGroundShadow(shadow,0,2,NEXUS_CITY_VISUAL_SCALE.actorShadowWidthPx,NEXUS_CITY_VISUAL_SCALE.actorShadowHeightPx,0x263a35,0.42);
      const label = this.add.text(0, -NEXUS_CITY_VISUAL_SCALE.actorHeightPx - NEXUS_CITY_VISUAL_SCALE.actorNameLabelGapPx, player.displayName, {
        fontFamily: 'monospace',
        fontSize: '8px',
        color: '#f7f3ff',
        backgroundColor: '#17192b',
        padding: { x: 3, y: 2 },
        align: 'center'
      }).setOrigin(0.5, 1);
      const container = this.add.container(centerX, centerY, [shadow, graphic, label]);
      visual = { container, graphic, shadow, label, characterId: 'npc_mira', targetX: centerX, targetY: centerY, targetCell:{x:player.x,y:player.y}, depth: this.getWorldRenderDepth(logicalX, logicalY) + 2.5, facing: 'down', walkFrame: 0, lastFrameAt: 0, emoteVersion: 0 };
      this.remotePlayers.set(player.id, visual);
    } else {
      // WebSocket messages arrive in order. Retarget the render transform and
      // let the scene update loop ease toward it; never restart a tween per packet.
      if(shouldSnapNexusRemoteMotion(visual.targetCell,player)){
        visual.container.setPosition(centerX,centerY);
        visual.walkFrame=0;
      }
      visual.targetCell={x:player.x,y:player.y};
      const deltaX = centerX - visual.targetX;
      const deltaY = centerY - visual.targetY;
      if (deltaX !== 0 || deltaY !== 0) {
        visual.facing = resolveFacingDirection(deltaX, deltaY);
      }
      visual.targetX = centerX;
      visual.targetY = centerY;
      visual.depth = this.getWorldRenderDepth(logicalX, logicalY) + 2.5;
    }
    let hash = 0;
    for (let index = 0; index < player.id.length; index += 1) {
      hash = (hash * 31 + player.id.charCodeAt(index)) >>> 0;
    }
    const resident = WORLD_CHARACTERS[hash % WORLD_CHARACTERS.length] ?? WORLD_CHARACTERS[0];
    visual.characterId = resident.id;
    visual.graphic.clear();
    drawPixelCharacter(visual.graphic, 0, 0, resident.id, visual.walkFrame, visual.facing);
    visual.graphic.setScale(this.getNativeCharacterPixelScale());
    visual.container.setDepth(this.getWorldRenderDepth(logicalX, logicalY) + 2.5);
    visual.label.name = player.displayName.slice(0, 16);
    if (!visual.label.text.startsWith('👋') && !visual.label.text.startsWith('♥') &&
        !visual.label.text.startsWith('♪') && !visual.label.text.startsWith('✦')) {
      visual.label.setText(visual.label.name);
    }
  }

  private updateRemotePlayerMotion(delta: number): void {
    for (const visual of this.remotePlayers.values()) {
      const current = { x: visual.container.x, y: visual.container.y };
      const target = { x: visual.targetX, y: visual.targetY };
      const moving = Math.hypot(target.x - current.x, target.y - current.y) > 0.5;
      const smoothed = dampMotionPoint(current, target, delta);
      const aligned = alignMotionPointToPixel(smoothed);
      visual.container.setPosition(aligned.x, aligned.y).setDepth(visual.depth);

      if (moving && this.time.now - visual.lastFrameAt >= 125) {
        visual.walkFrame = visual.walkFrame % 4 + 1;
        visual.lastFrameAt = this.time.now;
        visual.graphic.clear();
        const resident = WORLD_CHARACTERS.find((item) => item.id === visual.characterId) ??
          WORLD_CHARACTERS[0];
        drawPixelCharacter(visual.graphic, 0, 0, resident.id, visual.walkFrame, visual.facing);
      } else if (!moving && visual.walkFrame !== 0) {
        visual.walkFrame = 0;
        visual.graphic.clear();
        const resident = WORLD_CHARACTERS.find((item) => item.id === visual.characterId) ??
          WORLD_CHARACTERS[0];
        drawPixelCharacter(visual.graphic, 0, 0, resident.id, 0, visual.facing);
        visual.graphic.setScale(WORLD_CHARACTER_PIXEL_SCALE);
      }
    }
  }

  private removeRemotePlayer(playerId: string): void {
    const visual = this.remotePlayers.get(playerId);
    if (!visual) return;
    this.tweens.killTweensOf(visual.container);
    visual.container.destroy(true);
    this.remotePlayers.delete(playerId);
  }

  private clearRemotePlayers(): void {
    for (const playerId of [...this.remotePlayers.keys()]) this.removeRemotePlayer(playerId);
  }

  private drawAvatar(): void {
    if (this.avatarImage) {
      this.avatarGraphics.setVisible(false);
      this.positionAvatarVisual();
      return;
    }
    this.avatarGraphics.clear();
    const now = this.time.now;
    const action: CharacterActionState = this.playerEmoteUntil > now
      ? this.playerEmote === 'wave' ? 'wave' : 'emote'
      : this.walkFrame > 0 ? 'walk' : 'idle';
    const coldAfternoon = this.currentAtmosphere?.dayPart === 'afternoon' &&
      this.currentAtmosphere.weather === 'cloudy' && this.currentAtmosphere.season === 'winter';
    const pose: FineVoxelCharacterPose = {
      action,
      frame: Math.floor(now / 220) % 4,
      blink: this.playerBlinkUntil > now,
      winter: coldAfternoon
    };
    // Keep the character geometry local to its Graphics object. Scaling a
    // Graphics object that contains world-space vertices also scales the
    // world offset, pushing the avatar away as the player travels.
    if (this.activePlayerCharacter) {
      const character = this.activePlayerCharacter;
      drawFineVoxelCharacter(this.avatarGraphics, 0, 0, {
        id: character.id,
        bodyBase: character.appearance.bodyBase,
        style: character.appearance.style,
        palette: character.appearance.palette
      }, this.walkFrame, this.facing, pose);
      // The fine-voxel renderer outputs a 16×28 native sprite; 3× gives a
      // readable 48×84 foot-anchored player on both desktop and phone.
      this.avatarGraphics.setScale(this.getNativeCharacterPixelScale());
      document.documentElement.dataset.playerCharacterId = character.id;
    } else {
      drawAstrixPlayerPixelCharacter(this.avatarGraphics, 0, 0, this.walkFrame, this.facing, pose);
      this.avatarGraphics.setScale(this.getNativeCharacterPixelScale());
      document.documentElement.dataset.playerCharacterId = '';
    }
    this.playerLastVisualAction = action;
    this.avatarGraphics.setVisible(true);
    this.positionAvatarVisual();
  }

  /** Move the existing art without rebuilding its pixel geometry every render frame. */
  private positionAvatarVisual(): void {
    const renderPosition = this.usesNexusIsoProjection()
      ? this.getWorldRenderPoint(this.renderX, this.renderY)
      : alignMotionPointToPixel({ x: this.renderX, y: this.renderY });
    const renderDepth = this.getWorldRenderDepth(this.renderX, this.renderY);
    this.avatarShadowGraphics?.setPosition(renderPosition.x,renderPosition.y+2)
      .setDepth(renderDepth+1.5).setVisible(this.usesNexusIsoProjection() && !this.nexusInteriorOverlay);
    if (this.avatarImage) {
      this.avatarImage.setPosition(renderPosition.x, renderPosition.y).setDepth(renderDepth + 3).setVisible(true);
    } else if (this.avatarGraphics) {
      this.avatarGraphics.setPosition(renderPosition.x, renderPosition.y)
        .setDepth(renderDepth + 3).setVisible(true);
    }
    this.avatarNameLabel?.setText(this.activePlayerCharacter?.name ?? this.profile.displayName).setPosition(
      renderPosition.x,
      renderPosition.y - (this.world.id === 'astrix-multiverse-lobby' ? 100 : 52)
    )
      .setDepth(renderDepth + 4).setVisible(true);
    this.playerEmoteLabel?.setPosition(
      renderPosition.x,
      renderPosition.y - (this.world.id === 'astrix-multiverse-lobby' ? 124 : 72)
    )
      .setDepth(renderDepth + 5);
    this.playHud?.updatePlayerPosition(this.renderX, this.renderY);
    if(!this.cityOverview)this.cameras.main.centerOn(renderPosition.x, renderPosition.y);
  }

  private centerCamera(): void {
    if (this.cityOverview) return;
    const renderPosition = this.usesNexusIsoProjection()
      ? this.getWorldRenderPoint(this.renderX, this.renderY)
      : alignMotionPointToPixel({ x: this.renderX, y: this.renderY });
    this.cameras.main.centerOn(renderPosition.x, renderPosition.y);
  }

  private updateCameraBounds(): void {
    const camera = this.cameras.main;
    if (this.usesNexusIsoProjection()) {
      const isoBounds = getNexusIsoWorldBounds(this.world.width, this.world.height);
      camera.setBounds(isoBounds.x, isoBounds.y, isoBounds.width, isoBounds.height);
      return;
    }
    const bounds = getCenteredWorldBounds(
      this.world.width * TILE_SIZE,
      this.world.height * TILE_SIZE,
      camera.width,
      camera.height,
      camera.zoom
    );
    camera.setBounds(bounds.x, bounds.y, bounds.width, bounds.height);
  }

  private loadPlayerProfile(): PlayerProfile {
    try {
      const save = readPlayerSave(window.localStorage);
      this.activePlayerCharacter = save.playerCharacters.characters.find(
        (character) => character.id === save.activePlayerCharacterId
      ) ?? null;
      document.documentElement.dataset.playerCharacterId = this.activePlayerCharacter?.id ?? '';
      return save.profile;
    } catch {
      this.activePlayerCharacter = null;
      document.documentElement.dataset.playerCharacterId = '';
      dispatchWindowEvent('astrix:play-interaction', {
        message: 'Player save could not be read. This session will use a temporary profile.'
      });
      return createDefaultPlayerProfile();
    }
  }

  private persistPlayerPosition(): void {
    try {
      this.profile = withPlayerPosition(this.profile, this.world.id, this.position);
      updatePlayerSave(window.localStorage, { profile: this.profile });
      dispatchWindowEvent('astrix:play-profile-state', {
        displayName: this.profile.displayName,
        characterName: this.activePlayerCharacter?.name ?? null
      });
    } catch {
      dispatchWindowEvent('astrix:play-interaction', {
        message: 'Your position could not be saved in this browser. Export your world as a backup.'
      });
    }
  }

  private async loadPlayerAvatar(): Promise<void> {
    const imageId = this.profile.avatarImageId;
    dispatchWindowEvent('astrix:play-profile-state', {
        displayName: this.profile.displayName,
        characterName: this.activePlayerCharacter?.name ?? null
      });
    if (this.activePlayerCharacter) {
      // A procedural Player Character takes precedence over an imported PNG avatar.
      dispatchWindowEvent('astrix:play-avatar-state', { loaded: true, selected: true });
      return;
    }
    if (!imageId) {
      dispatchWindowEvent('astrix:play-avatar-state', { loaded: false, selected: false });
      return;
    }

    try {
      const records = await listCharacterImages();
      if (this.isShuttingDown) return;
      const record = records.find((image) => image.id === imageId);
      if (!record) {
        this.profile = withPlayerAvatar(this.profile, null);
        updatePlayerSave(window.localStorage, { profile: this.profile });
        dispatchWindowEvent('astrix:play-avatar-state', { loaded: false, selected: false });
        dispatchWindowEvent('astrix:play-interaction', {
          message: 'The selected avatar image is no longer in your Character Library. A placeholder avatar is being used.'
        });
        return;
      }

      const bitmap = await createImageBitmap(record.editedBlob ?? record.blob);
      if (this.isShuttingDown) { bitmap.close(); return; }
      const isNexusCity = this.world.id === 'astrix-multiverse-lobby';
      const canvas = document.createElement('canvas');
      canvas.width = isNexusCity ? NPC_CHARACTER_ART_RIG_SIZE : 64;
      canvas.height = isNexusCity ? NPC_CHARACTER_ART_RIG_SIZE : 64;
      const context = canvas.getContext('2d', { willReadFrequently: isNexusCity });
      if (!context) {
        bitmap.close();
        throw new Error('Could not create the avatar texture.');
      }
      if (isNexusCity) {
        // Preserve the user's original artwork and its full colour. Only the runtime
        // copy is fitted to the common 128×128 foot-pivot rig.
        const scale = Math.min(104 / bitmap.width, 108 / bitmap.height);
        const width = Math.max(1,Math.round(bitmap.width*scale));
        const height = Math.max(1,Math.round(bitmap.height*scale));
        context.imageSmoothingEnabled = true;
        context.drawImage(bitmap,Math.floor((128-width)/2),116-height,width,height);
      } else {
        const scale = Math.min(56 / bitmap.width, 56 / bitmap.height);
        const width = Math.max(1, Math.round(bitmap.width * scale));
        const height = Math.max(1, Math.round(bitmap.height * scale));
        context.clearRect(0, 0, 64, 64);
        context.drawImage(bitmap, Math.round((64 - width) / 2), Math.round((64 - height) / 2), width, height);
      }
      bitmap.close();

      const textureKey = 'astrix-player-avatar-' + Math.random().toString(36).slice(2);
      const texture = this.textures.addCanvas(textureKey, canvas);
      if (!texture) throw new Error('Could not register the avatar texture.');
      this.avatarTextureKey = textureKey;
      this.avatarImage = this.add.image(
        (this.position.x + 0.5) * TILE_SIZE,
        (this.position.y + 0.5) * TILE_SIZE,
        textureKey
      );
      if (isNexusCity) {
        this.avatarImage.setOrigin(0.5,NPC_CHARACTER_ART_FOOT_PIVOT.y/NPC_CHARACTER_ART_RIG_SIZE)
          .setScale(NEXUS_CITY_IMPORTED_PLAYER_AVATAR_DISPLAY_SCALE).setDepth(2);
      } else {
        this.avatarImage.setDisplaySize(30, 30).setDepth(2);
      }
      this.avatarGraphics.setVisible(false);
      dispatchWindowEvent('astrix:play-avatar-state', { loaded: true, selected: true });
    } catch {
      dispatchWindowEvent('astrix:play-avatar-state', { loaded: false, selected: true });
      dispatchWindowEvent('astrix:play-interaction', {
        message: 'The selected avatar could not be decoded. The placeholder avatar remains active.'
      });
    }
  }

  private emitPosition(): void {
    dispatchWindowEvent('astrix:play-position', {
      x: this.position.x,
      y: this.position.y
    });
    this.emitMiniMap(true);
    this.updateNpcNameLabels();
    this.emitNearbyPrompt();
  }

  private handleViewportResize = (): void => {
    if (this.isShuttingDown || this.world.id !== 'astrix-multiverse-lobby') return;
    if (this.cityOverview) { this.showCityOverview(); return; }
    // displaySize is measured in CSS pixels; gameSize remains the 1024×768
    // logical canvas and would incorrectly classify a phone as desktop.
    this.cameras.main.setZoom(getNexusCityCameraZoom(this.scale.displaySize.width));
    this.updateCameraBounds();
    this.centerCamera();
  };

  private removeWindowListeners = (): void => {
    this.worldClock = setWorldClockPaused(this.worldClock, true);
    this.persistWorldClock();
    this.worldClockSyncTimer?.remove(false);
    this.worldClockSyncTimer = undefined;
    if (this.world.id === 'astrix-multiverse-lobby' && isOnlineAccountConfigured()) {
      void this.syncOnlineWorldClock('pause', true);
    }
    this.isShuttingDown = true;
    this.scale.off(Phaser.Scale.Events.RESIZE, this.handleViewportResize, this);
    this.atmosphereTimer?.remove(false);
    this.atmosphereTimer = undefined;
    this.npcIdleTimer?.remove(false);
    this.npcIdleTimer = undefined;
    this.stopCoopStationNavigation();
    this.coopNavigationGraphics?.destroy();
    this.coopNavigationGraphics = undefined;
    this.npcDecorationsById.clear();
    this.npcHomePositions.clear();
    this.npcWanderSteps.clear();
    this.npcRoutineLastEmoteAt.clear();
    this.npcRoutineActions.clear();
    this.npcActionOverrides.clear();
    this.npcPoseSignatures.clear();
    this.npcNextBlinkAt.clear();
    this.npcBlinkUntil.clear();
    this.npcPlayerReactionAt.clear();
    this.npcBarkCooldowns.clear();
    this.npcSocialPauseUntil.clear();
    this.npcRoutineMoodActions.clear();
    this.npcEmotionStates.clear();
    for (const timer of this.npcEmotionTimers.values()) timer.remove(false);
    this.npcEmotionTimers.clear();
    for (const timer of this.npcLifeBubbleTimers.values()) timer.remove(false);
    this.npcLifeBubbleTimers.clear();
    this.npcFacings.clear();
    this.input.keyboard?.off('keydown', this.onKeyDown);
    this.input.keyboard?.off('keyup', this.onKeyUp);
    this.heldDirections.clear();
    this.keyboardTaps.clear();
    window.removeEventListener('astrix:play-move', this.onPlayMove);
    window.removeEventListener('astrix:play-move-start', this.onPlayMoveStart);
    window.removeEventListener('astrix:play-move-stop', this.onPlayMoveStop);
    window.removeEventListener('astrix:play-map-request', this.onPlayMapRequest);
    window.removeEventListener('astrix:play-navigate-waypoint', this.onCoopNavigateStation);
    window.removeEventListener('astrix:coop-navigate-station', this.onCoopNavigateStation);
    window.removeEventListener('astrix:city-overview-request', this.onCityOverviewRequest);
    this.cityOverview = false;
    delete document.documentElement.dataset.nexusCityOverview;
    window.removeEventListener('blur', this.clearHeldDirections);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    window.removeEventListener('astrix:estate-action', this.onEstateAction);
    window.removeEventListener('astrix:play-interact', this.onPlayInteract);
    window.removeEventListener('astrix:play-emote', this.onPlayEmote);
    window.removeEventListener('astrix:play-emotion', this.onPlayEmotion);
    window.removeEventListener('astrix:play-npc-interaction', this.onPlayNpcInteraction);
    window.removeEventListener('astrix:play-language', this.onPlayLanguage);
    window.removeEventListener('astrix:world-clock-sleep', this.onWorldClockSleep);
    window.removeEventListener('astrix:play-exit', this.onPlayExit);
    window.removeEventListener('astrix:nexus-world-travel', this.onNexusWorldTravel);
    window.removeEventListener('astrix:lobby-players', this.onLobbyPlayers);
    window.removeEventListener('astrix:lobby-player-joined', this.onLobbyPlayerJoined);
    window.removeEventListener('astrix:lobby-player-moved', this.onLobbyPlayerMoved);
    window.removeEventListener('astrix:lobby-player-left', this.onLobbyPlayerLeft);
    window.removeEventListener('astrix:lobby-player-emote', this.onLobbyPlayerEmote);
    this.closeNexusCityInterior();
    for(const sprite of this.nexusAmbientSprites)sprite.destroy();
    this.nexusAmbientSprites=[];
    this.nexusWeatherGraphic?.destroy();
    this.nexusWeatherGraphic=undefined;
    this.nexusWeatherFrameMs=0;
    this.clearRemotePlayers();
    this.playHud?.destroy();
    this.playHud = undefined;
    this.avatarNameLabel?.destroy();
    this.avatarNameLabel = undefined;
    this.worldTerrainBaseGraphic?.destroy();
    this.worldTerrainBaseGraphic=undefined;
    for (const chunk of this.worldTerrainSideChunks) chunk.graphic.destroy();
    this.worldTerrainSideChunks=[];
    this.playerEmoteLabel?.destroy();
    this.playerEmoteLabel = undefined;
    this.avatarShadowGraphics?.destroy();
    this.avatarShadowGraphics=undefined;
    for (const container of this.npcActorContainers.values()) container.destroy(true);
    this.npcActorContainers.clear();
    this.npcGraphics.clear();
    this.npcShadowGraphics.clear();
    this.npcActorImages.clear();
    this.npcEmotionImages.clear();
    this.npcNameLabels.clear();
    this.npcLifeBubbleLabels.clear();
    for (const chunk of this.worldTerrainChunks) chunk.graphic.destroy();
    this.worldTerrainChunks = [];
    for (const graphic of this.worldDecorationGraphics.values()) graphic.destroy();
    this.worldDecorationGraphics.clear();
    for (const image of this.worldDecorationImages.values()) image.destroy();
    this.worldDecorationImages.clear();
    for (const graphic of this.cityFixtureGraphics.values()) graphic.destroy();
    this.cityFixtureGraphics.clear();
    for (const canopy of this.cityTreeCanopyGraphics.values()) canopy.destroy();
    this.cityTreeCanopyGraphics.clear();
    for (const image of this.cityFixtureImages.values()) image.destroy();
    this.cityFixtureImages.clear();
    delete document.documentElement.dataset.nexusBridgeArt;
    delete document.documentElement.dataset.nexusBridgeRasterArt;
    if (this.avatarTextureKey && this.textures.exists(this.avatarTextureKey)) {
      this.textures.remove(this.avatarTextureKey);
    }
    delete document.documentElement.dataset.npcArtState;
    delete document.documentElement.dataset.nexusCityNpcQualityResidents;
    delete document.documentElement.dataset.nexusCityNpcQualityDistricts;
    delete document.documentElement.dataset.nexusCityNpcQualitySchedules;
    delete document.documentElement.dataset.nexusCityNpcQualityBirthdays;
    delete document.documentElement.dataset.nexusCityNpcQualitySourceRigs;
    delete document.documentElement.dataset.nexusCityNpcQualityNativeFallbacks;
    delete document.documentElement.dataset.nexusCityNpcQualityBlockedArt;
    delete document.documentElement.dataset.npcReferenceProfileState;
    delete document.documentElement.dataset.npcNativeIdentityRedrawState;
    delete document.documentElement.dataset.npcVerifiedReferenceSourceState;
    delete document.documentElement.dataset.npcSupplementalReferenceSourceState;
    delete document.documentElement.dataset.npcReferenceArtReviewRequiredState;
    delete document.documentElement.dataset.npcRuntimeMappedSourceState;
    delete document.documentElement.dataset.npcProvisionalSourceMappingState;
    delete document.documentElement.dataset.nearbyInteractionType;
    delete document.documentElement.dataset.nearbyInteractionId;
    dispatchWindowEvent('astrix:play-lobby-state', { active: false });
    dispatchWindowEvent('astrix:play-state', { active: false });
  };
}
