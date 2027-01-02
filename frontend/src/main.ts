import type Phaser from 'phaser';
import { isValidWorldDocument } from './core/world';
import './styles.css';
import type { EditorAsset, EditorTool } from './core/world';
import { analyzeCharacterPixels } from './core/image-companion';
import { applyAiSegmentationMask, MAX_AI_SEGMENTATION_PIXELS } from './core/ai-segmentation';
import {
  AI_BACKGROUND_MODEL_DOWNLOAD_BYTES,
  cancelAiBackgroundRemovalInWorker,
  runAiBackgroundRemovalInWorker
} from './game/ai-background-removal';
import { removeConnectedBackground } from './core/connected-fill';
import { removeBorderBackground } from './core/border-background';
import { detectCharacterImageMime, readCharacterImageDimensions, validateCharacterImage, sanitizeCharacterImageName, formatImageBytes } from './core/character-image';
import { deleteCharacterImage, listCharacterImages, saveCharacterImage, saveCharacterImageEdit, resetCharacterImageEdit } from './storage/characterAssetStore';
import { createDefaultPlayerProfile, withPlayerAvatar, withPlayerDisplayName, type PlayerProfile } from './core/player-profile';
import { parsePlayerSave, readPlayerSave, serializePlayerSave, updatePlayerSave, writePlayerSave } from './storage/player-save';
import { getWorldClockTownDate } from './core/world-clock';
import { backupPlayerSaveBeforeCloudReplace } from './storage/player-save-backup';
import { retryPlayerSaveVersionConflicts, type PlayerFriendQuestCloudAction, type PlayerSocialCloudAction } from './game/player-save-cloud';
import { chooseFriendReply, createDefaultFriendAdventureState, getFriendProfile, getFriendQuest, giveFriendGift, syncFriendshipBond, recordQuestProgress, startFriendQuest, turnInFriendQuest, type FriendReplyId, type QuestAction } from './game/friend-adventures';
import { canTellStories, completeStory, createDefaultStorybookProgress, CROSS_GAME_STORIES, getStoriesForGame, getStoryById, getStorytellerName, type CrossGameStory } from './game/storybook';
import { getLocalizedStory } from './game/storybook-localization';
import { buildNpcChatTurn, clearNpcChatConversation, createDefaultNpcChatSave, detectNpcChatLanguage, getNpcRapportLabel, canInviteNpcOnSpecialDate, inviteNpcOnSpecialDate, isNpcDating, getNpcChatMemory, NPC_CHAT_MAX_MESSAGE_LENGTH, shareNpcHangout, withNpcChatMemory } from './game/npc-chat';
import { generateNpcLocalAiReply, isNpcLocalAiReady, isNpcLocalAiSupported, loadNpcLocalAi } from './game/npc-local-ai';
import { applyAppLanguage, getSavedAppLanguage, isAppLanguage, LANGUAGE_OPTIONS, saveAppLanguage, translate, type AppLanguage } from './game/language';
import { mountPlayerCharacterStudio } from './game/player-character-studio';
import { mountAstrixMuseumUi } from './game/astrix-museum-ui';
import './game/nexus-world-travel-ui';
import './game/nexus-world-life-ui';
import './game/nexus-city-daily-board-ui';
import './game/nexus-city-town-calendar-ui';
import './game/astrix-arcade-launcher-ui';
import { getWorldCharacter } from './game/world-characters';
import { VoiceChatClient, resolveVoiceIceServers, type VoiceParticipant } from './game/voice-chat';
import { CENTRAL_LOBBY_SPAWN, DEFAULT_LOBBY_ROOM_ID, LobbyPresenceClient, normalizeLobbyRoomId, type LobbyPlayer, type LobbyCoopActivityId } from './game/lobby-presence';
import { getFriendAdventureButtonCopy, getLocalizedFriendQuest, localizeFriendAdventureMessage } from './game/friend-adventure-localization';
import { translateNexusCityCopy, translateNexusGatewaySubtitle } from './game/nexus-city-localization';
import { getNexusCityEconomyOffers } from './game/nexus-city-economy';
import { getAuthClient, getCloudWorldsClient, getFreshAccessToken, getPlayerAssetsClient, getPlayerSaveCloudClient, getPlayerSafetyClient, getConfiguredSocialProviders, isAuthConfigured, isOnlineAccountConfigured, isSocialProviderConfigured, signInWithSocialProvider } from './game/auth-client';
import type { PlayerModerationReport, PlayerModerationReviewStatus, PlayerModerationStatus, PlayerReportReason } from './game/player-safety';
import { ESTATE_MATERIALS, ESTATE_PLOTS, getEstateUiCopy } from './game/estate';
import { SOCIAL_AUTH_PROVIDER_OPTIONS, isSocialAuthProvider, type SocialAuthProvider } from './game/auth-providers';
import type { PlayerCloudAsset } from './game/player-assets';
import { CloudWorldApiError } from './game/cloud-worlds';
import {
  collectWorldObject,
  createDefaultInventory,
  getInventoryEntries,
  getInventorySlotCount,
  getInventoryItemCopy,
  getInventoryUiCopy,
  INVENTORY_SLOT_CAPACITY,
  type InventoryState
} from './game/inventory';

function readPlayerProfile(): PlayerProfile {
  try {
    return readPlayerSave(window.localStorage).profile;
  } catch {
    return createDefaultPlayerProfile();
  }
}

function writePlayerProfile(profile: PlayerProfile): void {
  updatePlayerSave(window.localStorage, { profile });
}

function dispatch<T>(name: string, detail: T): void {
  window.dispatchEvent(new CustomEvent<T>(name, { detail }));
}

function setPressed(
  buttons: NodeListOf<HTMLButtonElement>,
  activeButton: HTMLButtonElement,
  activeClass: 'tool-button-active' | 'asset-card-active' | 'asset-tab-active'
): void {
  for (const button of buttons) {
    const active = button === activeButton;
    button.classList.toggle(activeClass, active);
    button.setAttribute('aria-pressed', String(active));
  }
}

const appLanguageSelect = document.querySelector<HTMLSelectElement>('#app-language-select');
let appLanguage: AppLanguage = getSavedAppLanguage();
if (appLanguageSelect) {
  appLanguageSelect.replaceChildren(...LANGUAGE_OPTIONS.map((language) => {
    const option = document.createElement('option');
    option.value = language.value;
    option.textContent = language.flag + ' ' + language.label;
    return option;
  }));
  appLanguageSelect.value = appLanguage;
}
applyAppLanguage(appLanguage);
mountPlayerCharacterStudio(document.querySelector<HTMLElement>('#player-character-studio'), () => appLanguage);
mountAstrixMuseumUi(document);
const languageObserver = new MutationObserver((records) => {
  if (appLanguage === 'en') return;
  for (const record of records) {
    for (const added of record.addedNodes) {
      if (added instanceof Element) applyAppLanguage(appLanguage, added);
      else if (added instanceof Text && added.parentElement) applyAppLanguage(appLanguage, added.parentElement);
    }
  }
});
if (document.body) languageObserver.observe(document.body, { childList: true, subtree: true });

const gameContainer = document.querySelector<HTMLDivElement>('#game-canvas');
if (!gameContainer) throw new Error('Missing #game-canvas mount element.');

// A branch Preview can open directly into the playable Nexus City instead of
// landing visitors in the world editor with no clue how to start exploring.
const cityPreviewRequested = new URLSearchParams(window.location.search).get('preview') === 'city';
let cityPreviewStarted = false;

document.documentElement.dataset.editorReady = 'false';
const startupControls = document.querySelectorAll<HTMLButtonElement>(
  '#create-world, #create-world-sidebar, #rename-world, #duplicate-world, #delete-world, ' +
  '#save-button, #export-button, #workspace-export-button, #import-button, #play-mode-button, #multiverse-lobby-button, #player-name-button, #play-interact-button, [data-play-move], [data-tool], [data-asset-kind], [data-category], [data-zoom], [data-object-action]'
);
for (const control of startupControls) control.disabled = true;
const worldSelect = document.querySelector<HTMLSelectElement>('#world-select');
if (worldSelect) worldSelect.disabled = true;

let game: Phaser.Game | undefined;

/** Re-read the actual parent bounds after Preview mode changes the page layout. */
function refreshGameCanvasAfterLayout(): void {
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      game?.scale.refresh();
    });
  });
}

async function bootGame(): Promise<void> {
  try {
    const [{ default: PhaserRuntime }, { WorldScene }, { PlayScene }] = await Promise.all([
      import('phaser'),
      import('./game/WorldScene'),
      import('./game/PlayScene')
    ]);

    game = new PhaserRuntime.Game({
      title: 'ASTRIX Pocket Worlds',
      version: '0.1.0',
      type: PhaserRuntime.AUTO,
      parent: gameContainer,
      width: 1024,
      height: 768,
      backgroundColor: '#10111b',
      pixelArt: true,
      antialias: false,
      roundPixels: true,
      disableContextMenu: true,
      fps: { limit: 60 },
      scale: {
        mode: PhaserRuntime.Scale.RESIZE,
        width: 1024,
        height: 768,
        parent: gameContainer,
        autoCenter: PhaserRuntime.Scale.CENTER_BOTH
      },
      scene: [WorldScene, PlayScene]
    });
    game.canvas.style.imageRendering = 'pixelated';
  } catch (error) {
    console.error('ASTRIX Pocket Worlds failed to start.', error);
    setStatus('The game engine could not start. Refresh this page to try again.');
  }
}

void bootGame();

const playNexusRealmOpen = document.querySelector<HTMLButtonElement>('#play-nexus-realm-open');
const playModeButton = document.querySelector<HTMLButtonElement>('#play-mode-button');
const multiverseLobbyButton = document.querySelector<HTMLButtonElement>('#multiverse-lobby-button');
const playHud = document.querySelector<HTMLElement>('#play-hud');
const playStatus = document.querySelector<HTMLElement>('#play-status');
const playWorldAtmosphere = document.querySelector<HTMLElement>('#play-world-atmosphere');
const playWorldClockTools = document.querySelector<HTMLElement>('#play-world-clock-tools');
const playWorldClockLabel = document.querySelector<HTMLElement>('#play-world-clock-label');
const playWorldClockSleep = document.querySelector<HTMLButtonElement>('#play-world-clock-sleep');
let latestWorldClockMs: number | null = null;
function currentTownDate(): string {
  try {
    const savedClock = readPlayerSave(window.localStorage).worldClock;
    if (latestWorldClockMs === null) return getWorldClockTownDate(savedClock);
    return getWorldClockTownDate({ ...savedClock, worldTimeMs: latestWorldClockMs });
  } catch {
    return '2000-01-01';
  }
}
let latestWorldClockEconomySource: 'live' | 'simulation' = 'simulation';
let currentCityEconomy: {buildingId:string;interactionId:string;title:string;interactionTitle:string}|null=null;
function cityEconomyHourBucket(date: Date): string {
  return new Date(date.getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 13);
}
const WORLD_CLOCK_UI_COPY: Record<AppLanguage, { townTime: string; sleep: string }> = {
  en: { townTime: 'Town time', sleep: 'Sleep until morning' },
  vi: { townTime: 'Giờ trong thị trấn', sleep: 'Ngủ đến sáng' },
  ja: { townTime: '町の時刻', sleep: '朝まで眠る' },
  'zh-CN': { townTime: '城镇时间', sleep: '睡到早晨' },
  hi: { townTime: 'शहर का समय', sleep: 'सुबह तक सोएँ' },
  ko: { townTime: '마을 시간', sleep: '아침까지 자기' }
};
function renderWorldClockUi(): void {
  const copy = WORLD_CLOCK_UI_COPY[appLanguage];
  if (playWorldClockSleep) playWorldClockSleep.textContent = copy.sleep;
  if (playWorldClockLabel && latestWorldClockMs !== null) {
    const town = new Date(latestWorldClockMs + 7 * 60 * 60 * 1000);
    const date = town.toISOString().slice(0, 10);
    const time = String(town.getUTCHours()).padStart(2, '0') + ':' +
      String(town.getUTCMinutes()).padStart(2, '0');
    playWorldClockLabel.textContent = copy.townTime + ' · ' + date + ' · ' + time;
  }
}
window.addEventListener('astrix:world-clock', (event) => {
  const detail = (event as CustomEvent<{
    worldTimeMs: number;
    economyTimeSource?: 'live' | 'simulation';
  }>).detail;
  if (!detail || !Number.isSafeInteger(detail.worldTimeMs)) return;

  const previousSource = latestWorldClockEconomySource;
  const previousDate = previousSource === 'live'
    ? new Date()
    : latestWorldClockMs === null ? null : new Date(latestWorldClockMs);
  const nextSource = detail.economyTimeSource === 'live' ? 'live' : 'simulation';
  const nextDate = nextSource === 'live' ? new Date() : new Date(detail.worldTimeMs);
  const economyHourChanged = previousSource !== nextSource ||
    previousDate === null ||
    cityEconomyHourBucket(previousDate) !== cityEconomyHourBucket(nextDate);

  latestWorldClockMs = detail.worldTimeMs;
  latestWorldClockEconomySource = nextSource;
  renderWorldClockUi();

  // A clock tick happens every real second. Rebuilding the panel on every tick
  // erases the last service result before the player can read it. Refresh only
  // when the effective UTC+7 service hour changes (or the clock source changes).
  if (currentCityEconomy && playCityEconomyPanel &&
      !playCityEconomyPanel.hidden && economyHourChanged) {
    renderCityEconomyPanel(playCityEconomyStatus?.textContent ?? undefined);
  }
});
playWorldClockSleep?.addEventListener('click', () => {
  dispatch('astrix:world-clock-sleep', true);
});
const playInventoryToggle = document.querySelector<HTMLButtonElement>('#play-inventory-toggle');
const playInventoryPanel = document.querySelector<HTMLElement>('#play-inventory-panel');
const playInventoryTitle = document.querySelector<HTMLElement>('#play-inventory-title');
const playInventorySubtitle = document.querySelector<HTMLElement>('#play-inventory-subtitle');
const playInventoryCount = document.querySelector<HTMLElement>('#play-inventory-count');
const playInventoryItems = document.querySelector<HTMLElement>('#play-inventory-items');
const playInventoryEmpty = document.querySelector<HTMLElement>('#play-inventory-empty');
const playInventoryClose = document.querySelector<HTMLButtonElement>('#play-inventory-close');
const playMinimapToggle = document.querySelector<HTMLButtonElement>('#play-minimap-toggle');
const playMinimapPanel = document.querySelector<HTMLElement>('#play-minimap-panel');
const playCityOverview = document.querySelector<HTMLButtonElement>('#play-city-overview');
const playMinimapCanvas = document.querySelector<HTMLCanvasElement>('#play-minimap-canvas');
const playMinimapContext = playMinimapCanvas?.getContext('2d') ?? null;
const playNearbyPrompt = document.querySelector<HTMLButtonElement>('#play-nearby-prompt');
const playNpcActions = document.querySelector<HTMLElement>('#play-npc-actions');
const playEmotionToggle = document.querySelector<HTMLButtonElement>('#play-emotion-toggle');
const playEmotionOptions = document.querySelector<HTMLElement>('#play-emotion-options');
const playNearbyKey = document.querySelector<HTMLElement>('#play-nearby-key');
const playNearbyAction = document.querySelector<HTMLElement>('#play-nearby-action');
const playNearbyName = document.querySelector<HTMLElement>('#play-nearby-name');
const playEstatePanel = document.querySelector<HTMLElement>('#play-estate-panel');
const playCityEconomyPanel = document.querySelector<HTMLElement>('#play-city-economy-panel');
if (playEstatePanel && playEstatePanel.parentElement !== document.body) document.body.appendChild(playEstatePanel);
if (playCityEconomyPanel && playCityEconomyPanel.parentElement !== document.body) document.body.appendChild(playCityEconomyPanel);
const playCityEconomyTitle = document.querySelector<HTMLElement>('#play-city-economy-title');
const playCityEconomySubtitle = document.querySelector<HTMLElement>('#play-city-economy-subtitle');
const playCityEconomyCoins = document.querySelector<HTMLElement>('#play-city-economy-coins');
const playCityEconomyStatus = document.querySelector<HTMLElement>('#play-city-economy-status');
const playCityEconomyOptions = document.querySelector<HTMLElement>('#play-city-economy-options');
const playCityEconomyClose = document.querySelector<HTMLButtonElement>('#play-city-economy-close');
const playEstateTitle = document.querySelector<HTMLElement>('#play-estate-title');
const playEstateCoinsLabel = document.querySelector<HTMLElement>('#play-estate-coins-label');
const playEstateMaterialHeading = document.querySelector<HTMLElement>('#play-estate-material-heading');
const playEstateMaterialLabel = document.querySelector<HTMLElement>('#play-estate-material-label');
const playEstatePackLabel = document.querySelector<HTMLElement>('#play-estate-pack-label');
const playEstateBuildHeading = document.querySelector<HTMLElement>('#play-estate-build-heading');
const playEstateStyleLabel = document.querySelector<HTMLElement>('#play-estate-style-label');
const playEstateRequirements = document.querySelector<HTMLElement>('#play-estate-requirements');
const playEstatePlotCaption = document.querySelector<HTMLElement>('#play-estate-plot-caption');
const playEstateCoins = document.querySelector<HTMLElement>('#play-estate-coins');
const playEstateStatus = document.querySelector<HTMLElement>('#play-estate-status');
const playEstateBuyPlot = document.querySelector<HTMLButtonElement>('#play-estate-buy-plot-button');
const playEstateMaterial = document.querySelector<HTMLSelectElement>('#play-estate-material-select');
const playEstatePacks = document.querySelector<HTMLSelectElement>('#play-estate-pack-select');
const playEstateBuyMaterials = document.querySelector<HTMLButtonElement>('#play-estate-buy-materials-button');
const playEstateStyle = document.querySelector<HTMLSelectElement>('#play-estate-style-select');
const playEstateBuild = document.querySelector<HTMLButtonElement>('#play-estate-build-button');
const playEstateClose = document.querySelector<HTMLButtonElement>('#play-estate-close');
const playOwnerWidget = document.querySelector<HTMLElement>('#play-owner-admin-widget');
const playOwnerToggle = document.querySelector<HTMLButtonElement>('#play-owner-admin-toggle');
const playOwnerPanel = document.querySelector<HTMLElement>('#play-owner-admin-panel');
const playOwnerCapabilities = document.querySelector<HTMLElement>('#play-owner-admin-capabilities');
const playOwnerReportFilter = document.querySelector<HTMLSelectElement>('#play-owner-report-filter');
const playOwnerLoadReports = document.querySelector<HTMLButtonElement>('#play-owner-load-reports');
const playOwnerReportStatus = document.querySelector<HTMLElement>('#play-owner-report-status');
const playOwnerReportList = document.querySelector<HTMLElement>('#play-owner-report-list');
let currentEstatePlotId: string | null = null;
let latestMiniMap: {
  width: number;
  height: number;
  tiles: string[][];
  decorations: Array<{ type: string; x: number; y: number }>;
  player: { x: number; y: number };
} | null = null;

function renderOwnerReportList(reports: PlayerModerationReport[]): void {
  if (!playOwnerReportList) return;
  playOwnerReportList.replaceChildren();
  if (reports.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'play-owner-report-empty';
    empty.textContent = 'No reports in this queue.';
    playOwnerReportList.append(empty);
    return;
  }
  for (const report of reports) {
    const card = document.createElement('article');
    card.className = 'play-owner-report-card';
    const heading = document.createElement('strong');
    heading.textContent = report.reason.replaceAll('_', ' ') + ' · ' + report.status;
    const meta = document.createElement('small');
    meta.textContent = 'Reported account ' + report.reportedAccountId +
      ' · Reporter ' + report.reporterAccountId + ' · ' + report.createdAt;
    const details = document.createElement('p');
    details.textContent = report.details || 'No additional details.';
    card.append(heading, meta, details);

    if (report.status === 'pending' || report.status === 'reviewing') {
      const note = document.createElement('textarea');
      note.maxLength = 500;
      note.rows = 2;
      note.placeholder = 'Optional private review note…';
      note.setAttribute('aria-label', 'Review note');
      const actions = document.createElement('div');
      actions.className = 'play-owner-report-actions';
      const addAction = (label: string, status: PlayerModerationReviewStatus) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = label;
        button.addEventListener('click', () => {
          void reviewOwnerReport(report.id, status, note.value);
        });
        actions.append(button);
      };
      if (report.status === 'pending') addAction('Start review', 'reviewing');
      addAction('Resolve', 'resolved');
      addAction('Dismiss', 'dismissed');
      card.append(note, actions);
    }
    playOwnerReportList.append(card);
  }
}

async function loadOwnerReportQueue(): Promise<void> {
  if (!playOwnerReportFilter || !playOwnerReportStatus || !playOwnerLoadReports) return;
  const status = playOwnerReportFilter.value as PlayerModerationStatus;
  playOwnerLoadReports.disabled = true;
  playOwnerReportStatus.textContent = 'Loading report queue…';
  try {
    const reports = await getPlayerSafetyClient().listModerationReports(status, 50, 0);
    renderOwnerReportList(reports);
    playOwnerReportStatus.textContent = reports.length + ' report(s) loaded · ' + status;
  } catch (error) {
    playOwnerReportList?.replaceChildren();
    playOwnerReportStatus.textContent = error instanceof Error ? error.message : 'Could not load reports.';
  } finally {
    playOwnerLoadReports.disabled = false;
  }
}

async function reviewOwnerReport(
  reportId: string,
  status: PlayerModerationReviewStatus,
  note: string
): Promise<void> {
  if (!playOwnerReportStatus) return;
  playOwnerReportStatus.textContent = 'Saving moderation decision…';
  try {
    await getPlayerSafetyClient().reviewModerationReport(reportId, status, note);
    playOwnerReportStatus.textContent = 'Report updated: ' + status + '.';
    await loadOwnerReportQueue();
  } catch (error) {
    playOwnerReportStatus.textContent = error instanceof Error ? error.message : 'Could not update this report.';
  }
}

function renderMiniMap(): void {
  if (!playMinimapContext || !playMinimapCanvas || !latestMiniMap) return;
  const context = playMinimapContext;
  const map = latestMiniMap;
  const tileWidth = playMinimapCanvas.width / map.width;
  const tileHeight = playMinimapCanvas.height / map.height;
  context.clearRect(0, 0, playMinimapCanvas.width, playMinimapCanvas.height);
  const colors: Record<string, string> = {
    grass: '#77a85d', water: '#4e9eaa', stone: '#929b91', sand: '#d9bd78'
  };
  for (let y = 0; y < map.height; y += 1) {
    for (let x = 0; x < map.width; x += 1) {
      context.fillStyle = colors[map.tiles[y]?.[x] ?? 'grass'] ?? colors.grass;
      context.fillRect(x * tileWidth, y * tileHeight, Math.ceil(tileWidth), Math.ceil(tileHeight));
    }
  }
  for (const item of map.decorations) {
    const x = (item.x + 0.5) * tileWidth;
    const y = (item.y + 0.5) * tileHeight;
    if (item.type === 'house') context.fillStyle = '#8f5148';
    else if (item.type === 'land-plot') context.fillStyle = '#f0d17b';
    else if (item.type === 'portal') context.fillStyle = '#9b7bff';
    else if (item.type === 'tree') context.fillStyle = '#315b3e';
    else if (item.type.startsWith('npc')) context.fillStyle = '#fff0cf';
    else continue;
    context.fillRect(x - 1.5, y - 1.5, Math.max(2, tileWidth * 0.5), Math.max(2, tileHeight * 0.5));
  }
  context.fillStyle = '#55c8e8';
  context.beginPath();
  context.arc((map.player.x + 0.5) * tileWidth, (map.player.y + 0.5) * tileHeight, Math.max(2.4, tileWidth * 0.62), 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = '#f3f1ff';
  context.lineWidth = 1;
  context.stroke();
}

function renderEstatePanel(message?: string): void {
  if (!playEstatePanel || !currentEstatePlotId) return;
  // A successful local/online purchase must keep the same panel open so the
  // player can continue buying materials and building without reopening land.
  playEstatePanel.hidden = false;
  const copy = getEstateUiCopy(appLanguage);
  const save = readPlayerSave(window.localStorage);
  const plot = ESTATE_PLOTS.find((item) => item.id === currentEstatePlotId);
  if (!plot) return;
  const owned = save.estate.ownedPlots.includes(plot.id);
  const building = save.estate.buildings.find((item) => item.plotId === plot.id);
  if (playEstateTitle) playEstateTitle.textContent = copy.title;
  if (playEstatePlotCaption) {
    playEstatePlotCaption.textContent = copy.plot + ' · ' + plot.size + ' · ' +
      (building ? copy.built : owned ? copy.owned : copy.available);
  }
  if (playEstateCoinsLabel) playEstateCoinsLabel.textContent = copy.coins;
  if (playEstateCoins) playEstateCoins.textContent = save.estate.coins.toLocaleString();
  if (playEstateMaterialHeading) playEstateMaterialHeading.textContent = copy.materials;
  if (playEstateMaterialLabel) playEstateMaterialLabel.textContent = copy.materialLabel;
  if (playEstatePackLabel) playEstatePackLabel.textContent = copy.pack;
  if (playEstateBuyMaterials) playEstateBuyMaterials.textContent = copy.buyMaterials;
  if (playEstateBuildHeading) playEstateBuildHeading.textContent = copy.buildSection;
  if (playEstateStyleLabel) playEstateStyleLabel.textContent = copy.houseStyle;
  if (playEstateRequirements) playEstateRequirements.textContent = copy.requirements;
  if (playEstateClose) playEstateClose.setAttribute('aria-label', copy.close);
  if (playEstateMaterial) {
    for (const option of Array.from(playEstateMaterial.options)) {
      const material = ESTATE_MATERIALS.find((item) => item.id === option.value);
      if (material) option.textContent = copy.materialNames[material.id] + ' · ' +
        material.price + ' ' + copy.coins.toLowerCase() + ' / ' + material.pack;
    }
  }
  if (playEstateStyle) {
    for (const option of Array.from(playEstateStyle.options)) {
      const style = option.value as keyof typeof copy.houseStyles;
      const label = copy.houseStyles[style];
      if (label) option.textContent = label;
    }
  }
  if (playEstateStatus && message) playEstateStatus.textContent = message;
  else if (playEstateStatus) playEstateStatus.textContent = building
    ? copy.built + ' · ' + copy.houseStyles[building.style]
    : owned ? copy.owned + ' · ' + copy.buildHouse
      : copy.available + ' · ' + copy.buyLand;
  if (playEstateBuyPlot) {
    playEstateBuyPlot.textContent = owned ? copy.owned : copy.buyLand;
    playEstateBuyPlot.disabled = owned;
  }
  if (playEstateBuyMaterials) playEstateBuyMaterials.disabled = !owned || Boolean(building);
  if (playEstateBuild) {
    playEstateBuild.textContent = copy.buildHouse;
    playEstateBuild.disabled = !owned || Boolean(building);
  }
}

let currentAtmosphere: { dayPart: string; weather: string; season: string; icon: string; dayLabel: string; weatherLabel: string; seasonLabel: string } | null = null;
function refreshWorldAtmosphereLabel(): void {
  if (!playWorldAtmosphere || !currentAtmosphere) return;
  const atmosphere = currentAtmosphere;
  playWorldAtmosphere.textContent = atmosphere.icon + ' ' +
    translate(atmosphere.dayLabel, appLanguage) + ' · ' +
    translate(atmosphere.weatherLabel, appLanguage) + ' · ' +
    translate(atmosphere.seasonLabel, appLanguage);
}
const playAtmosphereOverlay = document.querySelector<HTMLElement>('#play-atmosphere-overlay');
const playDialogue = document.querySelector<HTMLElement>('#play-dialogue');
const playDialogueSpeaker = document.querySelector<HTMLElement>('#play-dialogue-speaker');
const playDialogueRole = document.querySelector<HTMLElement>('#play-dialogue-role');
const playDialogueLine = document.querySelector<HTMLElement>('#play-dialogue-line');
const playDialogueProgress = document.querySelector<HTMLElement>('#play-dialogue-progress');
const playPosition = document.querySelector<HTMLElement>('#play-position');
const playPlayerName = document.querySelector<HTMLElement>('#play-player-name');
const playerNameButton = document.querySelector<HTMLButtonElement>('#player-name-button');

const playFriendQuestStatus = document.querySelector<HTMLElement>('#play-friend-quest-status');
const playFriendshipState = document.querySelector<HTMLElement>('#play-friendship-state');
const playFriendQuestButton = document.querySelector<HTMLButtonElement>('#play-friend-quest-button');
const playFriendGiftSelect = document.querySelector<HTMLSelectElement>('#play-friend-gift-select');
const playFriendGiftButton = document.querySelector<HTMLButtonElement>('#play-friend-gift-button');
const playFriendQuestArea = document.querySelector<HTMLElement>('#play-friend-quest-area');
const playNpcChat = document.querySelector<HTMLElement>('#play-npc-chat');
const playNpcChatTranscript = document.querySelector<HTMLElement>('#play-npc-chat-transcript');
const playNpcChatRapport = document.querySelector<HTMLElement>('#play-npc-chat-rapport');
const playNpcDateInvite = document.querySelector<HTMLButtonElement>('[data-npc-date-invite]');
const playNpcChatForm = document.querySelector<HTMLFormElement>('#play-npc-chat-form');
const playNpcChatInput = document.querySelector<HTMLInputElement>('#play-npc-chat-input');
const playNpcChatClear = document.querySelector<HTMLButtonElement>('#play-npc-chat-clear');
const playNpcAiToggle = document.querySelector<HTMLButtonElement>('#play-npc-ai-toggle');
const playNpcAiStatus = document.querySelector<HTMLElement>('#play-npc-ai-status');
const playStoryEntry = document.querySelector<HTMLElement>('#play-story-entry');
const playStoryOpen = document.querySelector<HTMLButtonElement>('#play-story-open');
const playStoryPicker = document.querySelector<HTMLElement>('#play-story-picker');
const playStoryView = document.querySelector<HTMLElement>('#play-story-view');
const playStoryGameSelect = document.querySelector<HTMLSelectElement>('#play-story-game');
const playStoryCharacterSelect = document.querySelector<HTMLSelectElement>('#play-story-character');
const playStoryDescription = document.querySelector<HTMLElement>('#play-story-description');
const playStoryBegin = document.querySelector<HTMLButtonElement>('#play-story-begin');
const playStorySurprise = document.querySelector<HTMLButtonElement>('#play-story-surprise');
const playStoryCancel = document.querySelector<HTMLButtonElement>('#play-story-cancel');
const playStoryTitle = document.querySelector<HTMLElement>('#play-story-title');
const playStorySubtitle = document.querySelector<HTMLElement>('#play-story-subtitle');
const playStoryChapterProgress = document.querySelector<HTMLElement>('#play-story-chapter-progress');
const playStoryChapterTitle = document.querySelector<HTMLElement>('#play-story-chapter-title');
const playStoryText = document.querySelector<HTMLElement>('#play-story-text');
const playStoryChoices = document.querySelector<HTMLElement>('#play-story-choices');
const playStoryQuestion = document.querySelector<HTMLElement>('#play-story-question');
const playStoryResponse = document.querySelector<HTMLElement>('#play-story-response');
const playStoryPrevious = document.querySelector<HTMLButtonElement>('#play-story-previous');
const playStoryNext = document.querySelector<HTMLButtonElement>('#play-story-next');
const playStoryAnother = document.querySelector<HTMLButtonElement>('#play-story-another');
const playStoryClose = document.querySelector<HTMLButtonElement>('#play-story-close');
const playStorySource = document.querySelector<HTMLAnchorElement>('#play-story-source');
const playStorybookCount = document.querySelector<HTMLElement>('#play-storybook-count');
const playStoryLanguageNote = document.querySelector<HTMLElement>('#play-story-language-note');
const playVoiceSection = document.querySelector<HTMLElement>('#play-voice-chat');
const playVoiceRoomCode = document.querySelector<HTMLInputElement>('#play-voice-room-code');
const playVoiceJoin = document.querySelector<HTMLButtonElement>('#play-voice-join');
const playVoiceMute = document.querySelector<HTMLButtonElement>('#play-voice-mute');
const playVoiceLeave = document.querySelector<HTMLButtonElement>('#play-voice-leave');
const playVoiceStatus = document.querySelector<HTMLElement>('#play-voice-status');
const playVoiceParticipants = document.querySelector<HTMLElement>('#play-voice-participants');
const playVoiceRoomCount = document.querySelector<HTMLElement>('#play-voice-room-count');
const playLobbyPresence = document.querySelector<HTMLElement>('#play-lobby-presence');
const playLobbyStatus = document.querySelector<HTMLElement>('#play-lobby-status');
const playLobbyPlayers = document.querySelector<HTMLElement>('#play-lobby-players');
const playLobbyCount = document.querySelector<HTMLElement>('#play-lobby-count');
const playLobbyRoomCode = document.querySelector<HTMLInputElement>('#play-lobby-room-code');
const playLobbyCreate = document.querySelector<HTMLButtonElement>('#play-lobby-create');
const playLobbyJoin = document.querySelector<HTMLButtonElement>('#play-lobby-join');
const playLobbyCopy = document.querySelector<HTMLButtonElement>('#play-lobby-copy');
const playLobbyLeave = document.querySelector<HTMLButtonElement>('#play-lobby-leave');
const playLobbyRoomLabel = document.querySelector<HTMLElement>('#play-lobby-room-label');
const playLobbyInvitationCode = document.querySelector<HTMLInputElement>('#play-lobby-invitation-code');
const playLobbyCreatedInvite = document.querySelector<HTMLInputElement>('#play-lobby-created-invite');
const playLobbyCreateInvite = document.querySelector<HTMLButtonElement>('#play-lobby-create-invite');
const playLobbyCopyInvite = document.querySelector<HTMLButtonElement>('#play-lobby-copy-invite');
const playLobbyRevokeInvite = document.querySelector<HTMLButtonElement>('#play-lobby-revoke-invite');
const playLobbyMakePublic = document.querySelector<HTMLButtonElement>('#play-lobby-make-public');

const playSafetyManageBlocks = document.createElement('button');
playSafetyManageBlocks.type = 'button';
playSafetyManageBlocks.className = 'play-safety-manage';
playSafetyManageBlocks.textContent = translate('Manage blocked players', appLanguage);
playSafetyManageBlocks.disabled = true;
playLobbyPresence?.querySelector('.play-voice-actions')?.append(playSafetyManageBlocks);

const blockedPlayersDialog = document.createElement('dialog');
blockedPlayersDialog.className = 'play-safety-dialog';
blockedPlayersDialog.setAttribute('aria-labelledby', 'play-safety-blocked-title');
const blockedPlayersTitle = document.createElement('h3');
blockedPlayersTitle.id = 'play-safety-blocked-title';
const blockedPlayersList = document.createElement('div');
blockedPlayersList.className = 'play-safety-blocked-list';
const blockedPlayersClose = document.createElement('button');
blockedPlayersClose.type = 'button';
blockedPlayersClose.textContent = translate('Close', appLanguage);
blockedPlayersDialog.append(blockedPlayersTitle, blockedPlayersList, blockedPlayersClose);
document.body.append(blockedPlayersDialog);

const playerReportDialog = document.createElement('dialog');
playerReportDialog.className = 'play-safety-dialog';
playerReportDialog.setAttribute('aria-labelledby', 'play-safety-report-title');
const playerReportTitle = document.createElement('h3');
playerReportTitle.id = 'play-safety-report-title';
const playerReportReasonLabel = document.createElement('label');
const playerReportReasonSelect = document.createElement('select');
const playerReportDetailsLabel = document.createElement('label');
const playerReportDetails = document.createElement('textarea');
playerReportDetails.maxLength = 1000;
playerReportDetails.rows = 4;
const playerReportStatus = document.createElement('small');
playerReportStatus.setAttribute('role', 'status');
const playerReportActions = document.createElement('div');
playerReportActions.className = 'play-safety-dialog-actions';
const playerReportCancel = document.createElement('button');
playerReportCancel.type = 'button';
const playerReportSubmit = document.createElement('button');
playerReportSubmit.type = 'button';
playerReportActions.append(playerReportCancel, playerReportSubmit);
playerReportDialog.append(
  playerReportTitle,
  playerReportReasonLabel,
  playerReportDetailsLabel,
  playerReportStatus,
  playerReportActions
);
document.body.append(playerReportDialog);
let activePlayerReportTarget: { accountId: string; displayName: string } | null = null;

function readNpcChatSave() {
  try {
    return readPlayerSave(window.localStorage).npcChat;
  } catch {
    return createDefaultNpcChatSave();
  }
}

let npcChatSave = readNpcChatSave();
let npcLocalAiEnabled = false;
let npcLocalAiLoading = false;
let npcChatBusy = false;
let npcLocalAiError: string | null = null;
const NPC_CHAT_LANGUAGE_KEY = 'astrix-pocket-worlds:chat-language:v1';
let npcChatLanguagePreference: AppLanguage = appLanguage;

let voiceClient: VoiceChatClient | null = null;
let voiceConnectBusy = false;
let voiceConfigurationError: string | null = null;
let publicPlayerAccountId: string | null = null;
let blockedPlayerAccountIds = new Set<string>();
let playerSafetyReady = false;
const voiceSignalingUrl = import.meta.env.VITE_VOICE_SIGNALING_URL ?? '';

async function getVoiceIceServers(accessToken: string): Promise<RTCIceServer[]> {
  const endpoint = new URL(voiceSignalingUrl);
  endpoint.protocol = endpoint.protocol === 'wss:' ? 'https:' : 'http:';
  endpoint.pathname = '/turn-credentials';
  endpoint.search = '';
  endpoint.hash = '';
  const response = await fetch(endpoint.toString(), {
    method: 'POST',
    headers: { authorization: 'Bearer ' + accessToken, accept: 'application/json' },
    cache: 'no-store',
    signal: AbortSignal.timeout(8_000)
  });
  if (!response.ok) throw new Error('TURN credentials are unavailable.');
  const payload = await response.json() as { iceServers?: unknown };
  return resolveVoiceIceServers(payload.iceServers);
}
const lobbyPresenceUrl = import.meta.env.VITE_MULTIPLAYER_URL ?? voiceSignalingUrl;
let lobbyPresenceClient: LobbyPresenceClient | null = null;
let lobbyPresenceJoining = false;
let activeLobbyInviteCode: string | null = null;
let lastLobbyPosition: { x: number; y: number } | null = null;
let lobbyPresenceStatusMessage = 'Online lobby is not configured yet.';
let lobbyPresenceStatusState: 'idle' | 'ready' | 'error' = 'idle';
const LOBBY_ROOM_STORAGE_KEY = 'astrix-pocket-worlds:lobby-room:v1';

function readSavedLobbyRoomId(): string {
  try {
    return normalizeLobbyRoomId(window.localStorage.getItem(LOBBY_ROOM_STORAGE_KEY) ?? '') ?? DEFAULT_LOBBY_ROOM_ID;
  } catch {
    return DEFAULT_LOBBY_ROOM_ID;
  }
}

if (playLobbyRoomCode) playLobbyRoomCode.value = readSavedLobbyRoomId();

function refreshLobbyPresenceControls(): void {
  const selectedRoom = normalizeLobbyRoomId(playLobbyRoomCode?.value ?? '') ?? DEFAULT_LOBBY_ROOM_ID;
  const connected = Boolean(lobbyPresenceClient?.isConnected);
  const connecting = Boolean(lobbyPresenceClient?.isConnecting || lobbyPresenceClient?.isReconnecting);
  const hasRoomSession = connected || connecting;
  const activeRoom = lobbyPresenceClient?.roomId;
  if (playLobbyRoomLabel) {
    playLobbyRoomLabel.textContent = translate('Room: {roomId}', appLanguage, {
      roomId: activeRoom ?? selectedRoom
    });
  }
  if (playLobbyCreate) playLobbyCreate.disabled = lobbyPresenceJoining;
  if (playLobbyJoin) playLobbyJoin.disabled = lobbyPresenceJoining || (hasRoomSession && activeRoom === selectedRoom);
  if (playLobbyCopy) playLobbyCopy.disabled = !normalizeLobbyRoomId(playLobbyRoomCode?.value ?? '');
  if (playLobbyLeave) playLobbyLeave.disabled = !hasRoomSession && !lobbyPresenceJoining;
  if (playLobbyCreateInvite) playLobbyCreateInvite.disabled = !connected || lobbyPresenceJoining;
  if (playLobbyCopyInvite) playLobbyCopyInvite.disabled = !activeLobbyInviteCode;
  if (playLobbyRevokeInvite) playLobbyRevokeInvite.disabled = !connected || (!activeLobbyInviteCode && !/^[0-9a-f]{64}$/.test(playLobbyInvitationCode?.value.trim() ?? '') && !/^[0-9a-f]{64}$/.test(playLobbyCreatedInvite?.value.trim() ?? '')) || lobbyPresenceJoining;
  if (playLobbyMakePublic) playLobbyMakePublic.disabled = !connected || lobbyPresenceJoining;
}

function setLobbyPresenceStatus(message: string, state: 'idle' | 'ready' | 'error' = 'idle'): void {
  lobbyPresenceStatusMessage = message;
  lobbyPresenceStatusState = state;
  if (!playLobbyStatus) return;
  playLobbyStatus.textContent = translate(message, appLanguage);
  playLobbyStatus.dataset.state = state;
  refreshLobbyPresenceControls();
}

function refreshLobbyPresenceUi(): void {
  setLobbyPresenceStatus(lobbyPresenceStatusMessage, lobbyPresenceStatusState);
  renderLobbyPlayers(lobbyPresenceClient?.players ?? []);
  refreshLobbyPresenceControls();
}

function renderLobbyPlayers(players: LobbyPlayer[]): void {
  const visiblePlayers = players.filter((player) =>
    player.self || !player.accountId || !blockedPlayerAccountIds.has(player.accountId)
  );
  if (playLobbyPlayers) {
    playLobbyPlayers.replaceChildren();
    if (!visiblePlayers.length) {
      const empty = document.createElement('span');
      empty.className = 'play-voice-network-note';
      empty.textContent = translate('You are alone in this lobby for now.', appLanguage);
      playLobbyPlayers.append(empty);
    } else {
      for (const player of visiblePlayers) {
        const row = document.createElement('div');
        row.className = 'play-voice-participant-row';
        const pill = document.createElement('span');
        pill.className = 'play-voice-participant';
        pill.textContent = player.displayName + (player.self ? ' · ' + translate('You', appLanguage) : '');
        row.append(pill);
        if (!player.self && player.accountId) {
          const block = document.createElement('button');
          block.type = 'button';
          block.className = 'play-voice-peer-mute';
          block.textContent = translate('Block', appLanguage);
          block.addEventListener('click', () => {
            void blockPlayerAccount(player.accountId!, player.displayName).catch((error) => {
              setLobbyPresenceStatus(error instanceof Error ? error.message : translate('Could not block this player.', appLanguage), 'error');
            });
          });
          const report = document.createElement('button');
          report.type = 'button';
          report.className = 'play-voice-peer-mute';
          report.textContent = translate('Report', appLanguage);
          report.addEventListener('click', () => openPlayerReport(player.accountId!, player.displayName));
          row.append(block, report);
        }
        playLobbyPlayers.append(row);
      }
    }
  }
  // The lobby panel is also shown in offline preview mode. The local player
  // still occupies one visible slot even when there is no remote presence socket.
  const displayedPlayerCount = Math.max(1, visiblePlayers.length);
  if (playLobbyCount) playLobbyCount.textContent = displayedPlayerCount + ' / 32';
  dispatch('astrix:lobby-players', visiblePlayers);
  dispatch('astrix:coop-lobby-state', {
    connected: Boolean(lobbyPresenceClient?.isConnected),
    playerCount: lobbyPresenceClient?.players.length ?? 0
  });
}

function connectLobbyPresence(
  roomCode = playLobbyRoomCode?.value ?? DEFAULT_LOBBY_ROOM_ID,
  invitationCode = playLobbyInvitationCode?.value ?? ''
): void {
  const roomId = normalizeLobbyRoomId(roomCode);
  if (!roomId) {
    setLobbyPresenceStatus('Lobby room codes must be 3–32 letters, numbers, dashes or underscores.', 'error');
    return;
  }
  if (lobbyPresenceJoining) return;
  const existingClient = lobbyPresenceClient;
  const existingSession = Boolean(existingClient?.isConnected || existingClient?.isConnecting || existingClient?.isReconnecting);
  if (existingSession && existingClient?.roomId === roomId) return;
  if (existingClient) {
    existingClient.leave();
    lobbyPresenceClient = null;
    renderLobbyPlayers([]);
  }
  try { window.localStorage.setItem(LOBBY_ROOM_STORAGE_KEY, roomId); } catch { /* Keep the selected room for this session. */ }
  if (!lobbyPresenceUrl.trim()) {
    setLobbyPresenceStatus('Online lobby is not configured yet.', 'error');
    return;
  }

  try {
    if (!lobbyPresenceClient) {
      lobbyPresenceClient = new LobbyPresenceClient(lobbyPresenceUrl, {
        onStatus: (message) => setLobbyPresenceStatus(
          message === 'Connected to the shared Central Lobby.'
            ? 'Shared lobby connected.'
            : message,
          lobbyPresenceClient?.isConnected ? 'ready' : 'idle'
        ),
        onPlayers: renderLobbyPlayers,
        onPlayerJoined: (player) => dispatch('astrix:lobby-player-joined', player),
        onPlayerMoved: (player) => dispatch('astrix:lobby-player-moved', player),
        onPlayerLeft: (playerId) => dispatch('astrix:lobby-player-left', playerId),
        onPlayerEmote: (playerId, emote) => dispatch('astrix:lobby-player-emote', { playerId, emote }),
        onCoopSession: (session) => dispatch('astrix:coop-session-state', session),
        onError: (message) => {
          setLobbyPresenceStatus(translate(message, appLanguage), 'error');
          dispatch('astrix:coop-session-error', translate(message, appLanguage));
        }
      }, getFreshAccessToken, async () => ensurePlayerSafetyReady());
    }
  } catch (error) {
    setLobbyPresenceStatus(error instanceof Error ? error.message : 'Online lobby is unavailable.', 'error');
    return;
  }

  lobbyPresenceJoining = true;
  setLobbyPresenceStatus('Connecting to the shared lobby…', 'idle');
  const profile = readPlayerProfile();
  const startX = lastLobbyPosition?.x ?? CENTRAL_LOBBY_SPAWN.x;
  const startY = lastLobbyPosition?.y ?? CENTRAL_LOBBY_SPAWN.y;
  const client = lobbyPresenceClient;
  void client.join(profile.displayName, startX, startY, roomId, invitationCode.trim() || undefined).then(() => {
    if (lobbyPresenceClient !== client) return;
    if (playLobbyRoomCode) playLobbyRoomCode.value = roomId;
    try { window.localStorage.setItem(LOBBY_ROOM_STORAGE_KEY, roomId); } catch { /* Session room selection still works. */ }
    setLobbyPresenceStatus('Shared lobby connected.', 'ready');
    if (playLobbyInvitationCode) playLobbyInvitationCode.value = '';
    if (lastLobbyPosition) client.updatePosition(lastLobbyPosition.x, lastLobbyPosition.y);
  }).catch((error: unknown) => {
    if (lobbyPresenceClient !== client) return;
    setLobbyPresenceStatus(
      error instanceof Error ? error.message : 'Could not join the shared lobby.',
      'error'
    );
  }).finally(() => {
    lobbyPresenceJoining = false;
    refreshLobbyPresenceControls();
  });
}

let voiceStatusMessage = 'Voice is not configured yet.';
let voiceStatusState: 'idle' | 'ready' | 'error' = 'error';

const LOBBY_ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

playLobbyCreate?.addEventListener('click', () => {
  if (lobbyPresenceJoining) return;
  try {
    const random = new Uint8Array(8);
    window.crypto.getRandomValues(random);
    const roomCode = Array.from(random, (value) => LOBBY_ROOM_CODE_ALPHABET.charAt(value & 31)).join('').toLowerCase();
    if (playLobbyRoomCode) playLobbyRoomCode.value = roomCode;
    refreshLobbyPresenceControls();
    connectLobbyPresence(roomCode);
  } catch {
    setLobbyPresenceStatus('Could not generate a room code in this browser.', 'error');
  }
});

playLobbyCopy?.addEventListener('click', async () => {
  const roomCode = lobbyPresenceClient?.roomId ?? normalizeLobbyRoomId(playLobbyRoomCode?.value ?? '');
  if (!roomCode) {
    setLobbyPresenceStatus('Lobby room codes must be 3–32 letters, numbers, dashes or underscores.', 'error');
    return;
  }
  if (!navigator.clipboard?.writeText) {
    setLobbyPresenceStatus('Copying requires a secure browser context.', 'error');
    return;
  }
  try {
    await navigator.clipboard.writeText(roomCode);
    setLobbyPresenceStatus('Room code copied. Share it with friends.', 'ready');
  } catch {
    setLobbyPresenceStatus('Could not copy room code. Select the code to copy it.', 'error');
  }
});

playLobbyRoomCode?.addEventListener('change', refreshLobbyPresenceControls);
playLobbyInvitationCode?.addEventListener('input', refreshLobbyPresenceControls);
playLobbyJoin?.addEventListener('click', () => connectLobbyPresence(
  playLobbyRoomCode?.value ?? DEFAULT_LOBBY_ROOM_ID,
  playLobbyInvitationCode?.value ?? ''
));

playLobbyCreateInvite?.addEventListener('click', () => {
  const client = lobbyPresenceClient;
  if (!client?.isConnected || lobbyPresenceJoining) return;
  playLobbyCreateInvite.disabled = true;
  void client.createInvite({ ttlSeconds: 24 * 60 * 60, maxUses: 5 }).then((invite) => {
    activeLobbyInviteCode = invite.code;
    if (playLobbyCreatedInvite) playLobbyCreatedInvite.value = invite.code;
    setLobbyPresenceStatus('Private invitation created. Share this code only with people you want in the room.', 'ready');
  }).catch((error: unknown) => {
    setLobbyPresenceStatus(error instanceof Error ? error.message : 'Could not create a private invitation.', 'error');
  }).finally(refreshLobbyPresenceControls);
});

playLobbyCopyInvite?.addEventListener('click', async () => {
  const code = activeLobbyInviteCode ?? playLobbyCreatedInvite?.value.trim() ?? '';
  if (!/^[0-9a-f]{64}$/.test(code)) return;
  if (!navigator.clipboard?.writeText) {
    setLobbyPresenceStatus('Copying requires a secure browser context.', 'error');
    return;
  }
  try {
    await navigator.clipboard.writeText(code);
    setLobbyPresenceStatus('Private invitation copied. Share it privately.', 'ready');
  } catch {
    setLobbyPresenceStatus('Could not copy the private invitation. Select the code to copy it.', 'error');
  }
});

playLobbyRevokeInvite?.addEventListener('click', () => {
  const client = lobbyPresenceClient;
  const code = activeLobbyInviteCode ?? playLobbyCreatedInvite?.value.trim() ?? playLobbyInvitationCode?.value.trim() ?? '';
  if (!client?.isConnected || !code) return;
  playLobbyRevokeInvite.disabled = true;
  void client.revokeInvite(code).then(() => {
    if (activeLobbyInviteCode === code) activeLobbyInviteCode = null;
    if (playLobbyCreatedInvite?.value === code) playLobbyCreatedInvite.value = '';
    if (playLobbyInvitationCode?.value.trim() === code) playLobbyInvitationCode.value = '';
    setLobbyPresenceStatus('Private invitation revoked. Access granted by that code has been removed.', 'ready');
  }).catch((error: unknown) => {
    setLobbyPresenceStatus(error instanceof Error ? error.message : 'Could not revoke the invitation.', 'error');
  }).finally(refreshLobbyPresenceControls);
});

playLobbyMakePublic?.addEventListener('click', () => {
  const client = lobbyPresenceClient;
  if (!client?.isConnected || lobbyPresenceJoining) return;
  playLobbyMakePublic.disabled = true;
  void client.makeRoomPublic().then(() => {
    activeLobbyInviteCode = null;
    if (playLobbyCreatedInvite) playLobbyCreatedInvite.value = '';
    setLobbyPresenceStatus('Lobby is public again. All private invitations were revoked.', 'ready');
  }).catch((error: unknown) => {
    setLobbyPresenceStatus(error instanceof Error ? error.message : 'Could not make the lobby public.', 'error');
  }).finally(refreshLobbyPresenceControls);
});
window.addEventListener('astrix:coop-refresh', () => {
  dispatch('astrix:coop-lobby-state', {
    connected: Boolean(lobbyPresenceClient?.isConnected),
    playerCount: lobbyPresenceClient?.players.length ?? 0
  });
  dispatch('astrix:coop-session-state', lobbyPresenceClient?.coopSession ?? null);
});
window.addEventListener('astrix:coop-create-invite', (event) => {
  const detail = (event as CustomEvent<{ activityId?: unknown }>).detail;
  const activityId = detail?.activityId;
  const allowedActivities = new Set([
    'festival-parade', 'garden-tending', 'photo-expedition',
    'scavenger-relay', 'arcade-party', 'community-cleanup', 'open-mic', 'book-club'
  ]);
  const client = lobbyPresenceClient;
  const reject = (errorCode: 'INVALID_ACTIVITY' | 'NOT_CONNECTED' | 'ROOM_HAS_GUESTS' | 'INVITE_FAILED') => dispatch('astrix:coop-invite-result', { errorCode });
  if (typeof activityId !== 'string' || !allowedActivities.has(activityId)) {
    reject('INVALID_ACTIVITY');
    return;
  }
  if (!client?.isConnected) {
    reject('NOT_CONNECTED');
    return;
  }
  // The first invitation changes a public room to private and disconnects
  // guests who joined without an invitation. Never do that unexpectedly.
  const roomIsAlreadyPrivate = Boolean(activeLobbyInviteCode || client.joinedWithPrivateInvitation);
  if (!roomIsAlreadyPrivate && client.players.length > 1) {
    reject('ROOM_HAS_GUESTS');
    return;
  }
  void client.createInvite({ ttlSeconds: 6 * 60 * 60, maxUses: 7 }).then((invite) => {
    activeLobbyInviteCode = invite.code;
    if (playLobbyCreatedInvite) playLobbyCreatedInvite.value = invite.code;
    setLobbyPresenceStatus('Private co-op meetup invitation created.', 'ready');
    dispatch('astrix:coop-invite-result', {
      activityId,
      code: invite.code,
      roomId: invite.roomId,
      expiresAt: invite.expiresAt
    });
  }).catch(() => {
    reject('INVITE_FAILED');
  });
});

window.addEventListener('astrix:coop-start-session', (event) => {
  const client = lobbyPresenceClient;
  const activityId = (event as CustomEvent<{ activityId?: unknown }>).detail?.activityId;
  const allowed = new Set<LobbyCoopActivityId>([
    'festival-parade', 'garden-tending', 'photo-expedition',
    'scavenger-relay', 'arcade-party', 'community-cleanup', 'open-mic', 'book-club'
  ]);
  if (!client?.isConnected) {
    setLobbyPresenceStatus('Join the online Central Lobby before starting a co-op activity.', 'error');
    return;
  }
  if (typeof activityId !== 'string' || !allowed.has(activityId as LobbyCoopActivityId)) {
    setLobbyPresenceStatus('Choose a valid group activity.', 'error');
    return;
  }
  client.createCoopSession(activityId as LobbyCoopActivityId);
});
window.addEventListener('astrix:coop-join-session', () => {
  const client = lobbyPresenceClient;
  if (!client?.isConnected || !client.coopSession) {
    setLobbyPresenceStatus('The shared co-op activity is no longer available.', 'error');
    return;
  }
  client.joinCoopSession();
});
window.addEventListener('astrix:coop-ready-session', () => {
  if (!lobbyPresenceClient?.isConnected) return;
  lobbyPresenceClient.setCoopReady(true);
});
window.addEventListener('astrix:coop-objective', (event) => {
  const objectiveId = (event as CustomEvent<{ objectiveId?: unknown }>).detail?.objectiveId;
  if (typeof objectiveId !== 'string' || !lobbyPresenceClient?.isConnected) return;
  lobbyPresenceClient.contributeCoopObjective(objectiveId);
});
window.addEventListener('astrix:coop-world-object-interacted', (event) => {
  const objectId = (event as CustomEvent<{ objectId?: unknown }>).detail?.objectId;
  if (typeof objectId !== 'string' || !lobbyPresenceClient?.isConnected) return;
  lobbyPresenceClient.interactWithCoopObject(objectId);
});
window.addEventListener('astrix:coop-leave-session', () => {
  lobbyPresenceClient?.leaveCoopSession();
});
window.addEventListener('astrix:coop-cancel-session', () => {
  lobbyPresenceClient?.cancelCoopSession();
});

playLobbyLeave?.addEventListener('click', () => {
  lobbyPresenceClient?.leave();
  lobbyPresenceClient = null;
  lobbyPresenceJoining = false;
  activeLobbyInviteCode = null;
  if (playLobbyCreatedInvite) playLobbyCreatedInvite.value = '';
  if (playLobbyInvitationCode) playLobbyInvitationCode.value = '';
  renderLobbyPlayers([]);
  setLobbyPresenceStatus('Left the shared lobby.');
  refreshLobbyPresenceControls();
});

function localizeVoiceStatus(message: string): string {
  if (message === 'Requesting microphone permission…') return translate('Requesting microphone permission…', appLanguage);
  if (message === 'Left the voice room.') return translate('Left the voice room.', appLanguage);
  if (message === 'Tap the page once to allow incoming voice audio.') return translate('Tap the page once to allow incoming voice audio.', appLanguage);
  if (message === 'Voice disconnected. Rejoin to talk again.') return translate('Voice disconnected. Rejoin to talk again.', appLanguage);
  if (message === 'Voice Plaza is ready. Tap Join voice to connect to other players in this room.') return translate('Voice Plaza is ready. Tap Join voice to connect to other players in this room.', appLanguage);
  if (message === 'No other players are in this voice room yet.') return translate('No other players are in this voice room yet.', appLanguage);
  const joined = message.match(/^Connected to voice room (.+)\.$/);
  if (joined?.[1]) return translate('Connected to voice room {roomId}.', appLanguage, { roomId: joined[1] });
  return message;
}

function setVoiceStatus(message: string, state: 'idle' | 'ready' | 'error' = 'idle'): void {
  voiceStatusMessage = message;
  voiceStatusState = state;
  if (!playVoiceStatus) return;
  playVoiceStatus.textContent = localizeVoiceStatus(message);
  playVoiceStatus.dataset.state = state;
}

function renderVoiceParticipants(participants: VoiceParticipant[]): void {
  const visibleParticipants = participants.filter((participant) =>
    participant.self || !participant.accountId || !blockedPlayerAccountIds.has(participant.accountId)
  );
  if (playVoiceParticipants) {
    playVoiceParticipants.replaceChildren();
    const others = visibleParticipants.filter((participant) => !participant.self);
    if (!others.length) {
      const empty = document.createElement('span');
      empty.className = 'play-voice-network-note';
      empty.textContent = translate('No other players are in this voice room yet.', appLanguage);
      playVoiceParticipants.append(empty);
    } else {
      for (const participant of others) {
        const row = document.createElement('div');
        row.className = 'play-voice-participant-row';
        const pill = document.createElement('span');
        pill.className = 'play-voice-participant';
        pill.textContent = participant.displayName;
        row.append(pill);
        const mute = document.createElement('button');
        const muted = voiceClient?.isPeerMuted(participant.id) ?? false;
        mute.type = 'button';
        mute.className = 'play-voice-peer-mute';
        mute.dataset.voicePeerId = participant.id;
        mute.textContent = translate(muted ? 'Unmute this player' : 'Mute this player', appLanguage);
        mute.setAttribute('aria-pressed', String(muted));
        row.append(mute);
        if (participant.accountId) {
          const block = document.createElement('button');
          block.type = 'button';
          block.className = 'play-voice-peer-mute';
          block.textContent = translate('Block', appLanguage);
          block.addEventListener('click', () => {
            void blockPlayerAccount(participant.accountId!, participant.displayName).catch((error) => {
              setVoiceStatus(error instanceof Error ? error.message : translate('Could not block this player.', appLanguage), 'error');
            });
          });
          const report = document.createElement('button');
          report.type = 'button';
          report.className = 'play-voice-peer-mute';
          report.textContent = translate('Report', appLanguage);
          report.addEventListener('click', () => openPlayerReport(participant.accountId!, participant.displayName));
          row.append(block, report);
        }
        playVoiceParticipants.append(row);
      }
    }
  }
  if (playVoiceRoomCount) playVoiceRoomCount.textContent = visibleParticipants.length + ' / 8';
}

function refreshVoiceControls(): void {
  const connected = Boolean(voiceClient?.isJoined);
  const active = Boolean(voiceClient?.isActive);
  if (playVoiceJoin) {
    playVoiceJoin.textContent = translate('Join voice', appLanguage);
    playVoiceJoin.disabled = voiceConnectBusy || active;
  }
  if (playVoiceMute) {
    playVoiceMute.textContent = translate(voiceClient?.isMuted ? 'Unmute microphone' : 'Mute microphone', appLanguage);
    playVoiceMute.disabled = !active || voiceConnectBusy;
  }
  if (playVoiceLeave) {
    playVoiceLeave.textContent = translate('Leave voice', appLanguage);
    playVoiceLeave.disabled = !active && !voiceConnectBusy;
  }
  if (playVoiceRoomCode) playVoiceRoomCode.disabled = active || voiceConnectBusy;
  if (!voiceClient && playVoiceStatus && !voiceConnectBusy) {
    setVoiceStatus(voiceConfigurationError ?? translate('Voice is not configured yet.', appLanguage), 'error');
  } else if (voiceClient && !connected && !voiceConnectBusy && voiceStatusMessage === 'Voice is not configured yet.') {
    setVoiceStatus('Voice Plaza is ready. Tap Join voice to connect to other players in this room.', 'idle');
  }
  renderVoiceParticipants(voiceClient?.participants ?? []);
}

if (voiceSignalingUrl.trim()) {
  try {
    voiceClient = new VoiceChatClient(voiceSignalingUrl, {
      onStatus: (message) => {
        setVoiceStatus(message, voiceClient?.isJoined ? 'ready' : 'idle');
        refreshVoiceControls();
      },
      onParticipants: renderVoiceParticipants,
      onMutedChange: refreshVoiceControls,
      onError: (message) => setVoiceStatus(message, 'error')
    }, getFreshAccessToken, getVoiceIceServers, async () => ensurePlayerSafetyReady());
  } catch (error) {
    voiceConfigurationError = error instanceof Error ? error.message : 'Voice signaling is unavailable.';
  }
}

playVoiceJoin?.addEventListener('click', async () => {
  if (!voiceClient) {
    setVoiceStatus(voiceConfigurationError ?? translate('Voice is not configured yet.', appLanguage), 'error');
    return;
  }
  if (voiceConnectBusy || voiceClient.isJoined) return;
  voiceConnectBusy = true;
  refreshVoiceControls();
  setVoiceStatus(translate('Requesting microphone permission…', appLanguage));
  try {
    const roomCode = playVoiceRoomCode?.value ?? 'central-atrium';
    const playerName = readPlayerProfile().displayName;
    await voiceClient.join(roomCode, playerName);
    setVoiceStatus(translate('Connected to voice room {roomId}.', appLanguage, { roomId: roomCode.trim().toLowerCase() }), 'ready');
  } catch (error) {
    setVoiceStatus(error instanceof Error ? error.message : 'Could not join the voice room.', 'error');
  } finally {
    voiceConnectBusy = false;
    refreshVoiceControls();
  }
});

playVoiceMute?.addEventListener('click', () => {
  if (!voiceClient?.isJoined) return;
  voiceClient.setMuted(!voiceClient.isMuted);
  refreshVoiceControls();
});

playVoiceParticipants?.addEventListener('click', (event) => {
  const target = event.target instanceof Element
    ? event.target.closest<HTMLButtonElement>('[data-voice-peer-id]')
    : null;
  const peerId = target?.dataset.voicePeerId;
  if (!peerId || !voiceClient?.isJoined) return;
  voiceClient.setPeerMuted(peerId, !voiceClient.isPeerMuted(peerId));
  renderVoiceParticipants(voiceClient.participants);
});

playVoiceLeave?.addEventListener('click', () => {
  if (!voiceClient) return;
  voiceClient.leave();
  refreshVoiceControls();
});

window.addEventListener('astrix:play-lobby-state', (event) => {
  const active = Boolean((event as CustomEvent<{ active: boolean }>).detail?.active);
  if (playCityOverview) {
    playCityOverview.hidden = !active;
    playCityOverview.setAttribute('aria-pressed', 'false');
    playCityOverview.textContent = 'City overview';
  }
  if (playWorldClockTools) playWorldClockTools.hidden = !active;
  if (playVoiceSection) {
    playVoiceSection.hidden = !active;
    if (active && playVoiceSection instanceof HTMLDetailsElement) playVoiceSection.open = false;
  }
  if (playLobbyPresence) playLobbyPresence.hidden = !active;
  if (!active) {
    lobbyPresenceClient?.leave();
    lobbyPresenceClient = null;
    lobbyPresenceJoining = false;
    lastLobbyPosition = null;
    renderLobbyPlayers([]);
    setLobbyPresenceStatus('Online lobby is not configured yet.', 'idle');
    refreshLobbyPresenceControls();
    if (voiceClient && (voiceClient.isActive || voiceConnectBusy)) voiceClient.leave();
    voiceConnectBusy = false;
    refreshVoiceControls();
    return;
  }
  // A previous private world may have a position outside the expanded 120 × 120
  // Nexus City. Start from the central atrium; PlayScene emits the actual saved
  // lobby position after the presence socket joins.
  lastLobbyPosition = { ...CENTRAL_LOBBY_SPAWN };
  refreshVoiceControls();
  connectLobbyPresence();
  if (!voiceClient) setVoiceStatus(voiceConfigurationError ?? translate('Voice is not configured yet.', appLanguage), 'error');
});


appLanguageSelect?.addEventListener('change', () => {
  const selected = appLanguageSelect.value;
  if (!isAppLanguage(selected)) return;
  appLanguage = selected;
  npcChatLanguagePreference = selected;
  saveAppLanguage(selected);
  try { window.localStorage.setItem(NPC_CHAT_LANGUAGE_KEY, selected); } catch { /* Keep in-memory choice. */ }
  applyAppLanguage(selected);
  renderPlayerSaveCloudLabels();
  dispatch('astrix:play-language', selected);
  if (currentFriendId) {
    renderNpcChat(currentFriendId);
    renderFriendAdventure(currentFriendId);
  }
  refreshPlayerName();
  refreshWorldAtmosphereLabel();
  renderWorldClockUi();
  renderInventory();
  if (currentEstatePlotId) renderEstatePanel();
  if (currentCityEconomy) renderCityEconomyPanel();
  setVoiceStatus(voiceStatusMessage, voiceStatusState);
  refreshStorybookUi();
  refreshLobbyPresenceUi();
  refreshVoiceControls();
});

function persistNpcChatSave(next: typeof npcChatSave): boolean {
  try {
    let nextChat = next;
    let nextFriendship = friendAdventureState;
    if (currentFriendId && getFriendProfile(currentFriendId)) {
      const previousChatBond = getNpcChatMemory(npcChatSave, currentFriendId).rapport;
      const nextMemory = getNpcChatMemory(next, currentFriendId);
      const confirmedBond = Math.min(20, friendAdventureState.friendship[currentFriendId] ?? 0);
      const previousBond = isOnlineAccountConfigured()
        ? confirmedBond
        : Math.max(previousChatBond, confirmedBond);
      // Free-form chat and local AI remain private to this browser. Online
      // rapport is projected from Friend Adventure's last server-confirmed bond.
      const unifiedBond = isOnlineAccountConfigured()
        ? confirmedBond
        : Math.min(20, previousBond + Math.max(0, nextMemory.rapport - previousChatBond));
      nextChat = withNpcChatMemory(next, currentFriendId, { ...nextMemory, rapport: unifiedBond });
      if (!isOnlineAccountConfigured()) {
        nextFriendship = syncFriendshipBond(friendAdventureState, currentFriendId, unifiedBond).state;
      }
    }
    updatePlayerSave(window.localStorage, {
      npcChat: nextChat,
      friendAdventure: nextFriendship
    });
    npcChatSave = nextChat;
    friendAdventureState = nextFriendship;
    return true;
  } catch {
    npcChatSave = next;
    if (playStatus) playStatus.textContent = 'Chat history is available for this session, but could not be saved on this device.';
    return false;
  }
}

const NPC_AI_COPY: Record<AppLanguage, {
  loading: string; unsupported: string; pause: string; resume: string; load: string;
  fallback: string; preparing: string; running: string; paused: string; unavailable: string;
  thinking: string; failed: string; loadFailed: string; ready: string;
}> = {
  en: {
    loading: 'Loading model…', unsupported: 'WebGPU unavailable', pause: 'On-device AI on · Pause',
    resume: 'Resume local AI', load: 'Load on-device AI',
    fallback: 'Offline chat always works. Local AI needs WebGPU and downloads model files on first use; messages stay in this browser.',
    preparing: 'Preparing the on-device model…', running: 'AI is running on this device. Chat is not sent to an AI server.',
    paused: 'The model is loaded and paused; you can resume it at any time.',
    unavailable: 'This browser/device does not expose WebGPU. Offline chat remains available.',
    thinking: 'Thinking with the on-device model…', failed: 'Local AI failed; switched to offline chat. ',
    loadFailed: 'Could not load on-device AI: ', ready: 'On-device AI is ready. Messages will be processed locally.'
  },
  vi: {
    loading: 'Đang tải mô hình…', unsupported: 'Thiết bị chưa hỗ trợ WebGPU',
    pause: 'AI cục bộ đang bật · Tạm dừng', resume: 'Dùng lại AI cục bộ', load: 'Tải AI về thiết bị',
    fallback: 'Chat offline luôn hoạt động. AI cục bộ cần WebGPU và tải mô hình ở lần đầu; tin nhắn được xử lý trong trình duyệt này.',
    preparing: 'Đang chuẩn bị mô hình trên thiết bị…',
    running: 'AI đang chạy ngay trên thiết bị. Không gửi nội dung chat đến máy chủ AI.',
    paused: 'Mô hình đã tải và đang tạm dừng; có thể bật lại bất cứ lúc nào.',
    unavailable: 'Trình duyệt/thiết bị chưa cung cấp WebGPU. Chế độ offline vẫn dùng bình thường.',
    thinking: 'Đang suy nghĩ bằng mô hình chạy trên thiết bị…',
    failed: 'AI cục bộ gặp lỗi; đã chuyển về chat offline. ',
    loadFailed: 'Không tải được AI cục bộ: ',
    ready: 'AI cục bộ đã sẵn sàng. Tin nhắn sẽ được xử lý ngay trên thiết bị.'
  },
  ja: {
    loading: 'モデルを読み込み中…', unsupported: 'WebGPUを利用できません',
    pause: '端末内AIを使用中 · 一時停止', resume: '端末内AIを再開', load: '端末内AIを読み込む',
    fallback: 'オフライン会話はいつでも利用できます。端末内AIはWebGPUが必要で、初回にモデルをダウンロードします。',
    preparing: '端末内モデルを準備しています…', running: 'AIはこの端末で動作しています。会話はAIサーバーに送信されません。',
    paused: 'モデルは読み込み済みで一時停止中です。いつでも再開できます。',
    unavailable: 'このブラウザーまたは端末ではWebGPUを利用できません。オフライン会話は引き続き利用できます。',
    thinking: '端末内モデルで考えています…', failed: '端末内AIでエラーが発生したため、オフライン会話に切り替えました。 ',
    loadFailed: '端末内AIを読み込めませんでした：', ready: '端末内AIの準備ができました。メッセージは端末内で処理されます。'
  },
  'zh-CN': {
    loading: '正在加载模型…', unsupported: '设备不支持 WebGPU',
    pause: '本地 AI 已开启 · 暂停', resume: '恢复本地 AI', load: '加载本地 AI',
    fallback: '离线聊天始终可用。本地 AI 需要 WebGPU，并会在首次使用时下载模型；消息在此浏览器中处理。',
    preparing: '正在准备本地模型…', running: 'AI 正在此设备上运行。聊天内容不会发送到 AI 服务器。',
    paused: '模型已加载并暂停，你可以随时恢复。',
    unavailable: '此浏览器或设备未提供 WebGPU。离线聊天仍可使用。',
    thinking: '正在使用本地模型思考…', failed: '本地 AI 出错，已切换到离线聊天。 ',
    loadFailed: '无法加载本地 AI：', ready: '本地 AI 已就绪。消息将在设备本地处理。'
  },
  hi: {
    loading: 'मॉडल लोड हो रहा है…', unsupported: 'WebGPU उपलब्ध नहीं है',
    pause: 'डिवाइस AI चालू · रोकें', resume: 'स्थानीय AI फिर शुरू करें', load: 'डिवाइस पर AI लोड करें',
    fallback: 'ऑफ़लाइन चैट हमेशा उपलब्ध है। स्थानीय AI के लिए WebGPU चाहिए और पहली बार मॉडल डाउनलोड होगा; संदेश इसी ब्राउज़र में रहते हैं।',
    preparing: 'डिवाइस पर मॉडल तैयार हो रहा है…', running: 'AI इसी डिवाइस पर चल रहा है। चैट किसी AI सर्वर को नहीं भेजी जाती।',
    paused: 'मॉडल लोड है और रुका हुआ है; आप इसे कभी भी फिर शुरू कर सकते हैं।',
    unavailable: 'इस ब्राउज़र या डिवाइस में WebGPU उपलब्ध नहीं है। ऑफ़लाइन चैट जारी रहेगी।',
    thinking: 'डिवाइस मॉडल सोच रहा है…', failed: 'स्थानीय AI में त्रुटि हुई; ऑफ़लाइन चैट पर स्विच किया गया। ',
    loadFailed: 'डिवाइस AI लोड नहीं हो सका: ', ready: 'डिवाइस AI तैयार है। संदेश स्थानीय रूप से संसाधित होंगे।'
  },
  ko: {
    loading: '모델 불러오는 중…', unsupported: 'WebGPU를 사용할 수 없음',
    pause: '기기 내 AI 켜짐 · 일시정지', resume: '기기 내 AI 다시 시작', load: '기기 내 AI 불러오기',
    fallback: '오프라인 대화는 항상 사용할 수 있습니다. 기기 내 AI는 WebGPU가 필요하고 처음에 모델을 다운로드합니다.',
    preparing: '기기 내 모델을 준비하는 중…', running: 'AI가 이 기기에서 실행 중입니다. 대화는 AI 서버로 전송되지 않습니다.',
    paused: '모델이 로드되어 일시정지되었습니다. 언제든 다시 시작할 수 있습니다.',
    unavailable: '이 브라우저나 기기에서는 WebGPU를 사용할 수 없습니다. 오프라인 대화는 계속 이용할 수 있습니다.',
    thinking: '기기 내 모델이 생각하는 중…', failed: '기기 내 AI 오류가 발생해 오프라인 대화로 전환했습니다. ',
    loadFailed: '기기 내 AI를 불러오지 못했습니다: ', ready: '기기 내 AI가 준비되었습니다. 메시지는 로컬에서 처리됩니다.'
  }
};

function updateNpcLocalAiUi(language: AppLanguage, statusOverride?: string, statusState?: 'loading' | 'ready' | 'error'): void {
  if (!playNpcAiToggle || !playNpcAiStatus) return;
  const copy = NPC_AI_COPY[language];
  if (npcLocalAiLoading) playNpcAiToggle.textContent = copy.loading;
  else if (!isNpcLocalAiSupported() && !isNpcLocalAiReady()) playNpcAiToggle.textContent = copy.unsupported;
  else if (npcLocalAiEnabled) playNpcAiToggle.textContent = copy.pause;
  else if (isNpcLocalAiReady()) playNpcAiToggle.textContent = copy.resume;
  else playNpcAiToggle.textContent = copy.load;

  playNpcAiToggle.disabled = npcLocalAiLoading || npcChatBusy ||
    (!isNpcLocalAiSupported() && !isNpcLocalAiReady());
  const defaultStatus = npcLocalAiLoading
    ? copy.preparing
    : npcLocalAiEnabled
      ? copy.running
      : npcLocalAiError
        ? npcLocalAiError
        : isNpcLocalAiReady()
          ? copy.paused
          : !isNpcLocalAiSupported()
            ? copy.unavailable
            : copy.fallback;
  playNpcAiStatus.textContent = statusOverride ?? defaultStatus;
  playNpcAiStatus.dataset.state = statusState ?? (npcLocalAiLoading ? 'loading' : npcLocalAiEnabled ? 'ready' : npcLocalAiError || !isNpcLocalAiSupported() ? 'error' : 'idle');
}

function setNpcChatBusy(busy: boolean): void {
  npcChatBusy = busy;
  if (playNpcChatInput) playNpcChatInput.disabled = busy;
  if (playNpcChatClear) playNpcChatClear.disabled = busy;
  const send = playNpcChatForm?.querySelector<HTMLButtonElement>('button[type="submit"]');
  if (send) send.disabled = busy;
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-npc-chat-prompt]')) {
    button.disabled = busy;
  }
  if (playNpcDateInvite && !isNpcDating(getNpcChatMemory(npcChatSave, currentFriendId ?? ''))) {
    playNpcDateInvite.disabled = busy;
  }
  const language = npcChatLanguagePreference;
  updateNpcLocalAiUi(language);
}

function renderNpcChat(friendId: string): void {
  if (!playNpcChat || !playNpcChatTranscript) return;
  const memory = getNpcChatMemory(npcChatSave, friendId);
  const language = npcChatLanguagePreference;
  const vietnamese = language === 'vi';
  playNpcChat.hidden = false;
  const heading = playNpcChat.querySelector<HTMLElement>('.play-npc-chat-heading > strong');
  if (heading) heading.textContent = translate('Chat freely', language);
  if (playNpcChatClear) playNpcChatClear.textContent = translate('Clear chat', language);
  playNpcChat.setAttribute('aria-label', translate('Free conversation', language));
  playNpcChatTranscript.replaceChildren();
  if (!memory.recentMessages.length) {
    const empty = document.createElement('p');
    empty.className = 'npc-chat-empty';
    empty.textContent = vietnamese
      ? 'Chào hỏi, hỏi điều bạn tò mò hoặc kể cho mình nghe điều gì đó nhé.'
      : translate('Say hi, ask a question, or tell me something about yourself.', language);
    playNpcChatTranscript.append(empty);
  } else {
    for (const message of memory.recentMessages) {
      const bubble = document.createElement('div');
      bubble.className = 'npc-chat-message npc-chat-message-' + message.role;
      const speaker = document.createElement('strong');
      speaker.textContent = message.role === 'player' ? (vietnamese ? 'Bạn' : 'You') : getWorldCharacterName(friendId);
      const body = document.createElement('p');
      body.textContent = message.text;
      bubble.append(speaker, body);
      playNpcChatTranscript.append(bubble);
    }
  }
  if (memory.residentMemories?.length) {
    const section = document.createElement('section');
    section.className = 'npc-chat-resident-memories';
    const heading = document.createElement('strong');
    heading.textContent = translate('Neighbourhood memories', language);
    section.append(heading);
    for (const shared of memory.residentMemories.slice(-6).reverse()) {
      const entry = document.createElement('p');
      const partnerName = shared.partnerName || getWorldCharacterName(shared.partnerId);
      entry.textContent = shared.townDate + ' · ' + partnerName + ' — ' + shared.summary;
      section.append(entry);
    }
    playNpcChatTranscript.append(section);
  }

  const dating = isNpcDating(memory);
  if (playNpcChatRapport) playNpcChatRapport.textContent = getNpcRapportLabel(memory.rapport, language, dating);
  if (playNpcDateInvite) {
    const dateInviteCopy: Record<AppLanguage, { invite: string; dating: string }> = {
      en: { invite: '♥ Ask for a special date', dating: '♥ Dating' },
      vi: { invite: '♥ Mời hẹn hò đặc biệt', dating: '♥ Đang hẹn hò' },
      ja: { invite: '♥ 特別なデートに誘う', dating: '♥ 交際中' },
      'zh-CN': { invite: '♥ 邀请特别约会', dating: '♥ 恋爱中' },
      hi: { invite: '♥ खास डेट के लिए पूछें', dating: '♥ डेटिंग' },
      ko: { invite: '♥ 특별한 데이트 신청', dating: '♥ 연애 중' }
    };
    playNpcDateInvite.hidden = !dating && !canInviteNpcOnSpecialDate(memory);
    playNpcDateInvite.disabled = dating;
    playNpcDateInvite.textContent = dating ? dateInviteCopy[language].dating : dateInviteCopy[language].invite;
  }

  const promptSets: Record<AppLanguage, Array<{ label: string; prompt: string }>> = {
    en: [{ label: 'How are you?', prompt: 'How are you today?' }, { label: 'Your hobbies', prompt: 'What do you like doing?' }, { label: 'A story', prompt: 'Tell me a story.' }],
    vi: [{ label: 'Bạn khỏe không?', prompt: 'Hôm nay bạn thế nào?' }, { label: 'Sở thích của bạn', prompt: 'Bạn thích làm gì?' }, { label: 'Kể chuyện đi', prompt: 'Kể mình nghe một câu chuyện nhé.' }],
    ja: [{ label: '元気？', prompt: '今日は元気？' }, { label: '好きなこと', prompt: '何をするのが好き？' }, { label: '物語', prompt: '物語を聞かせて。' }],
    'zh-CN': [{ label: '你好吗？', prompt: '你今天怎么样？' }, { label: '你的爱好', prompt: '你喜欢做什么？' }, { label: '讲个故事', prompt: '给我讲个故事吧。' }],
    hi: [{ label: 'कैसे हो?', prompt: 'आज तुम कैसे हो?' }, { label: 'तुम्हारी रुचियाँ', prompt: 'तुम्हें क्या करना पसंद है?' }, { label: 'एक कहानी', prompt: 'मुझे एक कहानी सुनाओ।' }],
    ko: [{ label: '오늘 어때?', prompt: '오늘 기분 어때?' }, { label: '좋아하는 것', prompt: '뭘 하는 걸 좋아해?' }, { label: '이야기', prompt: '이야기 하나 들려줘.' }]
  };
  const prompts = promptSets[language];
  document.querySelectorAll<HTMLButtonElement>('[data-npc-chat-prompt]').forEach((button, index) => {
    const prompt = prompts[index];
    if (!prompt) return;
    button.textContent = prompt.label;
    button.dataset.npcChatPrompt = prompt.prompt;
  });

  const hangoutHeading = playNpcChat.querySelector<HTMLElement>('.play-npc-hangouts > small');
  if (hangoutHeading) hangoutHeading.textContent = translate('Spend time together', language);
  const hangoutLabels: Record<string, string> = {
    picnic: translate('◉ Picnic', language),
    stargazing: translate('✦ Stargaze', language),
    photo: translate('▣ Save photo', language),
    stroll: ({ en: '↗ Stroll together', vi: '↗ Đi dạo cùng nhau', ja: '↗ 一緒に散歩', 'zh-CN': '↗ 一起散步', hi: '↗ साथ टहलें', ko: '↗ 함께 산책' })[language],
    'tea-date': ({ en: '☕ Tea date', vi: '☕ Hẹn hò uống trà', ja: '☕ お茶デート', 'zh-CN': '☕ 茶约会', hi: '☕ चाय की डेट', ko: '☕ 차 데이트' })[language],
    dance: ({ en: '♪ Dance together', vi: '♪ Nhảy cùng nhau', ja: '♪ 一緒に踊る', 'zh-CN': '♪ 一起跳舞', hi: '♪ साथ नाचें', ko: '♪ 함께 춤추기' })[language]
  };
  document.querySelectorAll<HTMLButtonElement>('[data-npc-hangout]').forEach((button) => {
    const kind = button.dataset.npcHangout ?? '';
    if (hangoutLabels[kind]) button.textContent = hangoutLabels[kind] ?? button.textContent;
  });
  if (playNpcChatInput) {
    playNpcChatInput.placeholder = translate('Write a message…', language);
    playNpcChatInput.setAttribute('aria-label', translate('Message this character', language));
  }
  const send = playNpcChatForm?.querySelector<HTMLButtonElement>('button[type="submit"]');
  if (send) send.textContent = translate('Send', language);
  const note = playNpcChat.querySelector<HTMLElement>('.play-npc-chat-note');
  if (note) note.textContent = translate('Offline chat is always free. Local AI requires WebGPU and downloads model files on first use; conversations run in your browser.', language);
  updateNpcLocalAiUi(language);
  playNpcChatTranscript.scrollTop = playNpcChatTranscript.scrollHeight;
}
function getWorldCharacterName(friendId: string): string {
  const match = getWorldCharacter(friendId);
  return match.name;
}

function downloadPlayPhoto(): boolean {
  const root = gameContainer;
  if (!root) return false;
  const canvas = root.querySelector<HTMLCanvasElement>('canvas');
  if (!canvas) return false;
  try {
    const image = canvas.toDataURL('image/png');
    const worldLabel = (document.querySelector<HTMLElement>('#world-name')?.textContent ?? 'little-world')
      .trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'little-world';
    const anchor = document.createElement('a');
    anchor.href = image;
    anchor.download = 'astrix-pocket-worlds-' + worldLabel + '-memory.png';
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    return true;
  } catch {
    if (playStatus) playStatus.textContent = 'This browser could not capture the world view. Try again after the scene finishes rendering.';
    return false;
  }
}

async function sendNpcChatMessage(value: string): Promise<void> {
  if (!currentFriendId || !playNpcChatInput || npcChatBusy) return;
  const friendId = currentFriendId;
  const worldId = currentWorldId;
  const worldDate = worldId === 'astrix-multiverse-lobby' && latestWorldClockMs !== null
    ? new Date(latestWorldClockMs)
    : new Date();
  const message = value.trim().slice(0, NPC_CHAT_MAX_MESSAGE_LENGTH);
  if (!message) return;
  const language = detectNpcChatLanguage(message, appLanguage);
  npcChatLanguagePreference = language;
  try {
    window.localStorage.setItem(NPC_CHAT_LANGUAGE_KEY, language);
  } catch {
    // Keep the in-memory preference for this session.
  }
  dispatch('astrix:play-language', language);
  setNpcChatBusy(true);
  let replyOverride: string | undefined;
  let localAiFailed = false;
  try {
    const memoryAtSend = getNpcChatMemory(npcChatSave, friendId);
    if (npcLocalAiEnabled && isNpcLocalAiReady()) {
      if (playNpcAiStatus) {
        playNpcAiStatus.textContent = NPC_AI_COPY[language].thinking;
        playNpcAiStatus.dataset.state = 'loading';
      }
      try {
        replyOverride = await generateNpcLocalAiReply(friendId, message, memoryAtSend, worldId, language, worldDate);
      } catch (error) {
        localAiFailed = true;
        npcLocalAiEnabled = false;
        const reason = error instanceof Error ? error.message : 'The local model could not answer.';
        npcLocalAiError = NPC_AI_COPY[language].failed + reason;
        updateNpcLocalAiUi(language, npcLocalAiError, 'error');
      }
    }
    // Read again after generation: hangouts or other local actions may have updated this NPC's memory.
    const latestMemory = getNpcChatMemory(npcChatSave, friendId);
    const turn = buildNpcChatTurn(friendId, message, latestMemory, worldId, replyOverride, language, worldDate);
    const next = withNpcChatMemory(npcChatSave, friendId, turn.memory);
    persistNpcChatSave(next);
    npcChatLanguagePreference = turn.language;
    try {
      window.localStorage.setItem(NPC_CHAT_LANGUAGE_KEY, turn.language);
    } catch {
      // Keep the in-memory preference for this session.
    }
    dispatch('astrix:play-language', turn.language);
    if (currentFriendId === friendId) {
      renderNpcChat(friendId);
      if (playStatus) {
        playStatus.textContent = getWorldCharacterName(friendId) + ': ' + turn.reply +
          (localAiFailed ? (turn.language === 'vi' ? ' (đã dùng chế độ offline).' : ' (offline reply used).') : '');
      }
      playNpcChatInput.value = '';
      playNpcChatInput.focus();
    }
  } catch (error) {
    if (playStatus && currentFriendId === friendId) {
      playStatus.textContent = error instanceof Error ? error.message : 'The character could not reply right now.';
    }
  } finally {
    setNpcChatBusy(false);
    if (currentFriendId === friendId) renderNpcChat(friendId);
  }
}

playNpcChatForm?.addEventListener('submit', (event) => {
  event.preventDefault();
  void sendNpcChatMessage(playNpcChatInput?.value ?? '');
});
playNpcChatClear?.addEventListener('click', () => {
  if (!currentFriendId || npcChatBusy) return;
  const friendId = currentFriendId;
  const language = npcChatLanguagePreference;
  npcChatSave = clearNpcChatConversation(npcChatSave, friendId);
  persistNpcChatSave(npcChatSave);
  renderNpcChat(friendId);
  if (playStatus) playStatus.textContent = language === 'vi'
    ? 'Đã xóa lịch sử trò chuyện với ' + getWorldCharacterName(friendId) + '. Tình bạn và những nhân vật khác không bị ảnh hưởng.'
    : 'Conversation history cleared for ' + getWorldCharacterName(friendId) + '. Your friendship and other friends are unchanged.';
});
for (const button of document.querySelectorAll<HTMLButtonElement>('[data-npc-chat-prompt]')) {
  button.addEventListener('click', () => {
    const prompt = button.dataset.npcChatPrompt;
    if (prompt) void sendNpcChatMessage(prompt);
  });
}

playNpcDateInvite?.addEventListener('click', () => {
  if (!currentFriendId || npcChatBusy) return;
  const friendId = currentFriendId;
  const result = inviteNpcOnSpecialDate(npcChatSave, friendId, npcChatLanguagePreference);
  if (result.changed) {
    persistNpcChatSave(result.save);
    if (playStatus) playStatus.textContent = result.response;
  } else if (playStatus) {
    playStatus.textContent = result.response;
  }
  renderNpcChat(friendId);
});

playNpcAiToggle?.addEventListener('click', () => {
  void toggleNpcLocalAi();
});

async function toggleNpcLocalAi(): Promise<void> {
  if (npcLocalAiLoading || npcChatBusy) return;
  const language = npcChatLanguagePreference;
  if (isNpcLocalAiReady()) {
    npcLocalAiEnabled = !npcLocalAiEnabled;
    if (npcLocalAiEnabled) npcLocalAiError = null;
    updateNpcLocalAiUi(language);
    return;
  }
  if (!isNpcLocalAiSupported()) {
    updateNpcLocalAiUi(language, NPC_AI_COPY[language].unavailable, 'error');
    return;
  }
  npcLocalAiLoading = true;
  updateNpcLocalAiUi(language, NPC_AI_COPY[language].preparing, 'loading');
  try {
    await loadNpcLocalAi((progress) => {
      updateNpcLocalAiUi(language, progress.text, 'loading');
    });
    npcLocalAiEnabled = true;
    npcLocalAiError = null;
    updateNpcLocalAiUi(language, NPC_AI_COPY[language].ready, 'ready');
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'The local model could not be loaded.';
    npcLocalAiError = NPC_AI_COPY[language].loadFailed + reason;
  } finally {
    npcLocalAiLoading = false;
    updateNpcLocalAiUi(language);
  }
}

for (const button of document.querySelectorAll<HTMLButtonElement>('[data-npc-hangout]')) {
  button.addEventListener('click', () => {
    if (!currentFriendId) return;
    const kind = button.dataset.npcHangout;
    if (kind !== 'picnic' && kind !== 'stargazing' && kind !== 'photo' &&
        kind !== 'stroll' && kind !== 'tea-date' && kind !== 'dance') return;
    try {
      const friendId = currentFriendId;
      const language = npcChatLanguagePreference;
      if (kind === 'photo') {
        if (!downloadPlayPhoto()) return;
        const result = shareNpcHangout(npcChatSave, friendId, kind, language, currentTownDate());
        persistNpcChatSave(result.save);
        renderNpcChat(friendId);
        if (playStatus) playStatus.textContent = result.response +
          (result.repeated ? (language === 'vi' ? ' Mình vẫn vui vì được đi cùng bạn lần nữa!' : ' I still love spending time with you again!') : '');
        return;
      }
      const sceneAction: Record<Exclude<typeof kind, 'photo'>, string> = {
        picnic: 'picnic',
        stargazing: 'stargazing',
        stroll: 'stroll-together',
        'tea-date': 'tea-date',
        dance: 'dance-together'
      };
      dispatch('astrix:play-npc-interaction', sceneAction[kind]);
      // PlayScene owns the animation and writes the shared moment exactly once.
      try { npcChatSave = readPlayerSave(window.localStorage).npcChat; } catch { /* Keep the last valid in-memory save. */ }
      renderNpcChat(friendId);
    } catch (error) {
      if (playStatus) playStatus.textContent = error instanceof Error ? error.message : 'Could not start this shared moment.';
    }
  });
}

let currentFriendId: string | null = null;
let currentWorldId = 'little-meadow';
let lastPlayPosition: { x: number; y: number } | null = null;

function readInventoryState(): InventoryState {
  try {
    return readPlayerSave(window.localStorage).inventory;
  } catch {
    return createDefaultInventory();
  }
}

let inventoryState = readInventoryState();
let inventoryPanelOpen = false;

function renderInventory(): void {
  const copy = getInventoryUiCopy(appLanguage);
  const entries = getInventoryEntries(inventoryState, appLanguage);
  const used = getInventorySlotCount(inventoryState);
  if (playInventoryTitle) playInventoryTitle.textContent = copy.title;
  if (playInventorySubtitle) playInventorySubtitle.textContent = copy.subtitle;
  if (playInventoryCount) playInventoryCount.textContent = copy.slots(used, INVENTORY_SLOT_CAPACITY);
  if (playInventoryToggle) {
    playInventoryToggle.textContent = '🎒 ' + copy.title + ' · ' + used + '/' + INVENTORY_SLOT_CAPACITY;
    playInventoryToggle.setAttribute('aria-expanded', String(inventoryPanelOpen));
  }
  if (playInventoryPanel) playInventoryPanel.hidden = !inventoryPanelOpen;
  if (playInventoryItems) {
    playInventoryItems.replaceChildren();
    for (const entry of entries) {
      const card = document.createElement('article');
      card.className = 'play-inventory-item';
      const icon = document.createElement('span');
      icon.className = 'play-inventory-item-icon';
      icon.setAttribute('aria-hidden', 'true');
      icon.textContent = entry.icon;
      const copyNode = document.createElement('div');
      copyNode.className = 'play-inventory-item-copy';
      const name = document.createElement('strong');
      name.textContent = entry.name;
      const description = document.createElement('small');
      description.textContent = entry.description;
      const quantity = document.createElement('b');
      quantity.className = 'play-inventory-item-quantity';
      quantity.textContent = '×' + entry.quantity;
      copyNode.append(name, description);
      card.append(icon, copyNode, quantity);
      playInventoryItems.append(card);
    }
  }
  if (playInventoryEmpty) {
    playInventoryEmpty.textContent = copy.empty;
    playInventoryEmpty.hidden = entries.length > 0;
  }
}

function persistInventoryState(next: InventoryState): boolean {
  try {
    updatePlayerSave(window.localStorage, { inventory: next });
    inventoryState = next;
    renderInventory();
    return true;
  } catch {
    const copy = getInventoryUiCopy(appLanguage);
    if (playStatus) playStatus.textContent = copy.saveError;
    return false;
  }
}

playInventoryToggle?.addEventListener('click', () => {
  inventoryPanelOpen = !inventoryPanelOpen;
  renderInventory();
});
playInventoryClose?.addEventListener('click', () => {
  inventoryPanelOpen = false;
  renderInventory();
});
playCityOverview?.addEventListener('click', () => {
  dispatch('astrix:city-overview-request', { enabled: playCityOverview.getAttribute('aria-pressed') !== 'true' });
});
window.addEventListener('astrix:city-overview-state', event => {
  const enabled = (event as CustomEvent<{ enabled: boolean }>).detail.enabled;
  playCityOverview?.setAttribute('aria-pressed', String(enabled));
  if (playCityOverview) playCityOverview.textContent = enabled ? 'Return to player' : 'City overview';
});

playMinimapToggle?.addEventListener('click', () => {
  const opening = Boolean(playMinimapPanel?.hidden);
  if (playMinimapPanel) playMinimapPanel.hidden = !opening;
  playMinimapToggle?.setAttribute('aria-expanded', String(opening));
  dispatch('astrix:play-map-request', { open: opening });
  if (opening) renderMiniMap();
});
playOwnerToggle?.addEventListener('click', () => {
  const opening = Boolean(playOwnerPanel?.hidden);
  if (playOwnerPanel) playOwnerPanel.hidden = !opening;
  playOwnerToggle?.setAttribute('aria-expanded', String(opening));
});
playOwnerLoadReports?.addEventListener('click', () => {
  void loadOwnerReportQueue();
});
playOwnerReportFilter?.addEventListener('change', () => {
  if (playOwnerReportList && playOwnerReportList.childElementCount > 0) void loadOwnerReportQueue();
});
playEstateClose?.addEventListener('click', () => {
  if (playEstatePanel) playEstatePanel.hidden = true;
  currentEstatePlotId = null;
});
playEstateBuyPlot?.addEventListener('click', () => {
  if (!currentEstatePlotId) return;
  dispatch('astrix:estate-action', { action: 'buy-plot', plotId: currentEstatePlotId });
});
playEstateBuyMaterials?.addEventListener('click', () => {
  if (!currentEstatePlotId || !playEstateMaterial) return;
  const materialId = playEstateMaterial.value;
  if (!['wood', 'leaf', 'petal', 'seed', 'thread', 'glass_bead'].includes(materialId)) return;
  dispatch('astrix:estate-action', {
    action: 'buy-material',
    plotId: currentEstatePlotId,
    materialId,
    packs: Number(playEstatePacks?.value ?? 1)
  });
});
playEstateBuild?.addEventListener('click', () => {
  if (!currentEstatePlotId || !playEstateStyle) return;
  const style = playEstateStyle.value;
  if (!['cottage', 'townhouse', 'observatory', 'forest-cabin', 'garden-house'].includes(style)) return;
  dispatch('astrix:estate-action', { action: 'build-house', plotId: currentEstatePlotId, style });
});
playNearbyPrompt?.addEventListener('click', () => {
  dispatch('astrix:play-interact', true);
});
renderInventory();

function readFriendAdventureState() {
  try {
    return readPlayerSave(window.localStorage).friendAdventure;
  } catch {
    return createDefaultFriendAdventureState();
  }
}

let friendAdventureState = readFriendAdventureState();

let onlineFriendQuestQueue: Promise<void> = Promise.resolve();
let onlineFriendQuestCommittedState = readPlayerSave(window.localStorage).friendAdventure;

function queueOnlineFriendQuestAction(action: {
  operation: 'start' | 'progress' | 'turn-in';
  friendId: string;
  action?: 'tree' | 'flower' | 'house' | 'walk' | 'friend' | 'hangout';
  actionId?: string;
  targetId?: string;
}): void {
  onlineFriendQuestQueue = onlineFriendQuestQueue.then(async () => {
    if (!isOnlineAccountConfigured()) throw new Error('Sign in to save Friend Adventure progress online.');
    const client = getPlayerSaveCloudClient();
    const result = await retryPlayerSaveVersionConflicts(async () => {
      // Re-read on every CAS attempt; never write an older quest state over
      // another device's successful progress.
      const snapshot = await client.get<ReturnType<typeof readPlayerSave>>();
      if (!snapshot.save || snapshot.version < 1) {
        throw new Error('Create or upload your Player Save before using online Friend Adventure quests.');
      }
      if (snapshot.save.schemaVersion !== 8) {
        throw new Error('Upgrade and sync Player Save v8 before continuing this quest.');
      }
      return client.performFriendQuestAction<ReturnType<typeof readPlayerSave>>(
        snapshot.version,
        action as PlayerFriendQuestCloudAction
      );
    });
    updatePlayerSave(window.localStorage, {
      friendAdventure: result.save.friendAdventure
    });
    friendAdventureState = result.save.friendAdventure;
    onlineFriendQuestCommittedState = result.save.friendAdventure;
    if (playStatus) playStatus.textContent = result.message;
    renderFriendAdventure(action.friendId);
  }).catch(async (error) => {
    // Reconcile the rollback from the latest remote quest state when possible.
    // The locally cached committed state may itself be stale when another
    // device advanced the same friendship while this request was in flight.
    let committedState = onlineFriendQuestCommittedState;
    try {
      if (isOnlineAccountConfigured()) {
        const latest = await getPlayerSaveCloudClient().get<ReturnType<typeof readPlayerSave>>();
        if (latest.save && latest.version >= 1 && latest.save.schemaVersion === 8) {
          committedState = latest.save.friendAdventure;
          onlineFriendQuestCommittedState = committedState;
        }
      }
    } catch {
      // Keep the last confirmed local checkpoint if the account is unreachable.
    }
    friendAdventureState = committedState;
    updatePlayerSave(window.localStorage, { friendAdventure: committedState });
    renderFriendAdventure(action.friendId);
    if (playStatus) {
      playStatus.textContent = error instanceof Error
        ? error.message
        : 'Friend Adventure could not sync. Sync Player Save and retry.';
    }
  });
}

function persistFriendAdventureState(next: typeof friendAdventureState): boolean { 
  if (isOnlineAccountConfigured()) {
    const previous = readPlayerSave(window.localStorage).friendAdventure;
    const oldQuest = previous.activeQuest;
    const nextQuest = next.activeQuest;
    let action: {
      operation: 'start' | 'progress' | 'turn-in';
      friendId: string;
      action?: 'tree' | 'flower' | 'house' | 'walk' | 'friend' | 'hangout';
      actionId?: string;
      targetId?: string;
    } | null = null;

    if (!oldQuest && nextQuest) {
      action = { operation: 'start', friendId: nextQuest.friendId };
    } else if (oldQuest && nextQuest && oldQuest.questId === nextQuest.questId &&
        nextQuest.progress > oldQuest.progress) {
      const quest = getFriendQuest(oldQuest.friendId);
      if (quest) {
        const newTarget = nextQuest.visitedTargetIds.find((id) => !oldQuest.visitedTargetIds.includes(id));
        action = {
          operation: 'progress',
          friendId: oldQuest.friendId,
          action: quest.target,
          actionId: 'quest-action-' + oldQuest.questId + '-' + String(oldQuest.progress + 1),
          ...(quest.target === 'walk' || !newTarget ? {} : { targetId: newTarget })
        };
      }
    } else if (oldQuest && !nextQuest && next.completedQuestIds.includes(oldQuest.questId)) {
      action = { operation: 'turn-in', friendId: oldQuest.friendId };
    }

    if (action) {
      // Keep only the active-quest preview locally. Seeds, completed IDs and
      // bond remain exactly as last confirmed by Neon until the server commits.
      const optimistic = {
        ...previous,
        activeQuest: next.activeQuest,
        dailyInteractions: next.dailyInteractions
      };
      updatePlayerSave(window.localStorage, { friendAdventure: optimistic });
      friendAdventureState = optimistic;
      if (currentFriendId) renderFriendAdventure(currentFriendId);
      queueOnlineFriendQuestAction(action);
      return true;
    }
    if (previous.seeds !== next.seeds ||
        previous.activeQuest !== next.activeQuest ||
        previous.completedQuestIds.length !== next.completedQuestIds.length) {
      if (playStatus) playStatus.textContent = 'Friend Adventure changes must be completed through the server quest actions.';
      return false;
    }
    // Non-quest daily interaction counters are not allowed to grant seeds or bond
    // through a generic Player Save update while signed in.
    const local = readPlayerSave(window.localStorage);
    updatePlayerSave(window.localStorage, {
      friendAdventure: { ...local.friendAdventure, dailyInteractions: next.dailyInteractions }
    });
    friendAdventureState = { ...friendAdventureState, dailyInteractions: next.dailyInteractions };
    return true;
  }

  try {
    let nextFriendship = next;
    let nextChat = npcChatSave;
    if (currentFriendId && getFriendProfile(currentFriendId)) {
      const previousFriendBond = friendAdventureState.friendship[currentFriendId] ?? 0;
      const nextFriendBond = next.friendship[currentFriendId] ?? 0;
      const friendshipGain = Math.max(0, nextFriendBond - previousFriendBond);
      const previousMemory = getNpcChatMemory(npcChatSave, currentFriendId);
      const previousBond = Math.max(previousFriendBond, previousMemory.rapport);
      const unifiedBond = Math.min(20, previousBond + friendshipGain);
      nextFriendship = syncFriendshipBond(next, currentFriendId, unifiedBond).state;
      // Do not create an empty NPC conversation just because a player
      // accepted a quest or changed another Friend Adventure field.
      if (unifiedBond !== previousMemory.rapport) {
        nextChat = withNpcChatMemory(npcChatSave, currentFriendId, {
          ...previousMemory,
          rapport: unifiedBond
        });
      }
    }
    updatePlayerSave(window.localStorage, {
      friendAdventure: nextFriendship,
      npcChat: nextChat
    });
    friendAdventureState = nextFriendship;
    npcChatSave = nextChat;
    if (currentFriendId) renderFriendAdventure(currentFriendId);
    return true;
  } catch {
    if (playStatus) playStatus.textContent = 'Friend progress could not be saved in this browser. Export a backup before clearing site data.';
    return false;
  }
}

function reconcileResidentBond(friendId: string): void {
  if (!getFriendProfile(friendId)) return;
  const memory = getNpcChatMemory(npcChatSave, friendId);
  if (isOnlineAccountConfigured()) {
    const confirmedBond = Math.min(20, friendAdventureState.friendship[friendId] ?? 0);
    if (memory.rapport === confirmedBond) return;
    const nextChat = withNpcChatMemory(npcChatSave, friendId, { ...memory, rapport: confirmedBond });
    try {
      updatePlayerSave(window.localStorage, { npcChat: nextChat });
      npcChatSave = nextChat;
    } catch {
      if (playStatus) playStatus.textContent = 'The resident memory could not be updated on this device.';
    }
    return;
  }
  const unifiedBond = Math.max(memory.rapport, friendAdventureState.friendship[friendId] ?? 0);
  const friendship = syncFriendshipBond(friendAdventureState, friendId, unifiedBond);
  if (!friendship.changed && memory.rapport === unifiedBond) return;
  const nextChat = withNpcChatMemory(npcChatSave, friendId, { ...memory, rapport: unifiedBond });
  try {
    updatePlayerSave(window.localStorage, {
      friendAdventure: friendship.state,
      npcChat: nextChat
    });
    friendAdventureState = friendship.state;
    npcChatSave = nextChat;
  } catch {
    if (playStatus) playStatus.textContent = 'Relationship progress is available for this session, but could not be saved on this device.';
  }
}

function renderFriendAdventure(friendId: string): void {
  const profile = getFriendProfile(friendId);
  if (!profile) return;
  const quest = getFriendQuest(friendId);
  const localizedQuest = quest ? getLocalizedFriendQuest(quest, appLanguage) : null;
  const adventureCopy = getFriendAdventureButtonCopy(appLanguage);
  const active = friendAdventureState.activeQuest;
  const completed = quest ? friendAdventureState.completedQuestIds.includes(quest.id) : false;
  const bond = friendAdventureState.friendship[friendId] ?? 0;

  if (playFriendQuestArea) playFriendQuestArea.hidden = !quest;
  if (quest && localizedQuest && playFriendQuestStatus) {
    if (active?.friendId === friendId) {
      playFriendQuestStatus.textContent = localizedQuest.title + ' · ' + active.progress + ' / ' + quest.goal +
        ' (' + localizedQuest.objectiveLabel + ')';
    } else if (active) {
      const otherQuest = getFriendQuest(active.friendId);
      playFriendQuestStatus.textContent = adventureCopy.activeElsewhere(otherQuest?.friendName ?? translate('your current friend', appLanguage));
    } else if (completed) {
      playFriendQuestStatus.textContent = adventureCopy.completedStatus(quest.friendName, localizedQuest.title);
    } else {
      playFriendQuestStatus.textContent = appLanguage === 'en'
        ? localizedQuest.request + ' Goal: ' + localizedQuest.objectiveLabel + '.'
        : localizedQuest.request + ' ' + localizedQuest.objectiveLabel + '.';
    }
  }

  if (quest && playFriendQuestButton) {
    if (completed) {
      playFriendQuestButton.textContent = adventureCopy.completed;
      playFriendQuestButton.disabled = true;
    } else if (active?.friendId === friendId && active.progress >= quest.goal) {
      playFriendQuestButton.textContent = adventureCopy.turnIn(quest.reward);
      playFriendQuestButton.disabled = false;
    } else if (active?.friendId === friendId) {
      playFriendQuestButton.textContent = adventureCopy.inProgress;
      playFriendQuestButton.disabled = true;
    } else if (active) {
      playFriendQuestButton.textContent = adventureCopy.anotherActive;
      playFriendQuestButton.disabled = true;
    } else {
      playFriendQuestButton.textContent = adventureCopy.accept;
      playFriendQuestButton.disabled = false;
    }
  }
  if (playFriendshipState) {
    playFriendshipState.textContent = adventureCopy.bond(bond, friendAdventureState.seeds);
  }
  if (playFriendGiftButton) playFriendGiftButton.disabled = friendAdventureState.seeds < 2;
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-friend-reply]')) {
    const reply = button.dataset.friendReply as FriendReplyId | undefined;
    button.disabled = !reply || (friendAdventureState.repliesUsed[friendId] ?? []).includes(reply);
  }
}

function showAdventureMessage(message: string): void {
  const localized = localizeFriendAdventureMessage(message, appLanguage);
  if (playStatus) playStatus.textContent = localized;
  if (playDialogueLine) playDialogueLine.textContent = localized;
}

function describeOnlineFriendActionError(error: unknown, friendId: string, type: 'gift' | 'reply'): string {
  const profile = getFriendProfile(friendId);
  const name = profile?.name ?? friendId;
  const code = error && typeof error === 'object' && 'code' in error
    ? String((error as { code?: unknown }).code)
    : '';
  if (code === 'FRIEND_GIFT_ALREADY_GIVEN') return 'You have already given a gift to ' + name + ' today.';
  if (code === 'FRIEND_REPLY_ALREADY_USED') return 'You have already shared that kind of reply with ' + name + '.';
  if (code === 'NOT_ENOUGH_STAR_SEEDS') return 'You need 2 Star Seeds to give this gift.';
  if (code === 'WORLD_CLOCK_SYNC_REQUIRED') return 'The town calendar is unavailable. Please try again.';
  if (error instanceof Error) return error.message;
  return type === 'gift'
    ? 'Your gift could not be saved online. Please synchronize your Player Save and try again.'
    : 'Your reply could not be saved online. Please synchronize your Player Save and try again.';
}

async function performOnlineFriendSocialAction(
  friendId: string,
  action: { type: 'gift'; giftId: string } | { type: 'reply'; replyId: FriendReplyId }
): Promise<void> {
  if (!isOnlineAccountConfigured()) return;
  const profile = getFriendProfile(friendId);
  if (!profile) return;

  try {
    // Back up the local snapshot before the server response can replace it.
    const localSnapshot = serializePlayerSave(readPlayerSave(window.localStorage));
    backupPlayerSaveBeforeCloudReplace(window.localStorage, localSnapshot);

    const client = getPlayerSaveCloudClient();
    const request: PlayerSocialCloudAction = action.type === 'gift'
      ? { type: 'gift', residentId: friendId, giftId: action.giftId as
          'pressed-flower' | 'berry-tart' | 'polished-stone' | 'star-charm' | 'clockwork-toy' | 'warm-tea' | 'sea-shell' | 'soft-plush' }
      : { type: 'reply', residentId: friendId, replyId: action.replyId };
    const committed = await retryPlayerSaveVersionConflicts(async () => {
      // Fetch the latest account save for every attempt. The operation is only
      // replayed when the versioned endpoint confirms it did not commit.
      const remote = await client.get<ReturnType<typeof readPlayerSave>>();
      if (!remote.save || remote.version < 1) {
        throw new Error('Create or upload your Player Save before interacting with residents online.');
      }
      if (remote.save.schemaVersion !== 8) {
        throw new Error('Upgrade and sync Player Save v8 before interacting with residents online.');
      }
      const before = remote.save;
      const result = await client.performSocialAction<ReturnType<typeof readPlayerSave>>(remote.version, request);
      return { before, result };
    });
    const nextSave = parsePlayerSave(JSON.stringify(committed.result.save));
    const localResult = action.type === 'gift'
      ? giveFriendGift(committed.before.friendAdventure, friendId, action.giftId, committed.result.townDate)
      : chooseFriendReply(committed.before.friendAdventure, friendId, action.replyId, committed.result.townDate);

    writePlayerSave(window.localStorage, nextSave);
    friendAdventureState = nextSave.friendAdventure;
    npcChatSave = nextSave.npcChat;
    if (currentFriendId) renderFriendAdventure(currentFriendId);
    showAdventureMessage(localResult.changed ? localResult.message : committed.result.message);
  } catch (error) {
    showAdventureMessage(describeOnlineFriendActionError(error, friendId, action.type));
  }
}

function applyQuestProgress(action: QuestAction, targetId?: string): void {
  const result = recordQuestProgress(friendAdventureState, action, targetId);
  if (!result.changed) return;
  if (persistFriendAdventureState(result.state)) {
    showAdventureMessage(result.message);
    if (currentFriendId) renderFriendAdventure(currentFriendId);
  }
}


let storybookProgress = (() => {
  try {
    return readPlayerSave(window.localStorage).storybook;
  } catch {
    return createDefaultStorybookProgress();
  }
})();
let activeStory: CrossGameStory | null = null;
let activeStoryChapter = 0;
let activeStoryFinished = false;
let activeStoryChoice: 0 | 1 | null = null;

function getActiveLocalizedStory(): CrossGameStory | null {
  return activeStory ? getLocalizedStory(activeStory, appLanguage) : null;
}

function persistStorybookProgress(next: typeof storybookProgress): void {
  try {
    updatePlayerSave(window.localStorage, { storybook: next });
    storybookProgress = next;
    updateStorybookCount();
  } catch {
    if (playStatus) playStatus.textContent = 'The story could not be saved in this browser.';
  }
}

function updateStorybookCount(): void {
  if (!playStorybookCount) return;
  playStorybookCount.textContent = translate('{completed} / {total} tales collected · {readings} readings', appLanguage, {
    completed: storybookProgress.completedStoryIds.length,
    total: CROSS_GAME_STORIES.length,
    readings: storybookProgress.storiesHeard
  });
}

function refreshStorybookUi(): void {
  updateStorybookCount();
  updateStoryDescription();
  const story = getActiveLocalizedStory();
  if (!story || !playStoryView || playStoryView.hidden) return;

  if (playStoryTitle) playStoryTitle.textContent = story.character + ' · ' + story.game;
  if (playStorySubtitle) playStorySubtitle.textContent = story.subtitle + translate(' — told by {name}', appLanguage, {
    name: getStorytellerName(currentFriendId ?? 'npc_fable')
  });
  if (playStoryChapterProgress) playStoryChapterProgress.textContent = translate('Part {part} / {total} · {completed} / {collected} collected', appLanguage, {
    part: activeStoryChapter + 1,
    total: story.chapters.length,
    completed: storybookProgress.completedStoryIds.length,
    collected: CROSS_GAME_STORIES.length
  });
  const chapter = story.chapters[activeStoryChapter];
  if (chapter) {
    if (playStoryChapterTitle) playStoryChapterTitle.textContent = chapter.title;
    if (playStoryText) playStoryText.textContent = chapter.text;
  }
  if (playStoryNext) {
    playStoryNext.textContent = translate(activeStoryChapter === story.chapters.length - 1 ? 'Finish this tale' : 'Next part', appLanguage);
    playStoryNext.hidden = activeStoryFinished;
  }
  if (playStorySource) {
    playStorySource.textContent = translate('Lore reference: {label}', appLanguage, { label: story.sourceLabel });
  }
  if (playStoryLanguageNote) {
    playStoryLanguageNote.hidden = true;
  }
  if (activeStoryFinished) {
    if (playStoryQuestion) playStoryQuestion.textContent = story.question;
    const choiceButtons = document.querySelectorAll<HTMLButtonElement>('[data-story-choice]');
    choiceButtons.forEach((button, index) => {
      const choice = story.choices[index as 0 | 1];
      button.textContent = choice?.label ?? '';
      button.hidden = !choice;
      button.disabled = activeStoryChoice !== null;
    });
    if (playStoryResponse) {
      playStoryResponse.textContent = activeStoryChoice === null ? '' : story.choices[activeStoryChoice].response;
    }
  }
}

function populateStoryGames(): void {
  if (!playStoryGameSelect) return;
  playStoryGameSelect.replaceChildren();
  const games = [...new Set(CROSS_GAME_STORIES.map((story) => story.game))];
  for (const gameName of games) {
    const option = document.createElement('option');
    option.value = gameName;
    option.textContent = gameName;
    playStoryGameSelect.append(option);
  }
  populateStoryCharacters();
}

function populateStoryCharacters(): void {
  if (!playStoryGameSelect || !playStoryCharacterSelect) return;
  playStoryCharacterSelect.replaceChildren();
  const stories = getStoriesForGame(playStoryGameSelect.value);
  for (const story of stories) {
    const option = document.createElement('option');
    option.value = story.id;
    option.textContent = story.character;
    playStoryCharacterSelect.append(option);
  }
  updateStoryDescription();
}

function updateStoryDescription(): void {
  if (!playStoryCharacterSelect || !playStoryDescription) return;
  const original = getStoryById(playStoryCharacterSelect.value);
  const story = original ? getLocalizedStory(original, appLanguage) : undefined;
  playStoryDescription.textContent = story
    ? translate('{subtitle} · {parts} parts · {spoilerLevel} spoilers', appLanguage, {
        subtitle: story.subtitle,
        parts: story.chapters.length,
        spoilerLevel: translate(story.spoilerLevel, appLanguage)
      })
    : translate('No story is available for this game yet.', appLanguage);
  if (playStoryBegin) playStoryBegin.disabled = !story;
}

function renderStoryChapter(): void {
  if (!activeStory || !playStoryView || !playStoryTitle || !playStoryChapterTitle ||
      !playStoryText || !playStoryChapterProgress || !playStoryNext || !playStoryPrevious) return;
  const localizedStory = getLocalizedStory(activeStory, appLanguage);
  const chapter = localizedStory.chapters[activeStoryChapter];
  if (!chapter) return;
  playStoryPicker && (playStoryPicker.hidden = true);
  playStoryView.hidden = false;
  if (playStoryTitle) playStoryTitle.textContent = localizedStory.character + ' · ' + localizedStory.game;
  if (playStorySubtitle) playStorySubtitle.textContent = localizedStory.subtitle + translate(' — told by {name}', appLanguage, {
    name: getStorytellerName(currentFriendId ?? 'npc_fable')
  });
  playStoryChapterProgress.textContent = translate('Part {part} / {total} · {completed} / {collected} collected', appLanguage, {
    part: activeStoryChapter + 1,
    total: localizedStory.chapters.length,
    completed: storybookProgress.completedStoryIds.length,
    collected: CROSS_GAME_STORIES.length
  });
  playStoryChapterTitle.textContent = chapter.title;
  playStoryText.textContent = chapter.text;
  playStoryPrevious.disabled = activeStoryChapter === 0;
  playStoryNext.hidden = activeStoryFinished;
  playStoryNext.textContent = translate(activeStoryChapter === activeStory.chapters.length - 1 ? 'Finish this tale' : 'Next part', appLanguage);
  if (playStoryChoices) playStoryChoices.hidden = true;
  if (playStoryAnother) playStoryAnother.hidden = true;
  if (playStoryResponse) playStoryResponse.textContent = '';
  if (playStorySource) {
    playStorySource.href = activeStory.sourceUrl;
    playStorySource.textContent = translate('Lore reference: {label}', appLanguage, { label: localizedStory.sourceLabel });
  }
  if (playStoryLanguageNote) playStoryLanguageNote.hidden = true;
}

function finishCurrentStory(): void {
  if (!activeStory || activeStoryFinished) return;
  activeStoryFinished = true;
  activeStoryChoice = null;
  persistStorybookProgress(completeStory(storybookProgress, activeStory.id));
  const localizedStory = getLocalizedStory(activeStory, appLanguage);
  if (playStoryNext) playStoryNext.hidden = true;
  if (playStoryChoices) playStoryChoices.hidden = false;
  if (playStoryQuestion) playStoryQuestion.textContent = localizedStory.question;
  const choiceButtons = document.querySelectorAll<HTMLButtonElement>('[data-story-choice]');
  choiceButtons.forEach((button, index) => {
    const choice = localizedStory.choices[index as 0 | 1];
    button.textContent = choice?.label ?? '';
    button.hidden = !choice;
    button.disabled = false;
  });
  if (playStoryPrevious) playStoryPrevious.disabled = true;
  if (playStoryAnother) playStoryAnother.hidden = true;
}

populateStoryGames();
updateStorybookCount();

playStoryGameSelect?.addEventListener('change', populateStoryCharacters);
playStoryCharacterSelect?.addEventListener('change', updateStoryDescription);
playStoryOpen?.addEventListener('click', () => {
  if (playStoryPicker) playStoryPicker.hidden = false;
  if (playStoryView) playStoryView.hidden = true;
  populateStoryCharacters();
});
playStoryCancel?.addEventListener('click', () => {
  if (playStoryPicker) playStoryPicker.hidden = true;
});
playStoryBegin?.addEventListener('click', () => {
  const story = playStoryCharacterSelect ? getStoryById(playStoryCharacterSelect.value) : undefined;
  if (!story) return;
  activeStory = story;
  activeStoryChapter = 0;
  activeStoryFinished = false;
  activeStoryChoice = null;
  renderStoryChapter();
});
playStorySurprise?.addEventListener('click', () => {
  if (!CROSS_GAME_STORIES.length) return;
  const index = Math.floor(Math.random() * CROSS_GAME_STORIES.length);
  activeStory = CROSS_GAME_STORIES[index] ?? null;
  if (!activeStory) return;
  activeStoryChapter = 0;
  activeStoryFinished = false;
  activeStoryChoice = null;
  renderStoryChapter();
});
playStoryPrevious?.addEventListener('click', () => {
  if (!activeStory || activeStoryFinished || activeStoryChapter <= 0) return;
  activeStoryChapter -= 1;
  renderStoryChapter();
});
playStoryNext?.addEventListener('click', () => {
  if (!activeStory) return;
  if (activeStoryChapter >= activeStory.chapters.length - 1) {
    finishCurrentStory();
    return;
  }
  activeStoryChapter += 1;
  renderStoryChapter();
});
document.querySelectorAll<HTMLButtonElement>('[data-story-choice]').forEach((button) => {
  button.addEventListener('click', () => {
    if (!activeStory || !playStoryResponse || !playStoryAnother) return;
    const choiceIndex = Number(button.dataset.storyChoice);
    if (choiceIndex !== 0 && choiceIndex !== 1) return;
    activeStoryChoice = choiceIndex;
    const localizedStory = getLocalizedStory(activeStory, appLanguage);
    playStoryResponse.textContent = localizedStory.choices[choiceIndex].response;
    document.querySelectorAll<HTMLButtonElement>('[data-story-choice]').forEach((choice) => {
      choice.disabled = true;
    });
    playStoryAnother.hidden = false;
  });
});
playStoryClose?.addEventListener('click', () => {
  if (playStoryView) playStoryView.hidden = true;
});

playStoryAnother?.addEventListener('click', () => {
  activeStory = null;
  activeStoryFinished = false;
  if (playStoryView) playStoryView.hidden = true;
  if (playStoryPicker) playStoryPicker.hidden = false;
  populateStoryCharacters();
});

function refreshPlayerName(): void {
  const profile = readPlayerProfile();
  if (playerNameButton) playerNameButton.textContent = translate('Player: {name}', appLanguage, { name: profile.displayName });
  if (playPlayerName) playPlayerName.textContent = translate('Playing as {name}', appLanguage, { name: profile.displayName });
}
refreshPlayerName();

playerNameButton?.addEventListener('click', () => {
  const current = readPlayerProfile();
  const requested = window.prompt('Player name (1–24 characters)', current.displayName);
  if (requested === null) return;
  try {
    const updated = withPlayerDisplayName(current, requested);
    writePlayerProfile(updated);
    refreshPlayerName();
    dispatch('astrix:play-profile-state', { displayName: updated.displayName });
  } catch (error) {
    setStatus(error instanceof Error ? error.message : 'Player name could not be saved.');
  }
});


playModeButton?.addEventListener('click', () => {
  const active = document.documentElement.dataset.playMode === 'true';
  dispatch(active ? 'astrix:play-exit' : 'astrix:play-start', true);
});

multiverseLobbyButton?.addEventListener('click', () => {
  dispatch('astrix:lobby-start', true);
});

playFriendQuestButton?.addEventListener('click', () => {
  if (!currentFriendId) return;
  const active = friendAdventureState.activeQuest;
  const quest = getFriendQuest(currentFriendId);
  if (!quest) return;
  const result = active?.friendId === currentFriendId && active.progress >= quest.goal
    ? turnInFriendQuest(friendAdventureState, currentFriendId)
    : startFriendQuest(friendAdventureState, currentFriendId);
  if (result.changed && persistFriendAdventureState(result.state)) showAdventureMessage(result.message);
  else showAdventureMessage(result.message);
});

playFriendGiftButton?.addEventListener('click', () => {
  if (!currentFriendId || !playFriendGiftSelect) return;
  if (isOnlineAccountConfigured()) {
    void performOnlineFriendSocialAction(currentFriendId, { type: 'gift', giftId: playFriendGiftSelect.value });
    return;
  }
  const result = giveFriendGift(friendAdventureState, currentFriendId, playFriendGiftSelect.value, currentTownDate());
  if (result.changed && persistFriendAdventureState(result.state)) showAdventureMessage(result.message);
  else showAdventureMessage(result.message);
});

for (const button of document.querySelectorAll<HTMLButtonElement>('[data-friend-reply]')) {
  button.addEventListener('click', () => {
    if (!currentFriendId) return;
    const reply = button.dataset.friendReply as FriendReplyId | undefined;
    if (!reply) return;
    if (isOnlineAccountConfigured()) {
      void performOnlineFriendSocialAction(currentFriendId, { type: 'reply', replyId: reply });
      return;
    }
    const result = chooseFriendReply(friendAdventureState, currentFriendId, reply, currentTownDate());
    if (result.changed && persistFriendAdventureState(result.state)) showAdventureMessage(result.message);
    else showAdventureMessage(result.message);
  });
}

playEmotionToggle?.addEventListener('click', () => {
  if (!playEmotionOptions) return;
  const opening = playEmotionOptions.hidden;
  playEmotionOptions.hidden = !opening;
  playEmotionToggle.setAttribute('aria-expanded',String(opening));
});

for (const button of document.querySelectorAll<HTMLButtonElement>('[data-play-emotion]')) {
  button.addEventListener('click', () => {
    const emotion = button.dataset.playEmotion;
    if (emotion && ['neutral','happy','excited','sad','surprised','angry','curious','sleepy'].includes(emotion)) {
      dispatch('astrix:play-emotion',emotion);
      if (playEmotionOptions) playEmotionOptions.hidden = true;
      playEmotionToggle?.setAttribute('aria-expanded','false');
    }
  });
}

for (const button of document.querySelectorAll<HTMLButtonElement>('[data-npc-interaction]')) {
  button.addEventListener('click', () => {
    const action = button.dataset.npcInteraction;
    if (action && ['wave','high-five','hug','dance','compliment','details','picnic','stargazing','sit-together','work-together','joke','story','group-picnic','group-stargazing','group-photo','group-stroll','group-tea-date','group-dance'].includes(action)) {
      dispatch('astrix:play-npc-interaction',action);
    }
  });
}

for (const button of document.querySelectorAll<HTMLButtonElement>('[data-play-emote]')) {
  button.addEventListener('click', () => {
    const emote = button.dataset.playEmote;
    if (emote === 'wave' || emote === 'heart' || emote === 'dance' || emote === 'cheer') {
      dispatch('astrix:play-emote', emote);
      lobbyPresenceClient?.sendEmote(emote);
    }
  });
}

for (const button of document.querySelectorAll<HTMLButtonElement>('[data-play-move]')) {
  let suppressSyntheticClick = false;
  let pointerUpReceived = false;
  const direction = button.dataset.playMove;
  if (direction !== 'up' && direction !== 'down' && direction !== 'left' && direction !== 'right') continue;
  button.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    // A physical press moves immediately. Keep its follow-up click suppressed
    // until click itself arrives; releasing pointer capture can fire
    // lostpointercapture before click and must not consume this guard.
    suppressSyntheticClick = true;
    pointerUpReceived = false;
    try { button.setPointerCapture(event.pointerId); } catch { /* Pointer capture is optional. */ }
    dispatch('astrix:play-move-start', direction);
  });
  const stop = (event: PointerEvent) => {
    event.preventDefault();
    if (event.type === 'pointerup') {
      pointerUpReceived = true;
    } else if (event.type === 'pointercancel') {
      suppressSyntheticClick = false;
      pointerUpReceived = false;
    } else if (event.type === 'lostpointercapture' && !pointerUpReceived) {
      suppressSyntheticClick = false;
    }
    dispatch('astrix:play-move-stop', direction);
  };
  button.addEventListener('pointerup', stop);
  button.addEventListener('pointercancel', stop);
  button.addEventListener('lostpointercapture', stop);
  button.addEventListener('click', (event) => {
    if (suppressSyntheticClick && event.detail > 0) {
      suppressSyntheticClick = false;
      pointerUpReceived = false;
      return;
    }
    suppressSyntheticClick = false;
    pointerUpReceived = false;
    dispatch('astrix:play-move', direction);
  });
}
document.querySelector<HTMLButtonElement>('#play-interact-button')?.addEventListener('click', () => {
  dispatch('astrix:play-interact', true);
});

window.addEventListener('astrix:play-state', (event) => {
  const active = Boolean((event as CustomEvent<{ active: boolean }>).detail?.active);
  if (cityPreviewRequested) {
    if (active) document.documentElement.dataset.previewMode = 'city';
    else delete document.documentElement.dataset.previewMode;
  }
  document.documentElement.dataset.playMode = String(active);
  if (playNexusRealmOpen) playNexusRealmOpen.hidden = !active;
  if (playModeButton) playModeButton.textContent = active ? 'Back to Build' : 'Play';
  if (playHud) playHud.hidden = !active;
  if (active) refreshGameCanvasAfterLayout();
  dispatch('astrix:play-map-request', {
    open: active && Boolean(playMinimapPanel && !playMinimapPanel.hidden)
  });
  if (!active) {
    if (playEstatePanel) playEstatePanel.hidden = true;
    if (playCityEconomyPanel) playCityEconomyPanel.hidden = true;
    if (playNearbyPrompt) playNearbyPrompt.hidden = true;
    if (playOwnerWidget) playOwnerWidget.hidden = true;
    if (playOwnerPanel) playOwnerPanel.hidden = true;
    currentEstatePlotId = null;
    currentCityEconomy = null;
  }
  if (active && playStatus) {
    playStatus.textContent = 'Explore your world · WASD / arrows to move · E to interact';
    lastPlayPosition = null;
  }
  if (!active) {
    currentFriendId = null;
    if (playAtmosphereOverlay) playAtmosphereOverlay.hidden = true;
    lastPlayPosition = null;
    if (playDialogue) playDialogue.hidden = true;
    if (playNpcChat) playNpcChat.hidden = true;
    if (playStoryEntry) playStoryEntry.hidden = true;
    if (playStoryPicker) playStoryPicker.hidden = true;
    if (playStoryView) playStoryView.hidden = true;
  }
});
window.addEventListener('astrix:lobby-open-storybook', () => {
  if (playStoryPicker) playStoryPicker.hidden = false;
  if (playStoryView) playStoryView.hidden = true;
  populateStoryCharacters();
});

window.addEventListener('astrix:lobby-gateway', (event) => {
  const detail = (event as CustomEvent<{ id: string; title: string; subtitle: string; destinationReady: boolean }>).detail;
  if (!detail || !playStatus) return;
  const language = appLanguage;
  const localizedSubtitle=translateNexusGatewaySubtitle(detail.id,detail.subtitle,language);
  if (detail.id === 'voice') {
    if (playVoiceSection) {
      playVoiceSection.hidden = false;
      if (playVoiceSection instanceof HTMLDetailsElement) playVoiceSection.open = true;
      playVoiceSection.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
    const message = voiceClient
      ? translate('Voice Plaza is ready. Tap Join voice to connect to other players in this room.', language)
      : translate('Voice is not configured yet.', language);
    playStatus.textContent = detail.title + ' · ' + localizedSubtitle + ' ' + message;
    setVoiceStatus(voiceClient
      ? translate('Voice Plaza is ready. Tap Join voice to connect to other players in this room.', language)
      : translate('Voice is not configured yet.', language), voiceClient ? 'idle' : 'error');
    return;
  }
  const message = detail.destinationReady
    ? detail.id==='storybook'
      ? translate('This Storybook entrance is a local preview. Shared multiplayer travel is not connected yet.', language)
      : translateNexusCityCopy('This local ASTRIX world preview is playable offline. Shared multiplayer travel is not connected yet.',language)
    : translate('Gateway preview only. This destination world is not connected yet.', language);
  playStatus.textContent = detail.title + ' · ' + localizedSubtitle + ' ' + message;
});

window.addEventListener('astrix:play-atmosphere', (event) => {
  const atmosphere = (event as CustomEvent<{ dayPart: string; weather: string; season: string; icon: string; label: string; dayLabel: string; weatherLabel: string; seasonLabel: string; worldId?: string }>).detail;
  if (!atmosphere) return;
  if (atmosphere.worldId) currentWorldId = atmosphere.worldId;
  currentAtmosphere = atmosphere;
  refreshWorldAtmosphereLabel();
  if (playAtmosphereOverlay) {
    playAtmosphereOverlay.hidden = false;
    playAtmosphereOverlay.dataset.time = atmosphere.dayPart;
    playAtmosphereOverlay.dataset.weather = atmosphere.weather;
    playAtmosphereOverlay.dataset.season = atmosphere.season;
  }
});

window.addEventListener('astrix:play-profile-state', (event) => {
  const detail = (event as CustomEvent<{ displayName: string; characterName?: string | null }>).detail;
  if (detail?.displayName) {
    if (playerNameButton) playerNameButton.textContent = translate('Player: {name}', appLanguage, { name: detail.displayName });
    if (playPlayerName) playPlayerName.textContent = translate('Playing as {name}', appLanguage, {
      name: detail.characterName ?? detail.displayName
    });
  }
});
window.addEventListener('astrix:play-avatar-state', (event) => {
  const detail = (event as CustomEvent<{ loaded: boolean; selected: boolean }>).detail;
  document.documentElement.dataset.avatarLoaded = String(Boolean(detail?.loaded));
  document.documentElement.dataset.avatarSelected = String(Boolean(detail?.selected));
});
window.addEventListener('astrix:play-map', (event) => {
  const detail = (event as CustomEvent<{
    width: number; height: number; tiles: string[][];
    decorations: Array<{ type: string; x: number; y: number }>;
    player: { x: number; y: number };
  }>).detail;
  if (!detail || !Number.isInteger(detail.width) || !Number.isInteger(detail.height) ||
      detail.width < 1 || detail.height < 1 || !Array.isArray(detail.tiles) ||
      !Array.isArray(detail.decorations) || !detail.player) return;
  latestMiniMap = detail;
  if (playMinimapPanel && !playMinimapPanel.hidden) renderMiniMap();
});

function renderCityEconomyPanel(message?:string):void{
  if(!playCityEconomyPanel||!currentCityEconomy)return;
  const save=readPlayerSave(window.localStorage);
  const economyNow = latestWorldClockEconomySource === 'simulation' && latestWorldClockMs !== null
    ? new Date(latestWorldClockMs)
    : new Date();
  const offers=getNexusCityEconomyOffers(
    currentCityEconomy.buildingId,currentCityEconomy.interactionId,
    save.inventory,save.estate.coins,appLanguage,economyNow,save.farm,save.worldSystems.skillProgress
  );
  if(playCityEconomyTitle)playCityEconomyTitle.textContent=currentCityEconomy.title;
  if(playCityEconomySubtitle)playCityEconomySubtitle.textContent=currentCityEconomy.interactionTitle;
  if(playCityEconomyCoins)playCityEconomyCoins.textContent=save.estate.coins.toLocaleString();
  if(playCityEconomyStatus)playCityEconomyStatus.textContent=message??translateNexusCityCopy('Choose a town service.',appLanguage);
  if(!playCityEconomyOptions)return;
  playCityEconomyOptions.replaceChildren();
  if(offers.length===0){
    const empty=document.createElement('p');
    empty.className='play-city-economy-empty';
    empty.textContent=translateNexusCityCopy('There are no services at this station.',appLanguage);
    playCityEconomyOptions.append(empty);
    return;
  }
  for(const offer of offers){
    const card=document.createElement('article');
    card.className='play-city-economy-option';
    const button=document.createElement('button');
    button.type='button';
    button.textContent=offer.label;
    button.disabled=!offer.enabled;
    button.addEventListener('click',()=>{
      if(button.disabled)return;
      button.disabled=true;
      if(playCityEconomyStatus)playCityEconomyStatus.textContent=translateNexusCityCopy('Processing town service…',appLanguage);
      dispatch('astrix:estate-action',offer.action);
    });
    const description=document.createElement('small');
    description.textContent=offer.description;
    card.append(button,description);
    playCityEconomyOptions.append(card);
  }
}

playCityEconomyClose?.addEventListener('click',()=>{
  currentCityEconomy=null;
  if(playCityEconomyPanel)playCityEconomyPanel.hidden=true;
});

window.addEventListener('astrix:city-economy-open',(event)=>{
  const detail=(event as CustomEvent<{
    buildingId:string;interactionId:string;title:string;interactionTitle:string
  }>).detail;
  if(!detail||typeof detail.buildingId!=='string'||typeof detail.interactionId!=='string'||
     typeof detail.title!=='string'||typeof detail.interactionTitle!=='string')return;
  currentCityEconomy={...detail};
  currentEstatePlotId=null;
  if(playEstatePanel)playEstatePanel.hidden=true;
  if(playCityEconomyPanel)playCityEconomyPanel.hidden=false;
  renderCityEconomyPanel();
});

window.addEventListener('astrix:city-economy-result',(event)=>{
  const detail=(event as CustomEvent<{
    ok:boolean;message:string;buildingId:string;interactionId:string;inventory?:InventoryState
  }>).detail;
  if(!detail)return;
  if(detail.inventory){
    inventoryState=detail.inventory;
    renderInventory();
  }
  if(currentCityEconomy&&currentCityEconomy.buildingId===detail.buildingId&&
     currentCityEconomy.interactionId===detail.interactionId){
    renderCityEconomyPanel(detail.message);
  }
});

window.addEventListener('astrix:estate-open', (event) => {
  const detail = (event as CustomEvent<{ plotId?: string; plot?: { size?: string } }>).detail;
  if (!detail?.plotId || !ESTATE_PLOTS.some((plot) => plot.id === detail.plotId)) return;
  currentEstatePlotId = detail.plotId;
  currentCityEconomy = null;
  if (playCityEconomyPanel) playCityEconomyPanel.hidden = true;
  if (playEstatePanel) playEstatePanel.hidden = false;
  renderEstatePanel();
});

window.addEventListener('astrix:estate-result', (event) => {
  const detail = (event as CustomEvent<{ ok: boolean; message: string; plotId?: string }>).detail;
  if (detail?.plotId && ESTATE_PLOTS.some((plot) => plot.id === detail.plotId)) {
    currentEstatePlotId = detail.plotId;
  }
  if (currentEstatePlotId && playEstatePanel) playEstatePanel.hidden = false;
  renderEstatePanel(detail?.message);
});

window.addEventListener('astrix:play-nearby', (event) => {
  const detail = (event as CustomEvent<{ name: string; action: string; key?: string; isNpc?: boolean } | null>).detail;
  if (!playNearbyPrompt) return;
  playNearbyPrompt.hidden = !detail;
  if (playNpcActions) playNpcActions.hidden = !detail?.isNpc;
  if (detail) {
    if (playNearbyKey) playNearbyKey.textContent = detail.key ?? 'E';
    if (playNearbyAction) playNearbyAction.textContent = detail.action;
    if (playNearbyName) playNearbyName.textContent = detail.name;
  }
});

window.addEventListener('astrix:play-owner-state', (event) => {
  const detail = (event as CustomEvent<{ role?: string; isOwner?: boolean; capabilities?: string[] }>).detail;
  if (!detail || detail.role !== 'owner' || detail.isOwner !== true) return;
  if (playOwnerWidget) playOwnerWidget.hidden = false;
  if (playOwnerCapabilities) playOwnerCapabilities.textContent = (detail.capabilities ?? []).map((capability) =>
    capability.replaceAll('_', ' ')
  ).join(' · ');
});

window.addEventListener('astrix:play-position', (event) => {
  const detail = (event as CustomEvent<{ x: number; y: number }>).detail;
  if (!detail || !Number.isInteger(detail.x) || !Number.isInteger(detail.y)) return;
  lastLobbyPosition = { x: detail.x, y: detail.y };
  lobbyPresenceClient?.updatePosition(detail.x, detail.y);
  if (playPosition) playPosition.textContent = 'Position ' + (detail.x + 1) + ', ' + (detail.y + 1);
  if (lastPlayPosition) {
    const distance = Math.abs(detail.x - lastPlayPosition.x) + Math.abs(detail.y - lastPlayPosition.y);
    if (distance === 1) applyQuestProgress('walk');
  }
  lastPlayPosition = { x: detail.x, y: detail.y };
});
window.addEventListener('astrix:play-interaction', (event) => {
  const detail = (event as CustomEvent<{
    message?: string;
    speaker?: string;
    role?: string;
    lineNumber?: number;
    lineCount?: number;
    type?: string;
    id?: string;
    worldId?: string;
    friendId?: string;
    hangoutKind?: string;
  }>).detail;
  if (playStatus && detail?.message) {
    playStatus.textContent = detail.speaker ? detail.speaker + ': ' + detail.message : detail.message;
  }
  if (detail?.id && detail.worldId &&
      (detail.type === 'tree' || detail.type === 'flower' || detail.type === 'house')) {
    const gathered = collectWorldObject(inventoryState, detail.worldId, detail.id, detail.type);
    const copy = getInventoryUiCopy(appLanguage);
    if (gathered.status === 'collected') {
      if (persistInventoryState(gathered.inventory)) {
        const summary = gathered.drops.map((drop) =>
          getInventoryItemCopy(drop.itemId, appLanguage).name + ' ×' + drop.amount
        ).join(' · ');
        if (playStatus) playStatus.textContent = copy.collected(summary) + (detail.message ? ' · ' + detail.message : '');
        // Resource pickup still feeds the Daily Board; World Life discovery
        // rewards now come only from the server-authorized town-gather path.
        dispatch('astrix:daily-activity-action', {
          activityIds: ['gather-materials'],
          targetId: detail.id,
          actionId: 'collect:' + detail.id
        });
      }
    } else if (gathered.status === 'already-collected') {
      if (playStatus) playStatus.textContent = copy.alreadyCollected + (detail.message ? ' · ' + detail.message : '');
    } else if (gathered.status === 'bag-full') {
      if (playStatus) playStatus.textContent = copy.bagFull + (detail.message ? ' · ' + detail.message : '');
    }
  }
  if (playDialogue) playDialogue.hidden = !detail?.speaker;
  if (detail?.speaker) {
    if (playDialogueSpeaker) playDialogueSpeaker.textContent = detail.speaker;
    if (playDialogueRole) playDialogueRole.textContent = detail.role ?? 'Friend';
    if (playDialogueLine) playDialogueLine.textContent = detail.message ?? '';
    if (playDialogueProgress) playDialogueProgress.textContent = (detail.lineNumber ?? 1) + ' / ' + (detail.lineCount ?? 3) + ' · Press E to continue';
    const friendId = detail.friendId ?? (detail.type === 'npc' ? 'npc_mira' : detail.type);
    currentFriendId = friendId && getFriendProfile(friendId) ? friendId : null;
    const isStoryteller = Boolean(currentFriendId && canTellStories(currentFriendId));
    if (playStoryEntry) playStoryEntry.hidden = !isStoryteller;
    if (playStoryPicker) playStoryPicker.hidden = true;
    if (playStoryView) playStoryView.hidden = true;
    if (isStoryteller && playStorybookCount) updateStorybookCount();
    if (currentFriendId) {
      const latestSave = readPlayerSave(window.localStorage);
      npcChatSave = latestSave.npcChat;
      friendAdventureState = latestSave.friendAdventure;
      reconcileResidentBond(currentFriendId);
      applyQuestProgress('friend', currentFriendId);
      if (detail.hangoutKind) applyQuestProgress('hangout', currentFriendId);
      renderFriendAdventure(currentFriendId);
      renderNpcChat(currentFriendId);
    } else if (playNpcChat) {
      playNpcChat.hidden = true;
    }
  } else {
    currentFriendId = null;
    if (playNpcChat) playNpcChat.hidden = true;
    if (playStoryEntry) playStoryEntry.hidden = true;
    if (playStoryPicker) playStoryPicker.hidden = true;
    if (playStoryView) playStoryView.hidden = true;
    if ((detail?.type === 'tree' || detail?.type === 'flower' || detail?.type === 'house') && detail.id) {
      const targetId = detail.worldId ? detail.worldId + ':' + detail.id : detail.id;
      applyQuestProgress(detail.type, targetId);
    }
  }
});

const toolButtons = document.querySelectorAll<HTMLButtonElement>('[data-tool]');
for (const button of toolButtons) {
  button.addEventListener('click', () => {
    const tool = button.dataset.tool as EditorTool;
    setPressed(toolButtons, button, 'tool-button-active');
    dispatch('astrix:tool-change', tool);
  });
}

const assetButtons = document.querySelectorAll<HTMLButtonElement>('[data-asset-kind]');
for (const button of assetButtons) {
  button.addEventListener('click', () => {
    const kind = button.dataset.assetKind;
    const id = button.dataset.assetId;
    if (!id || (kind !== 'tile' && kind !== 'decoration')) return;
    setPressed(assetButtons, button, 'asset-card-active');
    dispatch('astrix:asset-change', { kind, id } as EditorAsset);
  });
}

const categoryButtons = document.querySelectorAll<HTMLButtonElement>('[data-category]');
const friendSearchWrap = document.querySelector<HTMLLabelElement>('#friend-search-wrap');
const friendSearch = document.querySelector<HTMLInputElement>('#friend-search');
const assetGrid = document.querySelector<HTMLDivElement>('#asset-grid');
const assetCatalog = {
  terrain: [
    { kind: 'tile', id: 'grass', label: 'Grass', preview: 'preview-grass' },
    { kind: 'tile', id: 'water', label: 'Water', preview: 'preview-water' },
    { kind: 'tile', id: 'stone', label: 'Stone', preview: 'preview-stone' },
    { kind: 'tile', id: 'sand', label: 'Sand', preview: 'preview-sand' }
  ],
  nature: [
    { kind: 'decoration', id: 'tree', label: 'Tree', preview: 'preview-tree' },
    { kind: 'decoration', id: 'flower', label: 'Flower', preview: 'preview-flower' },
    { kind: 'decoration', id: 'npc', label: 'Mira · Classic NPC', preview: 'preview-npc' }
  ],
  characters: [
    { kind: 'decoration', id: 'npc_mira', label: 'Mira · Guide', preview: 'preview-mira' },
    { kind: 'decoration', id: 'npc_pip', label: 'Pip · Tinkerer', preview: 'preview-pip' },
    { kind: 'decoration', id: 'npc_mochi', label: 'Mochi · Baker', preview: 'preview-mochi' },
    { kind: 'decoration', id: 'npc_lumi', label: 'Lumi · Stargazer', preview: 'preview-lumi' },
    { kind: 'decoration', id: 'npc_fern', label: 'Fern · Gardener', preview: 'preview-fern' },
    { kind: 'decoration', id: 'npc_bram', label: 'Bram · Helper', preview: 'preview-bram' },
    { kind: 'decoration', id: 'npc_nori', label: 'Nori · River courier', preview: 'preview-nori' },
    { kind: 'decoration', id: 'npc_tofu', label: 'Tofu · Cloud dreamer', preview: 'preview-tofu' },
    { kind: 'decoration', id: 'npc_kiko', label: 'Kiko · Fox scout', preview: 'preview-kiko' },
    { kind: 'decoration', id: 'npc_puddle', label: 'Puddle · Pond pal', preview: 'preview-puddle' },
    { kind: 'decoration', id: 'npc_wisp', label: 'Wisp · Night light', preview: 'preview-wisp' },
    { kind: 'decoration', id: 'npc_sunny', label: 'Sunny · Gardener', preview: 'preview-sunny' },
    { kind: 'decoration', id: 'npc_biscuit', label: 'Biscuit · The sleepy café pup', preview: 'preview-friend preview-npc_biscuit' },
    { kind: 'decoration', id: 'npc_pebble', label: 'Pebble · The pocket-sized geologist', preview: 'preview-friend preview-npc_pebble' },
    { kind: 'decoration', id: 'npc_berry', label: 'Berry · The berry picker', preview: 'preview-friend preview-npc_berry' },
    { kind: 'decoration', id: 'npc_clover', label: 'Clover · The lucky wanderer', preview: 'preview-friend preview-npc_clover' },
    { kind: 'decoration', id: 'npc_miso', label: 'Miso · The noodle chef', preview: 'preview-friend preview-npc_miso' },
    { kind: 'decoration', id: 'npc_button', label: 'Button · The tiny tailor', preview: 'preview-friend preview-npc_button' },
    { kind: 'decoration', id: 'npc_sprout', label: 'Sprout · The seedling sprite', preview: 'preview-friend preview-npc_sprout' },
    { kind: 'decoration', id: 'npc_bubbles', label: 'Bubbles · The bath-time inventor', preview: 'preview-friend preview-npc_bubbles' },
    { kind: 'decoration', id: 'npc_comet', label: 'Comet · The sky messenger', preview: 'preview-friend preview-npc_comet' },
    { kind: 'decoration', id: 'npc_maple', label: 'Maple · The autumn storyteller', preview: 'preview-friend preview-npc_maple' },
    { kind: 'decoration', id: 'npc_cocoa', label: 'Cocoa · The hot chocolate maker', preview: 'preview-friend preview-npc_cocoa' },
    { kind: 'decoration', id: 'npc_daisy', label: 'Daisy · The flower musician', preview: 'preview-friend preview-npc_daisy' },
    { kind: 'decoration', id: 'npc_socks', label: 'Socks · The wandering cat', preview: 'preview-friend preview-npc_socks' },
    { kind: 'decoration', id: 'npc_marsh', label: 'Marsh · The marshmallow maker', preview: 'preview-friend preview-npc_marsh' },
    { kind: 'decoration', id: 'npc_tinsel', label: 'Tinsel · The festival decorator', preview: 'preview-friend preview-npc_tinsel' },
    { kind: 'decoration', id: 'npc_ginger', label: 'Ginger · The gingerbread builder', preview: 'preview-friend preview-npc_ginger' },
    { kind: 'decoration', id: 'npc_peko', label: 'Peko · The tiny bird watcher', preview: 'preview-friend preview-npc_peko' },
    { kind: 'decoration', id: 'npc_soda', label: 'Soda · The fizzy drink mixer', preview: 'preview-friend preview-npc_soda' },
    { kind: 'decoration', id: 'npc_lilac', label: 'Lilac · The dream gardener', preview: 'preview-friend preview-npc_lilac' },
    { kind: 'decoration', id: 'npc_oreo', label: 'Oreo · The midnight baker', preview: 'preview-friend preview-npc_oreo' },
    { kind: 'decoration', id: 'npc_moonie', label: 'Moonie · The moon rabbit', preview: 'preview-friend preview-npc_moonie' },
    { kind: 'decoration', id: 'npc_rusty', label: 'Rusty · The clockwork mechanic', preview: 'preview-friend preview-npc_rusty' },
    { kind: 'decoration', id: 'npc_poppy', label: 'Poppy · The cheerful mail carrier', preview: 'preview-friend preview-npc_poppy' },
    { kind: 'decoration', id: 'npc_sprinkles', label: 'Sprinkles · The party planner', preview: 'preview-friend preview-npc_sprinkles' },
    { kind: 'decoration', id: 'npc_kiwi', label: 'Kiwi · The forest fruit fan', preview: 'preview-friend preview-npc_kiwi' },
    { kind: 'decoration', id: 'npc_snowdrop', label: 'Snowdrop · The winter explorer', preview: 'preview-friend preview-npc_snowdrop' },
    { kind: 'decoration', id: 'npc_taffy', label: 'Taffy · The candy artist', preview: 'preview-friend preview-npc_taffy' },
    { kind: 'decoration', id: 'npc_rocket', label: 'Rocket · The backyard astronaut', preview: 'preview-friend preview-npc_rocket' },
    { kind: 'decoration', id: 'npc_mint', label: 'Mint · The tea shop helper', preview: 'preview-friend preview-npc_mint' },
    { kind: 'decoration', id: 'npc_doodle', label: 'Doodle · The sketchbook artist', preview: 'preview-friend preview-npc_doodle' },
    { kind: 'decoration', id: 'npc_pancake', label: 'Pancake · The breakfast champion', preview: 'preview-friend preview-npc_pancake' },
    { kind: 'decoration', id: 'npc_ripple', label: 'Ripple · The pond researcher', preview: 'preview-friend preview-npc_ripple' },
    { kind: 'decoration', id: 'npc_fable', label: 'Fable · The travelling librarian', preview: 'preview-friend preview-npc_fable' },
    { kind: 'decoration', id: 'npc_coral', label: 'Coral · The reef keeper', preview: 'preview-friend preview-npc_coral' },
    { kind: 'decoration', id: 'npc_waffle', label: 'Waffle · The breakfast cart owner', preview: 'preview-friend preview-npc_waffle' },
    { kind: 'decoration', id: 'npc_finch', label: 'Finch · The little bird courier', preview: 'preview-friend preview-npc_finch' },
    { kind: 'decoration', id: 'npc_ember', label: 'Ember · The campfire keeper', preview: 'preview-friend preview-npc_ember' },
    { kind: 'decoration', id: 'npc_mallow', label: 'Mallow · The soft cloud collector', preview: 'preview-friend preview-npc_mallow' },
    { kind: 'decoration', id: 'npc_sushi', label: 'Sushi · The picnic chef', preview: 'preview-friend preview-npc_sushi' },
    { kind: 'decoration', id: 'npc_tulip', label: 'Tulip · The springtime poet', preview: 'preview-friend preview-npc_tulip' },
    { kind: 'decoration', id: 'npc_zuzu', label: 'Zuzu · The playful wind spirit', preview: 'preview-friend preview-npc_zuzu' },
    { kind: 'decoration', id: 'npc_bean', label: 'Bean · The tiny farm keeper', preview: 'preview-friend preview-npc_bean' },
    { kind: 'decoration', id: 'npc_captain', label: 'Captain · The paper boat sailor', preview: 'preview-friend preview-npc_captain' },
    { kind: 'decoration', id: 'npc_locket', label: 'Locket · The memory collector', preview: 'preview-friend preview-npc_locket' },
    { kind: 'decoration', id: 'npc_fizz', label: 'Fizz · The bubble scientist', preview: 'preview-friend preview-npc_fizz' },
    { kind: 'decoration', id: 'npc_sable', label: 'Sable · The night garden watcher', preview: 'preview-friend preview-npc_sable' },
    { kind: 'decoration', id: 'npc_momo', label: 'Momo · The red-panda postkeeper', preview: 'preview-friend preview-npc_momo' },
    { kind: 'decoration', id: 'npc_peep', label: 'Peep · The tiny chick explorer', preview: 'preview-friend preview-npc_peep' },
    { kind: 'decoration', id: 'npc_acorn', label: 'Acorn · The shy hedgehog', preview: 'preview-friend preview-npc_acorn' },
    { kind: 'decoration', id: 'npc_moth', label: 'Moth · The lantern-wing artist', preview: 'preview-friend preview-npc_moth' },
    { kind: 'decoration', id: 'npc_bloop', label: 'Bloop · The pond’s axolotl pal', preview: 'preview-friend preview-npc_bloop' },
    { kind: 'decoration', id: 'npc_kumo', label: 'Kumo · The cloud-forest tanuki', preview: 'preview-friend preview-npc_kumo' },
    { kind: 'decoration', id: 'npc_aster', label: 'Aster · The rooftop astronomer', preview: 'preview-friend preview-npc_aster' },
    { kind: 'decoration', id: 'npc_velvet', label: 'Velvet · The velvet-cloak tailor', preview: 'preview-friend preview-npc_velvet' },
    { kind: 'decoration', id: 'npc_saffron', label: 'Saffron · The spice-garden keeper', preview: 'preview-friend preview-npc_saffron' },
    { kind: 'decoration', id: 'npc_quill', label: 'Quill · The wandering cartographer', preview: 'preview-friend preview-npc_quill' },
    { kind: 'decoration', id: 'npc_iris', label: 'Iris · The glasshouse botanist', preview: 'preview-friend preview-npc_iris' },
    { kind: 'decoration', id: 'npc_orbit', label: 'Orbit · The tiny observatory mechanic', preview: 'preview-friend preview-npc_orbit' },
    { kind: 'decoration', id: 'npc_marina', label: 'Marina · The lakeside boat keeper', preview: 'preview-friend preview-npc_marina' },
    { kind: 'decoration', id: 'npc_thistle', label: 'Thistle · The forest herbalist', preview: 'preview-friend preview-npc_thistle' },
    { kind: 'decoration', id: 'npc_cinder', label: 'Cinder · The kiln and pottery artist', preview: 'preview-friend preview-npc_cinder' },
    { kind: 'decoration', id: 'npc_postmark', label: 'Postmark · The keeper of lost letters', preview: 'preview-friend preview-npc_postmark' },
    { kind: 'decoration', id: 'npc_echo', label: 'Echo · The plaza sound collector', preview: 'preview-friend preview-npc_echo' },
    { kind: 'decoration', id: 'npc_fennel', label: 'Fennel · The little bakery gardener', preview: 'preview-friend preview-npc_fennel' },
    { kind: 'decoration', id: 'npc_sol', label: 'Sol · The warm-hearted traveler', preview: 'preview-friend preview-npc_sol' },
    { kind: 'decoration', id: 'npc_mistral', label: 'Mistral · The wandering sky guide', preview: 'preview-friend preview-npc_mistral' },
    { kind: 'decoration', id: 'npc_peri', label: 'Peri · The quiet garden fae', preview: 'preview-friend preview-npc_peri' },
    { kind: 'decoration', id: 'npc_emberly', label: 'Emberly · The travelling storyteller', preview: 'preview-friend preview-npc_emberly' }
  ],
  buildings: [
    { kind: 'decoration', id: 'house', label: 'House', preview: 'preview-house' },
    { kind: 'decoration', id: 'portal', label: 'Gateway portal', preview: 'preview-portal' }
  ]
} as const;

friendSearch?.addEventListener('input', () => {
  for (const card of assetGrid?.querySelectorAll<HTMLButtonElement>('[data-asset-kind]') ?? []) {
    card.hidden = !card.textContent?.toLocaleLowerCase().includes(friendSearch.value.trim().toLocaleLowerCase());
  }
});

for (const button of categoryButtons) {
  button.addEventListener('click', () => {
    const category = button.dataset.category as keyof typeof assetCatalog;
    const items = assetCatalog[category];
    if (!items || !assetGrid) return;

    setPressed(categoryButtons, button, 'asset-tab-active');
    if (friendSearchWrap) friendSearchWrap.hidden = category !== 'characters';
    if (friendSearch) friendSearch.value = '';
    assetGrid.replaceChildren();
    for (const item of items) {
      const assetButton = document.createElement('button');
      assetButton.className = 'asset-card';
      assetButton.type = 'button';
      assetButton.dataset.assetKind = item.kind;
      assetButton.dataset.assetId = item.id;
      assetButton.setAttribute('aria-pressed', 'false');

      const preview = document.createElement('span');
      preview.className = 'asset-preview ' + item.preview;
      preview.setAttribute('aria-hidden', 'true');
      if (item.kind === 'decoration' && item.id.startsWith('npc_')) {
        const portrait = document.createElement('img');
        portrait.className = 'asset-preview-image';
        portrait.src = '/images/npc-character-sprites/' + item.id + '-production.webp';
        portrait.alt = '';
        portrait.loading = 'lazy';
        portrait.decoding = 'async';
        preview.append(portrait);
      }
      const label = document.createElement('span');
      label.textContent = item.label;
      assetButton.append(preview, label);
      assetButton.addEventListener('click', () => {
        const asset = { kind: item.kind, id: item.id } as EditorAsset;
        const currentButtons = assetGrid.querySelectorAll<HTMLButtonElement>('[data-asset-kind]');
        setPressed(currentButtons, assetButton, 'asset-card-active');
        dispatch('astrix:asset-change', asset);
      });
      assetGrid.append(assetButton);
    }

    const applyFriendFilter = (): void => {
      if (category !== 'characters' || !friendSearch) return;
      const query = friendSearch.value.trim().toLocaleLowerCase();
      for (const card of assetGrid.querySelectorAll<HTMLButtonElement>('[data-asset-kind]')) {
        card.hidden = !card.textContent?.toLocaleLowerCase().includes(query);
      }
    };
    applyFriendFilter();

    const firstAssetButton = assetGrid.querySelector<HTMLButtonElement>('[data-asset-kind]');
    const firstItem = items[0];
    if (firstAssetButton && firstItem) {
      setPressed(assetGrid.querySelectorAll<HTMLButtonElement>('[data-asset-kind]'), firstAssetButton, 'asset-card-active');
      dispatch('astrix:asset-change', { kind: firstItem.kind, id: firstItem.id } as EditorAsset);
    }
  });
}

document.querySelector<HTMLButtonElement>('#save-button')?.addEventListener('click', () => dispatch('astrix:world-save', true));

document.querySelector<HTMLButtonElement>('#create-world')?.addEventListener('click', () => dispatch('astrix:world-create', undefined));
document.querySelector<HTMLButtonElement>('#create-world-sidebar')?.addEventListener('click', () => dispatch('astrix:world-create', undefined));
document.querySelector<HTMLButtonElement>('#duplicate-world')?.addEventListener('click', () => {
  const active = document.querySelector<HTMLSelectElement>('#world-select')?.value;
  if (active) dispatch('astrix:world-duplicate', active);
});
document.querySelector<HTMLButtonElement>('#rename-world')?.addEventListener('click', () => {
  const active = document.querySelector<HTMLSelectElement>('#world-select')?.value;
  const currentName = document.querySelector<HTMLElement>('#world-name')?.textContent ?? '';
  if (!active) return;
  const requested = window.prompt('Rename this world (1–64 characters)', currentName);
  if (requested !== null) dispatch('astrix:world-rename', { id: active, name: requested });
});
document.querySelector<HTMLButtonElement>('#delete-world')?.addEventListener('click', () => {
  const active = document.querySelector<HTMLSelectElement>('#world-select')?.value;
  const currentName = document.querySelector<HTMLElement>('#world-name')?.textContent ?? 'this world';
  if (!active) return;
  if (window.confirm('Delete "' + currentName + '" from this browser? This cannot be undone.')) {
    dispatch('astrix:world-delete', active);
  }
});

document.querySelector<HTMLSelectElement>('#world-select')?.addEventListener('change', (event) => {
  const select = event.currentTarget as HTMLSelectElement;
  dispatch('astrix:world-select', select.value);
});

document.querySelectorAll<HTMLButtonElement>('[data-object-action]').forEach((button) => {
  button.addEventListener('click', () => {
    const action = button.dataset.objectAction;
    if (action) dispatch('astrix:object-action', action);
  });
});
document.querySelector<HTMLButtonElement>('#export-button')?.addEventListener('click', () => dispatch('astrix:world-export', true));
document.querySelector<HTMLButtonElement>('#workspace-export-button')?.addEventListener('click', () => dispatch('astrix:workspace-export', true));
document.querySelector<HTMLButtonElement>('#undo-button')?.addEventListener('click', () => dispatch('astrix:world-undo', true));
document.querySelector<HTMLButtonElement>('#redo-button')?.addEventListener('click', () => dispatch('astrix:world-redo', true));

const importInput = document.querySelector<HTMLInputElement>('#import-file');
document.querySelector<HTMLButtonElement>('#import-button')?.addEventListener('click', () => importInput?.click());
importInput?.addEventListener('change', async () => {
  const file = importInput.files?.[0];
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) {
    setStatus('Import rejected: JSON file must be 5 MB or smaller.');
    importInput.value = '';
    return;
  }
  try {
    dispatch('astrix:world-import', await file.text());
  } catch {
    setStatus('Could not read the selected file.');
  } finally {
    importInput.value = '';
  }
});

const characterUploadButton = document.querySelector<HTMLButtonElement>('#character-upload-button');
const characterImageInput = document.querySelector<HTMLInputElement>('#character-image-file');
const characterImageGrid = document.querySelector<HTMLDivElement>('#character-image-grid');
const characterImageStatus = document.querySelector<HTMLElement>('#character-image-status');
const characterImageCount = document.querySelector<HTMLElement>('#character-image-count');
const characterCloudRefreshButton = document.querySelector<HTMLButtonElement>('#character-cloud-refresh');
const characterCloudSelect = document.querySelector<HTMLSelectElement>('#character-cloud-select');
const characterCloudDownloadButton = document.querySelector<HTMLButtonElement>('#character-cloud-download');
const characterCloudDeleteButton = document.querySelector<HTMLButtonElement>('#character-cloud-delete');
const characterCloudStatus = document.querySelector<HTMLElement>('#character-cloud-status');
const characterImageObjectUrls = new Set<string>();
let characterCloudAssets: PlayerCloudAsset[] = [];

function setCharacterCloudStatus(message: string, isError = false): void {
  if (!characterCloudStatus) return;
  characterCloudStatus.textContent = message;
  characterCloudStatus.dataset.state = isError ? 'error' : 'ready';
}

function selectedCloudAssetId(): string {
  return characterCloudSelect?.value ?? '';
}

async function refreshCloudCharacterImages(): Promise<void> {
  if (!characterCloudSelect) return;
  if (!isOnlineAccountConfigured()) {
    characterCloudSelect.replaceChildren();
    const option = document.createElement('option');
    option.value = '';
    option.textContent = 'Cloud storage is not configured';
    characterCloudSelect.append(option);
    characterCloudSelect.disabled = true;
    if (characterCloudDownloadButton) characterCloudDownloadButton.disabled = true;
    if (characterCloudDeleteButton) characterCloudDeleteButton.disabled = true;
    setCharacterCloudStatus('Cloud image backup is not configured for this build.', true);
    return;
  }

  if (characterCloudRefreshButton) characterCloudRefreshButton.disabled = true;
  try {
    const assets = await getPlayerAssetsClient().list();
    characterCloudAssets = assets;
    const previouslySelected = characterCloudSelect.value;
    characterCloudSelect.replaceChildren();
    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = assets.length ? 'Choose a cloud image…' : 'No cloud images yet';
    characterCloudSelect.append(placeholder);
    for (const asset of assets) {
      const option = document.createElement('option');
      option.value = asset.id;
      option.textContent = asset.width + ' × ' + asset.height + ' · ' +
        formatImageBytes(asset.byteSize) + ' · ' + new Date(asset.createdAt).toLocaleDateString() +
        (asset.status === 'uploading' ? ' · ' + translate('Upload in progress', getSavedAppLanguage()) :
          asset.status === 'deleting' ? ' · ' + translate('Deletion pending', getSavedAppLanguage()) :
            asset.status === 'pending' ? ' · ' + translate('Upload pending · safe to delete', getSavedAppLanguage()) : '');
      characterCloudSelect.append(option);
    }
    characterCloudSelect.disabled = assets.length === 0;
    if (assets.some((asset) => asset.id === previouslySelected)) {
      characterCloudSelect.value = previouslySelected;
    }
    const selected = assets.find((asset) => asset.id === characterCloudSelect.value);
    if (characterCloudDownloadButton) characterCloudDownloadButton.disabled = !selected || selected.status !== 'ready';
    if (characterCloudDeleteButton) characterCloudDeleteButton.disabled = !selected;
    setCharacterCloudStatus(assets.length + ' cloud images · private to your account');
  } catch (error) {
    setCharacterCloudStatus(error instanceof Error ? error.message : 'Could not load cloud images.', true);
  } finally {
    if (characterCloudRefreshButton) characterCloudRefreshButton.disabled = false;
  }
}

async function downloadSelectedCloudCharacterImage(): Promise<void> {
  const id = selectedCloudAssetId();
  if (!id) return;
  if (characterCloudDownloadButton) characterCloudDownloadButton.disabled = true;
  try {
    const assets = await getPlayerAssetsClient().list();
    const asset = assets.find((item) => item.id === id);
    if (!asset) throw new Error('The selected cloud image is no longer available. Refresh the list.');
    if (asset.status !== 'ready') throw new Error('This cloud image is being deleted. Retry the delete operation instead.');
    const blob = await getPlayerAssetsClient().download(id);
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const detectedMime = detectCharacterImageMime(bytes.subarray(0, 12));
    const dimensions = readCharacterImageDimensions(bytes, detectedMime ?? asset.contentType);
    if (!detectedMime || detectedMime !== asset.contentType || !dimensions ||
        dimensions.width !== asset.width || dimensions.height !== asset.height) {
      throw new Error('The downloaded image did not match its verified cloud metadata.');
    }
    const validation = validateCharacterImage({
      fileName: 'cloud-' + id.slice(0, 8),
      declaredMime: blob.type,
      detectedMime,
      byteSize: blob.size,
      width: dimensions.width,
      height: dimensions.height
    });
    if (!validation.ok) throw new Error(validation.message);
    const image = await createImageBitmap(blob);
    try {
      if (image.width !== asset.width || image.height !== asset.height) {
        throw new Error('The downloaded image dimensions changed during decoding.');
      }
    } finally {
      image.close();
    }
    const extension = detectedMime === 'image/jpeg' ? 'jpg' : detectedMime === 'image/webp' ? 'webp' : 'png';
    await saveCharacterImage({
      fileName: 'cloud-' + id.slice(0, 8) + '.' + extension,
      mimeType: detectedMime,
      byteSize: blob.size,
      width: asset.width,
      height: asset.height,
      blob
    });
    await renderCharacterImages();
    setCharacterCloudStatus('Cloud image downloaded into this device’s Character Library.');
  } catch (error) {
    setCharacterCloudStatus(error instanceof Error ? error.message : 'Could not download cloud image.', true);
  } finally {
    const selected = characterCloudAssets.find((asset) => asset.id === selectedCloudAssetId());
    if (characterCloudDownloadButton) characterCloudDownloadButton.disabled = !selected || selected.status !== 'ready';
  }
}

async function deleteSelectedCloudCharacterImage(): Promise<void> {
  const id = selectedCloudAssetId();
  if (!id) return;
  if (!window.confirm('Delete this private cloud image from your account? Local copies on this device will remain unchanged.')) return;
  if (characterCloudDeleteButton) characterCloudDeleteButton.disabled = true;
  try {
    await getPlayerAssetsClient().delete(id);
    await refreshCloudCharacterImages();
    setCharacterCloudStatus('Cloud image deleted. Local copies were not changed.');
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not delete cloud image.';
    await refreshCloudCharacterImages();
    setCharacterCloudStatus(message, true);
  } finally {
    if (characterCloudDeleteButton) characterCloudDeleteButton.disabled =
      !characterCloudAssets.some((asset) => asset.id === selectedCloudAssetId());
  }
}

function setCharacterImageStatus(message: string, isError = false): void {
  if (!characterImageStatus) return;
  characterImageStatus.textContent = message;
  characterImageStatus.dataset.state = isError ? 'error' : 'ready';
}

async function renderCharacterImages(): Promise<void> {
  if (!characterImageGrid) return;
  for (const url of characterImageObjectUrls) URL.revokeObjectURL(url);
  characterImageObjectUrls.clear();
  try {
    const records = await listCharacterImages();
    if (characterImageCount) characterImageCount.textContent = records.length + ' / 20';
    characterImageGrid.replaceChildren();
    for (const record of records) {
      const card = document.createElement('article');
      card.className = 'character-image-card';
      const preview = document.createElement('img');
      preview.className = 'character-image-preview';
      preview.alt = '';
      preview.loading = 'lazy';
      const objectUrl = URL.createObjectURL(record.editedBlob ?? record.blob);
      characterImageObjectUrls.add(objectUrl);
      preview.src = objectUrl;
      const details = document.createElement('div');
      details.className = 'character-image-details';
      const name = document.createElement('strong');
      name.textContent = record.fileName;
      const metadata = document.createElement('small');
      metadata.textContent = record.width + ' × ' + record.height + ' · ' + formatImageBytes(record.byteSize);
      details.append(name, metadata);
      const profile = readPlayerProfile();
      const useAvatar = document.createElement('button');
      useAvatar.type = 'button';
      useAvatar.className = 'character-image-edit character-image-avatar';
      const isCurrentAvatar = profile.avatarImageId === record.id;
      useAvatar.textContent = isCurrentAvatar ? 'Current player avatar' : 'Use as player avatar';
      useAvatar.disabled = isCurrentAvatar;
      useAvatar.setAttribute('aria-pressed', String(isCurrentAvatar));
      useAvatar.addEventListener('click', () => {
        try {
          const updated = withPlayerAvatar(readPlayerProfile(), record.id);
          writePlayerProfile(updated);
          refreshPlayerName();
          setCharacterImageStatus(record.fileName + ' is now your player avatar.');
          void renderCharacterImages();
        } catch (error) {
          setCharacterImageStatus(error instanceof Error ? error.message : 'Could not select this avatar.', true);
        }
      });
      details.append(useAvatar);
      const cloudBackup = document.createElement('button');
      cloudBackup.type = 'button';
      cloudBackup.className = 'character-image-edit character-image-cloud-backup';
      cloudBackup.textContent = 'Back up to cloud';
      cloudBackup.disabled = !isOnlineAccountConfigured();
      cloudBackup.addEventListener('click', async () => {
        cloudBackup.disabled = true;
        cloudBackup.textContent = 'Uploading…';
        try {
          const uploaded = await getPlayerAssetsClient().upload(record.editedBlob ?? record.blob);
          setCharacterCloudStatus('Image backed up privately · ' + uploaded.id.slice(0, 8));
          await refreshCloudCharacterImages();
        } catch (error) {
          setCharacterCloudStatus(error instanceof Error ? error.message : 'Could not back up this image.', true);
        } finally {
          cloudBackup.disabled = !isOnlineAccountConfigured();
          cloudBackup.textContent = 'Back up to cloud';
        }
      });
      details.append(cloudBackup);
      const analyze = document.createElement('button');
      analyze.type = 'button';
      analyze.className = 'character-image-edit character-image-analyze';
      analyze.textContent = 'Analyze image';
      analyze.setAttribute('aria-label', 'Analyze ' + record.fileName);
      analyze.addEventListener('click', async () => {
        analyze.disabled = true;
        analyze.textContent = 'Analyzing…';
        try {
          const bitmap = await createImageBitmap(record.editedBlob ?? record.blob);
          try {
            const scale = Math.min(1, 384 / Math.max(bitmap.width, bitmap.height));
            const sampleWidth = Math.max(1, Math.round(bitmap.width * scale));
            const sampleHeight = Math.max(1, Math.round(bitmap.height * scale));
            const sampleCanvas = document.createElement('canvas');
            sampleCanvas.width = sampleWidth;
            sampleCanvas.height = sampleHeight;
            const sampleContext = sampleCanvas.getContext('2d', { willReadFrequently: true });
            if (!sampleContext) throw new Error('Your browser could not inspect this image.');
            sampleContext.clearRect(0, 0, sampleWidth, sampleHeight);
            sampleContext.drawImage(bitmap, 0, 0, sampleWidth, sampleHeight);
            const analysis = analyzeCharacterPixels(
              { width: sampleWidth, height: sampleHeight, data: sampleContext.getImageData(0, 0, sampleWidth, sampleHeight).data },
              bitmap.width,
              bitmap.height
            );
            let hint = analysis.backgroundHint === 'transparent'
              ? 'Transparent pixels already present'
              : analysis.backgroundHint === 'likely-uniform-edge'
                ? 'Edge looks fairly uniform (background candidate)'
                : 'Mixed edge colors (manual review recommended)';
            const bounds = analysis.visibleBounds
              ? analysis.visibleBounds.x + ', ' + analysis.visibleBounds.y + ' · ' + analysis.visibleBounds.width + ' × ' + analysis.visibleBounds.height + ' px'
              : 'No visible pixels detected';
            report.textContent = hint + ' · Transparency ' + analysis.transparentPercent + '% · Edge uniformity ' + analysis.edgeUniformityPercent + '% · Visible bounds ' + bounds;
            report.hidden = false;
          } finally {
            bitmap.close();
          }
        } catch (error) {
          report.textContent = error instanceof Error ? error.message : 'Could not analyze this image.';
          report.hidden = false;
        } finally {
          analyze.disabled = false;
          analyze.textContent = 'Analyze image';
        }
      });
      const report = document.createElement('small');
      report.className = 'character-image-analysis';
      report.hidden = true;
      details.append(analyze, report);
      const edit = document.createElement('button');
      edit.type = 'button';
      edit.className = 'character-image-edit';
      edit.textContent = record.editedBlob ? 'Edit background' : 'Remove background';
      edit.addEventListener('click', () => openCharacterCutout(record.id));
      details.append(edit);
      if (record.editedBlob) {
        const exportEdited = document.createElement('button');
        exportEdited.type = 'button';
        exportEdited.className = 'character-image-edit';
        exportEdited.textContent = 'Export transparent PNG';
        exportEdited.addEventListener('click', () => downloadCharacterPng(record.editedBlob!, record.fileName));
        details.append(exportEdited);
      }
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'character-image-remove';
      remove.textContent = 'Remove';
      remove.setAttribute('aria-label', 'Remove ' + record.fileName);
      remove.addEventListener('click', async () => {
        remove.disabled = true;
        try {
          await deleteCharacterImage(record.id);
          const currentProfile = readPlayerProfile();
          if (currentProfile.avatarImageId === record.id) {
            writePlayerProfile(withPlayerAvatar(currentProfile, null));
            refreshPlayerName();
          }
          await renderCharacterImages();
          setCharacterImageStatus('Image removed from this browser.');
        } catch {
          remove.disabled = false;
          setCharacterImageStatus('Could not remove this image. Browser storage may be unavailable.', true);
        }
      });
      card.append(preview, details, remove);
      characterImageGrid.append(card);
    }
    if (records.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'character-image-empty';
      empty.textContent = 'No character images yet.';
      characterImageGrid.append(empty);
    }
  } catch {
    setCharacterImageStatus('Local image storage is unavailable in this browser.', true);
  }
}

characterUploadButton?.addEventListener('click', () => characterImageInput?.click());
characterImageInput?.addEventListener('change', async () => {
  const file = characterImageInput.files?.[0];
  if (!file) return;
  characterUploadButton && (characterUploadButton.disabled = true);
  try {
    if (file.size > 8 * 1024 * 1024) throw new Error('Image rejected: each image must be 8 MB or smaller.');
    const imageBytes = new Uint8Array(await file.arrayBuffer());
    const detectedMime = detectCharacterImageMime(imageBytes.subarray(0, 12));
    if (!detectedMime) throw new Error('Unsupported image. Use a real PNG, JPEG or WebP file.');
    const headerDimensions = readCharacterImageDimensions(imageBytes, detectedMime);
    if (!headerDimensions) throw new Error('Image dimensions could not be verified from the file header.');
    const headerValidation = validateCharacterImage({
      fileName: file.name,
      declaredMime: file.type,
      detectedMime,
      byteSize: file.size,
      width: headerDimensions.width,
      height: headerDimensions.height
    });
    if (!headerValidation.ok) throw new Error(headerValidation.message);
    let bitmap: ImageBitmap;
    try {
      bitmap = await createImageBitmap(file);
    } catch {
      throw new Error('The image could not be decoded. Try exporting it as PNG, JPG or WebP.');
    }
    const decodedValidation = validateCharacterImage({
      fileName: file.name,
      declaredMime: file.type,
      detectedMime,
      byteSize: file.size,
      width: bitmap.width,
      height: bitmap.height
    });
    bitmap.close();
    if (!decodedValidation.ok) throw new Error(decodedValidation.message);
    await saveCharacterImage({
      fileName: sanitizeCharacterImageName(file.name),
      mimeType: decodedValidation.mimeType,
      byteSize: file.size,
      width: decodedValidation.width,
      height: decodedValidation.height,
      blob: file
    });
    await renderCharacterImages();
    setCharacterImageStatus('Image imported safely and saved in this browser.');
  } catch (error) {
    setCharacterImageStatus(error instanceof Error ? error.message : 'Image import failed.', true);
  } finally {
    if (characterUploadButton) characterUploadButton.disabled = false;
    characterImageInput.value = '';
  }
});
void renderCharacterImages();


const cutoutDialog = document.querySelector<HTMLDialogElement>('#character-cutout-dialog');
const cutoutCanvas = document.querySelector<HTMLCanvasElement>('#character-cutout-canvas');
const cutoutStatus = document.querySelector<HTMLElement>('#character-cutout-status');
const aiRemoveButton = document.querySelector<HTMLButtonElement>('#character-ai-remove');
const aiStatus = document.querySelector<HTMLElement>('#character-ai-status');
const brushSizeInput = document.querySelector<HTMLInputElement>('#character-brush-size');
const brushSizeValue = document.querySelector<HTMLOutputElement>('#character-brush-size-value');
const eraseModeButton = document.querySelector<HTMLButtonElement>('#character-brush-erase');
const restoreModeButton = document.querySelector<HTMLButtonElement>('#character-brush-restore');
const magicModeButton = document.querySelector<HTMLButtonElement>('#character-fill-mode');
const autoEdgeButton = document.querySelector<HTMLButtonElement>('#character-auto-edge');
const brushModeButton = document.querySelector<HTMLButtonElement>('#character-brush-mode');
const fillToleranceInput = document.querySelector<HTMLInputElement>('#character-fill-tolerance');
const fillToleranceValue = document.querySelector<HTMLOutputElement>('#character-fill-tolerance-value');
let activeCutoutId: string | null = null;
let aiRequestGeneration = 0;
let cutoutOpenGeneration = 0;
let sourceBitmap: ImageBitmap | null = null;
let brushMode: 'erase' | 'restore' = 'erase';
let cutoutMode: 'brush' | 'magic' = 'brush';
let lastBrushPoint: { x: number; y: number } | null = null;

function setCutoutStatus(message: string, isError = false): void {
  if (!cutoutStatus) return;
  cutoutStatus.textContent = message;
  cutoutStatus.dataset.state = isError ? 'error' : 'ready';
}
function downloadCharacterPng(blob: Blob, sourceName: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = sourceName.replace(/\.[^.]+$/, '') + '-transparent.png';
  document.body.append(anchor); anchor.click(); anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
async function canvasPng(): Promise<Blob> {
  if (!cutoutCanvas) throw new Error('The image editor is unavailable.');
  return new Promise((resolve, reject) => cutoutCanvas.toBlob((blob) => {
    if (blob) resolve(blob); else reject(new Error('Could not export this image.'));
  }, 'image/png'));
}
function setCutoutMode(mode: 'brush' | 'magic'): void {
  cutoutMode = mode;
  brushModeButton?.classList.toggle('button-primary', mode === 'brush');
  brushModeButton?.classList.toggle('button-quiet', mode !== 'brush');
  magicModeButton?.classList.toggle('button-primary', mode === 'magic');
  magicModeButton?.classList.toggle('button-quiet', mode !== 'magic');
  brushModeButton?.setAttribute('aria-pressed', String(mode === 'brush'));
  magicModeButton?.setAttribute('aria-pressed', String(mode === 'magic'));
}
function setBrushMode(mode: 'erase' | 'restore'): void {
  brushMode = mode;
  eraseModeButton?.classList.toggle('button-primary', mode === 'erase');
  eraseModeButton?.classList.toggle('button-quiet', mode !== 'erase');
  restoreModeButton?.classList.toggle('button-primary', mode === 'restore');
  restoreModeButton?.classList.toggle('button-quiet', mode !== 'restore');
  eraseModeButton?.setAttribute('aria-pressed', String(mode === 'erase'));
  restoreModeButton?.setAttribute('aria-pressed', String(mode === 'restore'));
}
async function openCharacterCutout(id: string): Promise<void> {
  if (!cutoutDialog || !cutoutCanvas) return;

  // Close any previous editor before starting a new generation. The close
  // handler invalidates older async opens and releases its source bitmap.
  if (cutoutDialog.open) cutoutDialog.close();
  const generation = ++cutoutOpenGeneration;
  invalidateAiRequest();
  if (aiRemoveButton) {
    aiRemoveButton.disabled = false;
    aiRemoveButton.textContent = translate('AI remove background', appLanguage);
  }
  if (aiStatus) aiStatus.hidden = true;

  let nextSource: ImageBitmap | null = null;
  let nextDisplay: ImageBitmap | null = null;
  try {
    const record = (await listCharacterImages()).find((image) => image.id === id);
    if (generation !== cutoutOpenGeneration) return;
    if (!record) throw new Error('The original character image could not be found.');

    nextSource = await createImageBitmap(record.blob);
    if (generation !== cutoutOpenGeneration) return;
    nextDisplay = record.editedBlob ? await createImageBitmap(record.editedBlob) : nextSource;
    if (generation !== cutoutOpenGeneration) return;

    const context = cutoutCanvas.getContext('2d');
    if (!context) throw new Error('Your browser could not create an image editing canvas.');
    cutoutCanvas.width = nextSource.width;
    cutoutCanvas.height = nextSource.height;
    context.clearRect(0, 0, cutoutCanvas.width, cutoutCanvas.height);
    context.drawImage(nextDisplay, 0, 0);

    sourceBitmap?.close();
    sourceBitmap = nextSource;
    activeCutoutId = id;
    setBrushMode('erase');
    setCutoutMode('brush');
    if (fillToleranceInput) fillToleranceInput.value = '32';
    if (fillToleranceValue) fillToleranceValue.textContent = '32';
    if (brushSizeInput) brushSizeInput.value = '36';
    if (brushSizeValue) brushSizeValue.textContent = '36 px';
    setCutoutStatus(record.editedBlob
      ? 'Editing your saved transparent PNG. The original remains unchanged.'
      : 'Erase background pixels, then save your edit.');
    if (!cutoutDialog.open) cutoutDialog.showModal();
  } catch (error) {
    if (generation === cutoutOpenGeneration) {
      setCharacterImageStatus(error instanceof Error ? error.message : 'Could not open the image editor.', true);
    }
  } finally {
    if (nextDisplay && nextDisplay !== nextSource) nextDisplay.close();
    if (nextSource && sourceBitmap !== nextSource) nextSource.close();
  }
}
function invalidateAiRequest(): void {
  aiRequestGeneration += 1;
  cancelAiBackgroundRemovalInWorker();
  if (aiRemoveButton) {
    aiRemoveButton.disabled = false;
    aiRemoveButton.textContent = translate('AI remove background', appLanguage);
  }
}

function paintCutoutSegment(from: { x: number; y: number }, to: { x: number; y: number }): void {
  if (!cutoutCanvas || !sourceBitmap) return;
  const context = cutoutCanvas.getContext('2d');
  if (!context) return;
  const radius = Math.max(1, Number(brushSizeInput?.value ?? 36) / 2);
  const distance = Math.hypot(to.x - from.x, to.y - from.y);
  const steps = Math.max(1, Math.ceil(distance / Math.max(1, radius * 0.45)));
  context.save(); context.beginPath();
  for (let step = 0; step <= steps; step += 1) {
    const progress = step / steps;
    const x = from.x + (to.x - from.x) * progress;
    const y = from.y + (to.y - from.y) * progress;
    context.moveTo(x + radius, y); context.arc(x, y, radius, 0, Math.PI * 2);
  }
  if (brushMode === 'erase') {
    context.globalCompositeOperation = 'destination-out'; context.fill();
  } else {
    context.clip(); context.globalCompositeOperation = 'source-over'; context.drawImage(sourceBitmap, 0, 0);
  }
  context.restore();
}
cutoutCanvas?.addEventListener('pointerdown', (event) => {
  if (!activeCutoutId || !cutoutCanvas) return;
  invalidateAiRequest();
  const rect = cutoutCanvas.getBoundingClientRect();
  const point = { x: Math.floor((event.clientX - rect.left) * cutoutCanvas.width / rect.width), y: Math.floor((event.clientY - rect.top) * cutoutCanvas.height / rect.height) };
  if (cutoutMode === 'magic') {
    const context = cutoutCanvas.getContext('2d', { willReadFrequently: true });
    if (!context) { setCutoutStatus('Your browser could not read image pixels.', true); return; }
    try {
      const image = context.getImageData(0, 0, cutoutCanvas.width, cutoutCanvas.height);
      const result = removeConnectedBackground(
        { width: image.width, height: image.height, data: image.data },
        point.x, point.y, Number(fillToleranceInput?.value ?? 32)
      );
      image.data.set(result.data);
      context.putImageData(image, 0, 0);
      setCutoutStatus(result.removedPixels > 0
        ? 'Magic erase removed ' + result.removedPixels.toLocaleString() + ' connected pixels. Increase tolerance carefully if a halo remains.'
        : 'No connected opaque pixels matched here. Try a different seed or tolerance.');
    } catch (error) {
      setCutoutStatus(error instanceof Error ? error.message : 'Magic erase could not process this image.', true);
    }
    event.preventDefault();
    return;
  }
  lastBrushPoint = point; cutoutCanvas.setPointerCapture(event.pointerId); paintCutoutSegment(point, point); event.preventDefault();
});
cutoutCanvas?.addEventListener('pointermove', (event) => {
  if (!lastBrushPoint || !cutoutCanvas) return;
  const rect = cutoutCanvas.getBoundingClientRect();
  const point = { x: (event.clientX - rect.left) * cutoutCanvas.width / rect.width, y: (event.clientY - rect.top) * cutoutCanvas.height / rect.height };
  paintCutoutSegment(lastBrushPoint, point); lastBrushPoint = point;
});
const stopCutoutStroke = (): void => { lastBrushPoint = null; };
cutoutCanvas?.addEventListener('pointerup', stopCutoutStroke);
cutoutCanvas?.addEventListener('pointercancel', stopCutoutStroke);
cutoutCanvas?.addEventListener('lostpointercapture', stopCutoutStroke);
brushModeButton?.addEventListener('click', () => setCutoutMode('brush'));
magicModeButton?.addEventListener('click', () => setCutoutMode('magic'));
function setAiStatus(message: string, isError = false): void {
  if (aiStatus) {
    aiStatus.hidden = false;
    aiStatus.textContent = message;
    aiStatus.dataset.state = isError ? 'error' : 'ready';
  }
  setCutoutStatus(message, isError);
}

function formatModelProgress(progress: { status?: string; file?: string; progress?: number; loaded?: number; total?: number }): string {
  if (progress.status === 'progress_total' && Number.isFinite(progress.progress)) {
    return translate('Downloading the on-device AI model · {progress}%', appLanguage, {
      progress: Math.round(progress.progress ?? 0)
    });
  }
  if (progress.status === 'progress' && Number.isFinite(progress.progress)) {
    return translate('{file} · {progress}%', appLanguage, {
      file: progress.file?.split('/').pop() ?? 'AI model',
      progress: Math.round(progress.progress ?? 0)
    });
  }
  if (progress.status === 'ready') return translate('AI model ready. Preparing the foreground mask…', appLanguage);
  if (progress.status === 'download') return translate('Preparing model file {file}…', appLanguage, { file: progress.file ?? '' });
  return translate('Loading the on-device AI model…', appLanguage);
}

aiRemoveButton?.addEventListener('click', async () => {
  if (!activeCutoutId || !cutoutCanvas || !sourceBitmap || !aiRemoveButton) {
    setAiStatus(translate('Open an image in the editor before using AI background removal.', appLanguage), true);
    return;
  }
  const width = cutoutCanvas.width;
  const height = cutoutCanvas.height;
  if (width * height > MAX_AI_SEGMENTATION_PIXELS) {
    setAiStatus(translate('AI cleanup currently supports images up to 4 megapixels. This larger image remains available with Brush, Magic erase and Auto edge erase.', appLanguage), true);
    return;
  }
  const context = cutoutCanvas.getContext('2d', { willReadFrequently: true });
  if (!context) {
    setAiStatus(translate('Your browser could not read the current image.', appLanguage), true);
    return;
  }

  const imageId = activeCutoutId;
  const requestGeneration = ++aiRequestGeneration;
  aiRemoveButton.disabled = true;
  const previousLabel = aiRemoveButton.textContent ?? translate('AI remove background', appLanguage);
  let succeeded = false;
  aiRemoveButton.textContent = translate('Preparing on-device AI…', appLanguage);
  try {
    const source = context.getImageData(0, 0, width, height);
    const inputBlob = await canvasPng();
    if (requestGeneration !== aiRequestGeneration || activeCutoutId !== imageId || !cutoutDialog?.open) return;
    setAiStatus(translate('First use downloads an approximately {size} MB model. Your artwork stays in this browser.', appLanguage, {
      size: Math.round(AI_BACKGROUND_MODEL_DOWNLOAD_BYTES / 1_000_000)
    }));
    const result = await runAiBackgroundRemovalInWorker(
      inputBlob,
      width,
      height,
      (progress) => {
        if (requestGeneration === aiRequestGeneration && activeCutoutId === imageId && cutoutDialog?.open) {
          setAiStatus(formatModelProgress(progress));
        }
      }
    );
    if (requestGeneration !== aiRequestGeneration || activeCutoutId !== imageId || !cutoutDialog?.open) return;
    const output = applyAiSegmentationMask(
      { width, height, data: source.data },
      result.mask
    );
    const currentContext = cutoutCanvas.getContext('2d');
    if (!currentContext) throw new Error('Your browser could not update the image preview.');
    const edited = new ImageData(new Uint8ClampedArray(output.data), output.width, output.height);
    currentContext.putImageData(edited, 0, 0);
    const deviceLabel = result.device === 'webgpu' ? 'WebGPU' : 'WASM CPU';
    setAiStatus(translate('AI foreground preview ready ({device}). Check fine hair, thin accessories and translucent effects before saving. The original upload is unchanged.', appLanguage, { device: deviceLabel }));
    aiRemoveButton.textContent = translate('✦ Run AI again', appLanguage);
    succeeded = true;
  } catch (error) {
    if (requestGeneration === aiRequestGeneration && activeCutoutId === imageId && cutoutDialog?.open) {
      const message = error instanceof Error ? error.message : 'AI background removal failed.';
      setAiStatus(translate('AI background removal failed. Your original image is unchanged; manual cleanup is still available.', appLanguage) + ' ' + message, true);
    }
  } finally {
    if (requestGeneration === aiRequestGeneration) {
      aiRemoveButton.disabled = false;
      if (!succeeded) aiRemoveButton.textContent = previousLabel;
    }
  }
});

document.querySelector<HTMLButtonElement>('#character-cutout-close')?.addEventListener('click', () => aiStatus && (aiStatus.hidden = true));

autoEdgeButton?.addEventListener('click', () => {
  invalidateAiRequest();
  if (!cutoutCanvas) return;
  const context = cutoutCanvas.getContext('2d', { willReadFrequently: true });
  if (!context) { setCutoutStatus('Your browser could not read image pixels.', true); return; }
  try {
    const image = context.getImageData(0, 0, cutoutCanvas.width, cutoutCanvas.height);
    const result = removeBorderBackground(
      { width: image.width, height: image.height, data: image.data },
      Number(fillToleranceInput?.value ?? 36)
    );
    if (result.status === 'removed') {
      image.data.set(result.data);
      context.putImageData(image, 0, 0);
      setCutoutStatus('Auto edge erase removed ' + result.removedPixels.toLocaleString() + ' border-connected pixels. Border color coverage: ' + result.borderCoveragePercent + '%. Review the result before saving.');
    } else if (result.status === 'uniform-image') {
      setCutoutStatus('The image appears uniformly colored, so nothing was erased. This safety check prevents removing the entire image.');
    } else {
      setCutoutStatus('No confident background color found around the image edge. Try Magic erase or the Brush instead.');
    }
  } catch (error) {
    setCutoutStatus(error instanceof Error ? error.message : 'Auto edge erase could not process this image.', true);
  }
});
fillToleranceInput?.addEventListener('input', () => { if (fillToleranceValue && fillToleranceInput) fillToleranceValue.textContent = fillToleranceInput.value; });
eraseModeButton?.addEventListener('click', () => setBrushMode('erase'));
restoreModeButton?.addEventListener('click', () => setBrushMode('restore'));
brushSizeInput?.addEventListener('input', () => { if (brushSizeValue && brushSizeInput) brushSizeValue.textContent = brushSizeInput.value + ' px'; });
document.querySelector<HTMLButtonElement>('#character-cutout-close')?.addEventListener('click', () => cutoutDialog?.close());
document.querySelector<HTMLButtonElement>('#character-cutout-reset')?.addEventListener('click', async () => {
  invalidateAiRequest();
  if (!activeCutoutId || !sourceBitmap || !cutoutCanvas) return;
  const context = cutoutCanvas.getContext('2d'); if (!context) return;
  context.clearRect(0, 0, cutoutCanvas.width, cutoutCanvas.height); context.drawImage(sourceBitmap, 0, 0);
  try { await resetCharacterImageEdit(activeCutoutId); await renderCharacterImages(); setCutoutStatus('Restored the untouched original image and removed the saved edit.'); }
  catch { setCutoutStatus('The canvas was reset, but the saved edit could not be removed.', true); }
});
document.querySelector<HTMLButtonElement>('#character-cutout-save')?.addEventListener('click', async () => {
  invalidateAiRequest();
  if (!activeCutoutId) return;
  const button = document.querySelector<HTMLButtonElement>('#character-cutout-save'); if (button) button.disabled = true;
  try { await saveCharacterImageEdit(activeCutoutId, await canvasPng()); await renderCharacterImages(); setCutoutStatus('Transparent background edit saved locally. Your original source is safe.'); }
  catch (error) { setCutoutStatus(error instanceof Error ? error.message : 'Could not save this edit.', true); }
  finally { if (button) button.disabled = false; }
});
document.querySelector<HTMLButtonElement>('#character-cutout-export')?.addEventListener('click', async () => {
  invalidateAiRequest();
  try {
    const blob = await canvasPng();
    const record = activeCutoutId ? (await listCharacterImages()).find((image) => image.id === activeCutoutId) : undefined;
    downloadCharacterPng(blob, record?.fileName ?? 'character');
    setCutoutStatus('Transparent PNG exported. Save edit separately to keep it in your library.');
  } catch (error) { setCutoutStatus(error instanceof Error ? error.message : 'Could not export this image.', true); }
});
cutoutDialog?.addEventListener('close', () => {
  cutoutOpenGeneration += 1;
  invalidateAiRequest();
  if (aiStatus) aiStatus.hidden = true;
  sourceBitmap?.close();
  sourceBitmap = null;
  activeCutoutId = null;
  lastBrushPoint = null;
});

for (const button of document.querySelectorAll<HTMLButtonElement>('[data-zoom]')) {
  button.addEventListener('click', () => dispatch('astrix:world-zoom', button.dataset.zoom));
}

window.addEventListener('astrix:world-status', (event) => {
  const detail = (event as CustomEvent<{ message: string }>).detail;
  if (detail?.message) setStatus(detail.message);
});
window.addEventListener('astrix:workspace-state', (event) => {
  document.documentElement.dataset.editorReady = 'true';
  for (const control of startupControls) control.disabled = false;
  if (worldSelect) worldSelect.disabled = false;

  if (cityPreviewRequested && !cityPreviewStarted) {
    cityPreviewStarted = true;
    document.documentElement.dataset.previewMode = 'city';
    refreshGameCanvasAfterLayout();
    dispatch('astrix:lobby-start', true);
  }

  const detail = (event as CustomEvent<{
    activeWorldId: string;
    worlds: Array<{ id: string; name: string; updatedAt: string; decorationCount: number }>;
  }>).detail;
  if (!detail) return;

  const select = document.querySelector<HTMLSelectElement>('#world-select');
  const list = document.querySelector<HTMLDivElement>('#world-list');
  const count = document.querySelector<HTMLElement>('#world-count');
  const active = detail.worlds.find((world) => world.id === detail.activeWorldId);
  if (select) {
    select.replaceChildren();
    for (const world of detail.worlds) {
      const option = document.createElement('option');
      option.value = world.id;
      option.textContent = world.name;
      option.selected = world.id === detail.activeWorldId;
      select.append(option);
    }
  }
  if (count) count.textContent = String(detail.worlds.length).padStart(2, '0') + ' WORLDS';
  if (list) {
    list.replaceChildren();
    for (const world of detail.worlds) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'world-card' + (world.id === detail.activeWorldId ? ' world-card-active' : '');
      card.dataset.worldId = world.id;
      card.setAttribute('aria-current', world.id === detail.activeWorldId ? 'page' : 'false');

      const preview = document.createElement('span');
      preview.className = 'world-card-preview';
      preview.setAttribute('aria-hidden', 'true');
      for (let index = 0; index < 3; index += 1) preview.append(document.createElement('i'));

      const copy = document.createElement('span');
      copy.className = 'world-card-copy';
      const title = document.createElement('strong');
      title.textContent = world.name;
      const subtitle = document.createElement('small');
      subtitle.textContent = world.decorationCount + ' decorations';
      copy.append(title, subtitle);

      const activeDot = document.createElement('span');
      activeDot.className = 'active-dot';
      activeDot.setAttribute('aria-hidden', 'true');
      card.append(preview, copy, activeDot);
      card.addEventListener('click', () => dispatch('astrix:world-select', world.id));
      list.append(card);
    }
  }
  if (active) {
    const title = document.querySelector<HTMLElement>('#world-name');
    if (title) title.textContent = active.name;
  }

  const createButtons = [
    document.querySelector<HTMLButtonElement>('#create-world'),
    document.querySelector<HTMLButtonElement>('#create-world-sidebar')
  ];
  for (const button of createButtons) if (button) button.disabled = detail.worlds.length >= 20;

  const deleteButton = document.querySelector<HTMLButtonElement>('#delete-world');
  if (deleteButton) deleteButton.disabled = detail.worlds.length <= 1;
  const renameButton = document.querySelector<HTMLButtonElement>('#rename-world');
  if (renameButton) renameButton.disabled = !active;
  const duplicateButton = document.querySelector<HTMLButtonElement>('#duplicate-world');
  if (duplicateButton) duplicateButton.disabled = detail.worlds.length >= 20;
});

window.addEventListener('astrix:object-selection', (event) => {
  const detail = (event as CustomEvent<{
    id: string; type: string; x: number; y: number; rotation: number; scale: number; locked?: boolean
  } | null>).detail;
  const panel = document.querySelector<HTMLElement>('#object-inspector');
  const name = document.querySelector<HTMLElement>('#object-name');
  const details = document.querySelector<HTMLElement>('#object-details');
  const lockState = document.querySelector<HTMLElement>('#object-lock-state');
  if (!panel) return;
  panel.hidden = !detail;
  if (!detail) return;
  if (name) name.textContent = detail.type.charAt(0).toUpperCase() + detail.type.slice(1);
  if (details) details.textContent = 'Tile ' + (detail.x + 1) + ', ' + (detail.y + 1) + ' · ' + detail.rotation + '° · ' + detail.scale.toFixed(1) + '×';
  if (lockState) lockState.textContent = detail.locked ? 'LOCKED' : 'EDITABLE';

  const lockButton = document.querySelector<HTMLButtonElement>('[data-object-action="toggle-lock"]');
  if (lockButton) lockButton.textContent = detail.locked ? 'Unlock' : 'Lock';
  for (const action of ['rotate-left', 'rotate-right', 'scale-down', 'scale-up', 'duplicate', 'delete']) {
    const button = document.querySelector<HTMLButtonElement>('[data-object-action="' + action + '"]');
    if (button) button.disabled = Boolean(detail.locked);
  }
  if (lockButton) lockButton.disabled = false;
});

window.addEventListener('astrix:world-state', (event) => {
  const detail = (event as CustomEvent<{ name: string; width: number; height: number; decorationCount: number }>).detail;
  if (!detail) return;
  const name = document.querySelector<HTMLElement>('#world-name');
  const dimensions = document.querySelector<HTMLElement>('#world-dimensions');
  const count = document.querySelector<HTMLElement>('#object-count');
  if (name) name.textContent = detail.name;
  if (dimensions) dimensions.textContent = detail.width + ' × ' + detail.height + ' tiles';
  if (count) count.textContent = detail.decorationCount + ' decorations';
});
window.addEventListener('astrix:history-state', (event) => {
  const detail = (event as CustomEvent<{ canUndo: boolean; canRedo: boolean }>).detail;
  const undo = document.querySelector<HTMLButtonElement>('#undo-button');
  const redo = document.querySelector<HTMLButtonElement>('#redo-button');
  if (undo) undo.disabled = !detail?.canUndo;
  if (redo) redo.disabled = !detail?.canRedo;
});
window.addEventListener('astrix:zoom-state', (event) => {
  const detail = (event as CustomEvent<{ zoom: number }>).detail;
  const label = document.querySelector<HTMLElement>('#zoom-level');
  if (label && detail) label.textContent = Math.round(detail.zoom * 100) + '%';
});
window.addEventListener('astrix:tool-shortcut', (event) => {
  const detail = (event as CustomEvent<{ tool: EditorTool }>).detail;
  const button = document.querySelector<HTMLButtonElement>('[data-tool="' + detail?.tool + '"]');
  if (button) {
    setPressed(toolButtons, button, 'tool-button-active');
    dispatch('astrix:tool-change', detail.tool);
  }
});
let pendingCloudWorkspaceExport: ((detail: { fileName: string; serialized: string }) => void) | null = null;

window.addEventListener('astrix:workspace-export-ready', (event) => {
  const detail = (event as CustomEvent<{ fileName: string; serialized: string }>).detail;
  if (!detail) return;
  if (pendingCloudWorkspaceExport) {
    const resolve = pendingCloudWorkspaceExport;
    pendingCloudWorkspaceExport = null;
    resolve(detail);
    return;
  }
  const url = URL.createObjectURL(new Blob([detail.serialized], { type: 'application/json' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = detail.fileName + '.astrix-workspace.json';
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
  setStatus('Full workspace backup exported.');
});

let pendingCloudExport: ((detail: { fileName: string; serialized: string }) => void) | null = null;

window.addEventListener('astrix:world-export-ready', (event) => {
  const detail = (event as CustomEvent<{ fileName: string; serialized: string }>).detail;
  if (!detail) return;
  if (pendingCloudExport) {
    const resolve = pendingCloudExport;
    pendingCloudExport = null;
    resolve(detail);
    return;
  }
  const safeName = detail.fileName.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-|-$/g, '') || 'world';
  const url = URL.createObjectURL(new Blob([detail.serialized], { type: 'application/json' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = safeName + '.astrix-world.json';
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
  setStatus('World JSON exported. Keep a backup somewhere safe.');
});

function setStatus(message: string): void {
  const state = document.querySelector<HTMLElement>('#save-state');
  if (state) state.textContent = message;
}

const accountButton = document.querySelector<HTMLButtonElement>('#account-button');
const accountDialog = document.querySelector<HTMLDialogElement>('#account-dialog');
const accountCloseButton = document.querySelector<HTMLButtonElement>('#account-close-button');
const accountStatus = document.querySelector<HTMLElement>('#account-status');
const accountUserLabel = document.querySelector<HTMLElement>('#account-user-label');
const accountForm = document.querySelector<HTMLFormElement>('#account-form');
const accountSocialButtons = document.querySelector<HTMLElement>('#account-social-buttons');
const accountSocialNote = document.querySelector<HTMLElement>('#account-social-note');
const accountNameInput = document.querySelector<HTMLInputElement>('#account-name');
const accountEmailInput = document.querySelector<HTMLInputElement>('#account-email');
const accountPasswordInput = document.querySelector<HTMLInputElement>('#account-password');
const accountSignedIn = document.querySelector<HTMLElement>('#account-signed-in');
const accountSignInButton = document.querySelector<HTMLButtonElement>('#account-signin-button');
const accountSignUpButton = document.querySelector<HTMLButtonElement>('#account-signup-button');
const accountSignOutButton = document.querySelector<HTMLButtonElement>('#account-signout-button');
const cloudStatus = document.querySelector<HTMLElement>('#cloud-status');
const cloudAccountState = document.querySelector<HTMLElement>('#cloud-account-state');
const playerSaveCloudStatus = document.querySelector<HTMLElement>('#player-save-cloud-status');
const playerSaveCloudRefreshButton = document.querySelector<HTMLButtonElement>('#player-save-cloud-refresh');
const playerSaveCloudUploadButton = document.querySelector<HTMLButtonElement>('#player-save-cloud-upload');
const playerSaveCloudDownloadButton = document.querySelector<HTMLButtonElement>('#player-save-cloud-download');
let playerSaveCloudBusy = false;
let playerSaveCloudExists = false;
const cloudSaveButton = document.querySelector<HTMLButtonElement>('#cloud-save-button');
const cloudNewButton = document.querySelector<HTMLButtonElement>('#cloud-new-button');
const cloudBackupAllButton = document.querySelector<HTMLButtonElement>('#cloud-backup-all-button');
const cloudSelect = document.querySelector<HTMLSelectElement>('#cloud-world-select');
const cloudVisibilitySelect = document.querySelector<HTMLSelectElement>('#cloud-visibility-select');
const cloudRefreshButton = document.querySelector<HTMLButtonElement>('#cloud-refresh-button');
const cloudLoadButton = document.querySelector<HTMLButtonElement>('#cloud-load-button');
const cloudDeleteButton = document.querySelector<HTMLButtonElement>('#cloud-delete-button');
const cloudShareUserInput = document.querySelector<HTMLInputElement>('#cloud-share-user');
const cloudShareRoleSelect = document.querySelector<HTMLSelectElement>('#cloud-share-role');
const cloudShareButton = document.querySelector<HTMLButtonElement>('#cloud-share-button');
const cloudMembersButton = document.querySelector<HTMLButtonElement>('#cloud-members-button');
const cloudMemberList = document.querySelector<HTMLElement>('#cloud-member-list');
let cloudOperationInProgress = false;
const cloudRevisionsButton = document.querySelector<HTMLButtonElement>('#cloud-revisions-button');
const cloudRevisionSelect = document.querySelector<HTMLSelectElement>('#cloud-revision-select');
const cloudRestoreButton = document.querySelector<HTMLButtonElement>('#cloud-restore-button');
const cloudPublicRefreshButton = document.querySelector<HTMLButtonElement>('#cloud-public-refresh-button');
const cloudPublicSelect = document.querySelector<HTMLSelectElement>('#cloud-public-select');
const cloudPublicLoadButton = document.querySelector<HTMLButtonElement>('#cloud-public-load-button');
const CLOUD_SELECTED_WORLD_KEY = 'astrix-pocket-worlds:cloud-selected-world:v1';
let signedInUser: { name?: string; email?: string } | null = null;
let playerSafetyLoadError: string | null = null;

async function refreshPlayerSafetyState(): Promise<void> {
  if (!signedInUser) {
    publicPlayerAccountId = null;
    playerSafetyReady = false;
    playSafetyManageBlocks.disabled = true;
    // Never clear a server-side block list on sign-out. Disconnect the social
    // sessions instead so an expired account cannot keep broadcasting presence.
    lobbyPresenceClient?.leave();
    lobbyPresenceClient = null;
    voiceClient?.leave();
    blockedPlayerAccountIds = new Set<string>();
    renderLobbyPlayers([]);
    renderVoiceParticipants([]);
    refreshLobbyPresenceControls();
    refreshVoiceControls();
    return;
  }

  try {
    const client = getPlayerSafetyClient();
    const [accountId, blockedIds] = await Promise.all([
      client.getPublicAccountId(),
      client.listBlockedUsers()
    ]);
    publicPlayerAccountId = accountId;
    blockedPlayerAccountIds = new Set(blockedIds);
    playerSafetyLoadError = null;
    playerSafetyReady = true;
    playSafetyManageBlocks.disabled = false;
    lobbyPresenceClient?.updateBlockedAccountIds(blockedIds);
    voiceClient?.updateBlockedAccountIds(blockedIds);
    renderLobbyPlayers(lobbyPresenceClient?.players ?? []);
    renderVoiceParticipants(voiceClient?.participants ?? []);
  } catch (error) {
    publicPlayerAccountId = null;
    playerSafetyReady = false;
    playerSafetyLoadError = error instanceof Error ? error.message : 'Player safety settings are unavailable.';
    playSafetyManageBlocks.disabled = true;
  }
}

async function ensurePlayerSafetyReady(): Promise<string[]> {
  if (!signedInUser) {
    throw new Error(translate('Sign in to use player safety and online social features.', appLanguage));
  }
  if (!playerSafetyReady || !publicPlayerAccountId) await refreshPlayerSafetyState();
  if (!playerSafetyReady || !publicPlayerAccountId) {
    throw new Error(playerSafetyLoadError ??
      translate('Player safety settings could not be loaded. Try again before joining.', appLanguage));
  }
  return [...blockedPlayerAccountIds];
}

async function blockPlayerAccount(accountId: string, displayName: string): Promise<void> {
  if (!accountId || blockedPlayerAccountIds.has(accountId)) return;
  const accepted = window.confirm(translate('Block {name}? They will be hidden and their voice will be muted for you.', appLanguage, {
    name: displayName
  }));
  if (!accepted) return;
  await ensurePlayerSafetyReady();
  await getPlayerSafetyClient().blockUser(accountId);
  blockedPlayerAccountIds.add(accountId);
  const blocked = [...blockedPlayerAccountIds];
  lobbyPresenceClient?.updateBlockedAccountIds(blocked);
  voiceClient?.updateBlockedAccountIds(blocked);
  renderLobbyPlayers(lobbyPresenceClient?.players ?? []);
  renderVoiceParticipants(voiceClient?.participants ?? []);
  setLobbyPresenceStatus(translate('Player blocked.', appLanguage), 'ready');
}

async function unblockPlayerAccount(accountId: string): Promise<void> {
  if (!accountId || !blockedPlayerAccountIds.has(accountId)) return;
  await ensurePlayerSafetyReady();
  await getPlayerSafetyClient().unblockUser(accountId);
  blockedPlayerAccountIds.delete(accountId);
  const blocked = [...blockedPlayerAccountIds];
  lobbyPresenceClient?.updateBlockedAccountIds(blocked);
  voiceClient?.updateBlockedAccountIds(blocked);
  renderLobbyPlayers(lobbyPresenceClient?.players ?? []);
  renderVoiceParticipants(voiceClient?.participants ?? []);
  renderBlockedPlayerList();
}

async function submitPlayerReport(): Promise<void> {
  const target = activePlayerReportTarget;
  if (!target) return;
  const reason = playerReportReasonSelect.value as PlayerReportReason;
  const details = playerReportDetails.value;
  if (reason === 'other' && details.trim().length < 4) {
    playerReportStatus.textContent = translate('Please describe what happened in at least four characters.', appLanguage);
    return;
  }
  playerReportSubmit.disabled = true;
  playerReportStatus.textContent = translate('Submitting report…', appLanguage);
  try {
    await ensurePlayerSafetyReady();
    const result = await getPlayerSafetyClient().reportUser(target.accountId, reason, details);
    playerReportStatus.textContent = translate(
      result.duplicate ? 'You have already submitted this report today.' : 'Report submitted. Thank you for helping keep Pocket Worlds safe.',
      appLanguage
    );
    if (!result.duplicate) playerReportDetails.value = '';
    window.setTimeout(() => playerReportDialog.close(), 1100);
  } catch (error) {
    playerReportStatus.textContent = error instanceof Error ? error.message : translate('Could not submit this report.', appLanguage);
  } finally {
    playerReportSubmit.disabled = false;
  }
}

function openPlayerReport(accountId: string, displayName: string): void {
  activePlayerReportTarget = { accountId, displayName };
  playerReportTitle.textContent = translate('Report {name}', appLanguage, { name: displayName });
  playerReportReasonLabel.replaceChildren();
  const reasonLabel = document.createElement('span');
  reasonLabel.textContent = translate('Reason', appLanguage);
  playerReportReasonSelect.replaceChildren();
  const reasons: Array<[PlayerReportReason, string]> = [
    ['harassment', 'Harassment or bullying'],
    ['spam', 'Spam'],
    ['inappropriate_content', 'Inappropriate content'],
    ['impersonation', 'Impersonation'],
    ['cheating', 'Cheating or exploits'],
    ['other', 'Other']
  ];
  for (const [value, label] of reasons) {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = translate(label, appLanguage);
    playerReportReasonSelect.append(option);
  }
  playerReportReasonLabel.append(reasonLabel, playerReportReasonSelect);
  playerReportDetailsLabel.replaceChildren();
  const detailsLabel = document.createElement('span');
  detailsLabel.textContent = translate('Details (optional, max 1,000 characters)', appLanguage);
  playerReportDetailsLabel.append(detailsLabel, playerReportDetails);
  playerReportCancel.textContent = translate('Cancel', appLanguage);
  playerReportSubmit.textContent = translate('Submit report', appLanguage);
  playerReportStatus.textContent = '';
  playerReportDetails.value = '';
  playerReportDialog.showModal();
}

function renderBlockedPlayerList(): void {
  blockedPlayersTitle.textContent = translate('Manage blocked players', appLanguage);
  blockedPlayersClose.textContent = translate('Close', appLanguage);
  blockedPlayersList.replaceChildren();
  if (!blockedPlayerAccountIds.size) {
    const empty = document.createElement('p');
    empty.textContent = translate('You have not blocked anyone.', appLanguage);
    blockedPlayersList.append(empty);
    return;
  }
  for (const accountId of [...blockedPlayerAccountIds].sort()) {
    const row = document.createElement('div');
    row.className = 'play-safety-blocked-row';
    const label = document.createElement('span');
    label.textContent = accountId;
    const action = document.createElement('button');
    action.type = 'button';
    action.textContent = translate('Unblock', appLanguage);
    action.addEventListener('click', () => {
      void unblockPlayerAccount(accountId).catch((error) => {
        setLobbyPresenceStatus(error instanceof Error ? error.message : translate('Could not unblock this player.', appLanguage), 'error');
      });
    });
    row.append(label, action);
    blockedPlayersList.append(row);
  }
}

playSafetyManageBlocks.addEventListener('click', () => {
  renderBlockedPlayerList();
  blockedPlayersDialog.showModal();
});
blockedPlayersClose.addEventListener('click', () => blockedPlayersDialog.close());
playerReportCancel.addEventListener('click', () => playerReportDialog.close());
playerReportSubmit.addEventListener('click', () => { void submitPlayerReport(); });


type PlayerSaveCloudCopy = {
  title: string;
  description: string;
  refresh: string;
  upload: string;
  download: string;
  signIn: string;
  notConfigured: string;
  empty: string;
  version: (version: number, updated: string) => string;
  uploaded: (version: number) => string;
  downloaded: string;
  alreadyCurrent: string;
  confirmUpload: (version: number) => string;
  confirmDownload: (version: number) => string;
  conflict: string;
  failed: string;
};

const PLAYER_SAVE_CLOUD_COPY: Record<AppLanguage, PlayerSaveCloudCopy> = {
  en: {
    title: 'PLAYER SAVE · CLOUD SYNC',
    description: 'Your inventory, profile, bonds, stories and NPC memories. Separate from world files.',
    refresh: 'Refresh status', upload: 'Upload this device', download: 'Download cloud save',
    signIn: 'Sign in to sync player progress between devices.',
    notConfigured: 'Cloud player saves are not configured for this build.',
    empty: 'No cloud player save yet. Upload this device to create one.',
    version: (version, updated) => 'Cloud save · v' + version + ' · Updated ' + updated,
    uploaded: (version) => 'This device is backed up to cloud · v' + version + '.',
    downloaded: 'Cloud save downloaded. Your previous local save was backed up.',
    alreadyCurrent: 'This device already matches the cloud save.',
    confirmUpload: (version) => 'Replace the cloud player save (v' + version + ') with this device\'s save? Other devices will need to download the new version.',
    confirmDownload: (version) => 'Replace this device\'s player progress with cloud save v' + version + '? A local recovery copy will be created first.',
    conflict: 'Another device changed the cloud save. Refresh and compare again before retrying.',
    failed: 'Player save sync failed. Your local save has not been replaced.'
  },
  vi: {
    title: 'TIẾN TRÌNH NGƯỜI CHƠI · ĐỒNG BỘ CLOUD',
    description: 'Túi đồ, hồ sơ, bond, truyện và ký ức NPC. Được lưu riêng, không trộn vào world.',
    refresh: 'Làm mới trạng thái', upload: 'Tải bản máy này lên', download: 'Tải bản cloud xuống',
    signIn: 'Đăng nhập để đồng bộ tiến trình giữa các thiết bị.',
    notConfigured: 'Bản build này chưa cấu hình cloud save cho người chơi.',
    empty: 'Chưa có bản player save trên cloud. Hãy tải bản máy này lên để tạo.',
    version: (version, updated) => 'Bản cloud · v' + version + ' · Cập nhật ' + updated,
    uploaded: (version) => 'Đã sao lưu thiết bị này lên cloud · v' + version + '.',
    downloaded: 'Đã tải save cloud. Bản lưu cũ trên máy đã được sao lưu.',
    alreadyCurrent: 'Thiết bị này đã giống bản lưu cloud.',
    confirmUpload: (version) => 'Thay bản player save cloud v' + version + ' bằng tiến trình trên máy này? Các thiết bị khác sẽ cần tải bản mới.',
    confirmDownload: (version) => 'Thay tiến trình trên thiết bị này bằng cloud save v' + version + '? Trước tiên sẽ tạo bản sao lưu local.',
    conflict: 'Thiết bị khác vừa thay đổi cloud save. Hãy làm mới và đối chiếu trước khi thử lại.',
    failed: 'Đồng bộ player save thất bại. Bản lưu local chưa bị thay thế.'
  },
  ja: {
    title: 'プレイヤーセーブ · クラウド同期',
    description: 'バッグ、プロフィール、絆、物語、NPCの記憶。ワールドデータとは別に保存。',
    refresh: '状態を更新', upload: 'この端末からアップロード', download: 'クラウドからダウンロード',
    signIn: '端末間で進行状況を同期するにはログインしてください。',
    notConfigured: 'このビルドではクラウドセーブが設定されていません。',
    empty: 'クラウドセーブはまだありません。この端末からアップロードしてください。',
    version: (version, updated) => 'クラウドセーブ · v' + version + ' · 更新 ' + updated,
    uploaded: (version) => 'この端末をクラウドに保存しました · v' + version + '。',
    downloaded: 'クラウドセーブをダウンロードしました。以前のローカルデータはバックアップ済みです。',
    alreadyCurrent: 'この端末はクラウドセーブと同じです。',
    confirmUpload: (version) => 'この端末のセーブでクラウド v' + version + ' を置き換えますか？他の端末では新しい版のダウンロードが必要です。',
    confirmDownload: (version) => 'この端末の進行状況をクラウド v' + version + ' に置き換えますか？先にローカルバックアップを作成します。',
    conflict: '別の端末でクラウドセーブが更新されました。更新して比較してから再試行してください。',
    failed: '同期に失敗しました。ローカルセーブは置き換えられていません。'
  },
  'zh-CN': {
    title: '玩家存档 · 云端同步',
    description: '背包、个人资料、羁绊、故事与 NPC 记忆。与世界文件分开保存。',
    refresh: '刷新状态', upload: '上传此设备存档', download: '下载云端存档',
    signIn: '登录后即可在不同设备间同步玩家进度。',
    notConfigured: '此版本尚未配置玩家云存档。',
    empty: '云端还没有玩家存档。上传此设备的存档即可创建。',
    version: (version, updated) => '云端存档 · v' + version + ' · 更新于 ' + updated,
    uploaded: (version) => '此设备已备份到云端 · v' + version + '。',
    downloaded: '云端存档已下载，原设备存档已备份。',
    alreadyCurrent: '此设备与云端存档一致。',
    confirmUpload: (version) => '用此设备的存档替换云端 v' + version + ' 吗？其他设备需要下载新版本。',
    confirmDownload: (version) => '用云端 v' + version + ' 替换此设备的进度吗？将先创建本地备份。',
    conflict: '另一台设备刚更新了云端存档。请刷新并比较后再试。',
    failed: '玩家存档同步失败，本地存档没有被替换。'
  },
  hi: {
    title: 'प्लेयर सेव · क्लाउड सिंक',
    description: 'इन्वेंटरी, प्रोफ़ाइल, बॉन्ड, कहानियाँ और NPC यादें। वर्ल्ड फ़ाइलों से अलग।',
    refresh: 'स्थिति रीफ़्रेश करें', upload: 'इस डिवाइस से अपलोड', download: 'क्लाउड सेव डाउनलोड',
    signIn: 'डिवाइसों के बीच प्रगति सिंक करने के लिए साइन इन करें।',
    notConfigured: 'इस बिल्ड में क्लाउड प्लेयर सेव कॉन्फ़िगर नहीं है।',
    empty: 'अभी कोई क्लाउड प्लेयर सेव नहीं है। इसे बनाने के लिए इस डिवाइस से अपलोड करें।',
    version: (version, updated) => 'क्लाउड सेव · v' + version + ' · अपडेट ' + updated,
    uploaded: (version) => 'यह डिवाइस क्लाउड पर बैकअप हो गया · v' + version + '।',
    downloaded: 'क्लाउड सेव डाउनलोड हो गई। पिछली लोकल सेव का बैकअप बना दिया गया।',
    alreadyCurrent: 'यह डिवाइस पहले से क्लाउड सेव के समान है।',
    confirmUpload: (version) => 'क्या इस डिवाइस की सेव से क्लाउड v' + version + ' बदलें? अन्य डिवाइसों को नया संस्करण डाउनलोड करना होगा।',
    confirmDownload: (version) => 'क्या इस डिवाइस की प्रगति को क्लाउड v' + version + ' से बदलें? पहले लोकल बैकअप बनेगा।',
    conflict: 'किसी अन्य डिवाइस ने क्लाउड सेव बदली है। फिर प्रयास करने से पहले रीफ़्रेश करें।',
    failed: 'प्लेयर सेव सिंक विफल हुआ। आपकी लोकल सेव नहीं बदली गई।'
  },
  ko: {
    title: '플레이어 저장 · 클라우드 동기화',
    description: '인벤토리, 프로필, 유대, 이야기, NPC 기억을 월드 파일과 별도로 저장합니다.',
    refresh: '상태 새로고침', upload: '이 기기에서 업로드', download: '클라우드 저장 다운로드',
    signIn: '기기 간 진행 상황을 동기화하려면 로그인하세요.',
    notConfigured: '이 빌드에는 클라우드 플레이어 저장이 설정되지 않았어요.',
    empty: '클라우드 저장이 아직 없어요. 이 기기에서 업로드해 만들어 주세요.',
    version: (version, updated) => '클라우드 저장 · v' + version + ' · 업데이트 ' + updated,
    uploaded: (version) => '이 기기를 클라우드에 백업했어요 · v' + version + '.',
    downloaded: '클라우드 저장을 받았어요. 기존 로컬 저장은 백업했어요.',
    alreadyCurrent: '이 기기는 이미 클라우드 저장과 같아요.',
    confirmUpload: (version) => '이 기기의 저장으로 클라우드 v' + version + '을(를) 바꿀까요? 다른 기기에서는 새 버전을 내려받아야 해요.',
    confirmDownload: (version) => '이 기기의 진행 상황을 클라우드 v' + version + '으로 바꿀까요? 먼저 로컬 백업을 만들어요.',
    conflict: '다른 기기에서 클라우드 저장을 변경했어요. 새로고침하고 비교한 뒤 다시 시도하세요.',
    failed: '플레이어 저장 동기화에 실패했어요. 로컬 저장은 바뀌지 않았어요.'
  }
};


function getPlayerSaveCloudCopy(): PlayerSaveCloudCopy {
  return PLAYER_SAVE_CLOUD_COPY[appLanguage];
}

function setPlayerSaveCloudStatus(message: string, isError = false): void {
  if (!playerSaveCloudStatus) return;
  playerSaveCloudStatus.textContent = message;
  playerSaveCloudStatus.dataset.state = isError ? 'error' : 'ready';
}

function renderPlayerSaveCloudLabels(): void {
  const copy = getPlayerSaveCloudCopy();
  const title = document.querySelector<HTMLElement>('#player-save-cloud-title');
  const description = document.querySelector<HTMLElement>('#player-save-cloud-description');
  if (title) title.textContent = copy.title;
  if (description) description.textContent = copy.description;
  if (playerSaveCloudRefreshButton) playerSaveCloudRefreshButton.textContent = copy.refresh;
  if (playerSaveCloudUploadButton) playerSaveCloudUploadButton.textContent = copy.upload;
  if (playerSaveCloudDownloadButton) playerSaveCloudDownloadButton.textContent = copy.download;
}

function setPlayerSaveCloudControlsEnabled(enabled: boolean): void {
  const disabled = !enabled || playerSaveCloudBusy || !isOnlineAccountConfigured();
  if (playerSaveCloudRefreshButton) playerSaveCloudRefreshButton.disabled = disabled;
  if (playerSaveCloudUploadButton) playerSaveCloudUploadButton.disabled = disabled;
  if (playerSaveCloudDownloadButton) playerSaveCloudDownloadButton.disabled = disabled || !playerSaveCloudExists;
}

function currentLocalPlayerSave() {
  return readPlayerSave(window.localStorage);
}

async function refreshPlayerSaveCloudStatus(): Promise<void> {
  renderPlayerSaveCloudLabels();
  if (!signedInUser) {
    playerSaveCloudExists = false;
    setPlayerSaveCloudControlsEnabled(false);
    setPlayerSaveCloudStatus(getPlayerSaveCloudCopy().signIn);
    return;
  }
  if (!isOnlineAccountConfigured()) {
    playerSaveCloudExists = false;
    setPlayerSaveCloudControlsEnabled(false);
    setPlayerSaveCloudStatus(getPlayerSaveCloudCopy().notConfigured, true);
    return;
  }

  setPlayerSaveCloudControlsEnabled(true);
  if (playerSaveCloudStatus) playerSaveCloudStatus.textContent = 'Checking cloud player save…';
  try {
    const remote = await getPlayerSaveCloudClient().get();
    playerSaveCloudExists = remote.save !== null;
    setPlayerSaveCloudControlsEnabled(true);
    const copy = getPlayerSaveCloudCopy();
    if (!remote.save || !remote.updatedAt) {
      setPlayerSaveCloudStatus(copy.empty);
      return;
    }
    const updated = new Date(remote.updatedAt).toLocaleString(appLanguage);
    setPlayerSaveCloudStatus(copy.version(remote.version, updated));
  } catch (error) {
    setPlayerSaveCloudControlsEnabled(true);
    const copy = getPlayerSaveCloudCopy();
    const message = error instanceof Error ? error.message : copy.failed;
    setPlayerSaveCloudStatus(message, true);
  }
}

async function uploadLocalPlayerSaveToCloud(): Promise<void> {
  if (!signedInUser || playerSaveCloudBusy || !isOnlineAccountConfigured()) return;
  playerSaveCloudBusy = true;
  setPlayerSaveCloudControlsEnabled(true);
  try {
    const client = getPlayerSaveCloudClient();
    // Freeze the exact local snapshot the user chose to upload. If another
    // device wins the version race, fetch the newer cloud version and require
    // a fresh confirmation before replacing it; never silently retry an
    // overwrite that was approved against an older version.
    const local = currentLocalPlayerSave();
    let saved: Awaited<ReturnType<typeof client.put>> | null = null;
    for (let attempt = 0; attempt < 3 && !saved; attempt += 1) {
      const remote = await client.get();
      if (remote.save !== null) {
        // Never replace a cloud document that this client cannot parse.
        parsePlayerSave(JSON.stringify(remote.save));
        if (!window.confirm(getPlayerSaveCloudCopy().confirmUpload(remote.version))) return;
      }
      try {
        saved = await client.put(remote.version, local);
      } catch (error) {
        const code = error && typeof error === 'object' && 'code' in error
          ? (error as { code?: string }).code
          : undefined;
        if (code !== 'VERSION_CONFLICT' || attempt === 2) throw error;
        // Continue only after the next iteration has fetched the new version
        // and shown its own explicit overwrite confirmation.
      }
    }
    if (!saved) throw new Error('The cloud save changed repeatedly. Refresh and confirm the latest version before uploading again.');
    playerSaveCloudExists = true;
    setPlayerSaveCloudStatus(getPlayerSaveCloudCopy().uploaded(saved.version));
  } catch (error) {
    const code = error && typeof error === 'object' && 'code' in error
      ? (error as { code?: string }).code
      : undefined;
    if (code === 'VERSION_CONFLICT') {
      await refreshPlayerSaveCloudStatus();
      setPlayerSaveCloudStatus(getPlayerSaveCloudCopy().conflict, true);
    } else {
      setPlayerSaveCloudStatus(error instanceof Error ? error.message : getPlayerSaveCloudCopy().failed, true);
    }
  } finally {
    playerSaveCloudBusy = false;
    setPlayerSaveCloudControlsEnabled(Boolean(signedInUser));
  }
}

async function downloadPlayerSaveFromCloud(): Promise<void> {
  if (!signedInUser || playerSaveCloudBusy || !isOnlineAccountConfigured()) return;
  playerSaveCloudBusy = true;
  setPlayerSaveCloudControlsEnabled(true);
  try {
    const remote = await getPlayerSaveCloudClient().get();
    playerSaveCloudExists = remote.save !== null;
    if (!remote.save) {
      setPlayerSaveCloudStatus(getPlayerSaveCloudCopy().empty);
      return;
    }
    const remoteSave = parsePlayerSave(JSON.stringify(remote.save));
    const localSave = currentLocalPlayerSave();
    const localSerialized = serializePlayerSave(localSave);
    const remoteSerialized = serializePlayerSave(remoteSave);
    if (localSerialized === remoteSerialized) {
      setPlayerSaveCloudStatus(getPlayerSaveCloudCopy().alreadyCurrent);
      return;
    }
    if (!window.confirm(getPlayerSaveCloudCopy().confirmDownload(remote.version))) return;

    // The local snapshot is committed before writePlayerSave replaces the live
    // document. A quota error therefore leaves the original local save intact.
    backupPlayerSaveBeforeCloudReplace(window.localStorage, localSerialized);
    writePlayerSave(window.localStorage, remoteSave);
    setPlayerSaveCloudStatus(getPlayerSaveCloudCopy().downloaded);
    window.location.reload();
  } catch (error) {
    setPlayerSaveCloudStatus(error instanceof Error ? error.message : getPlayerSaveCloudCopy().failed, true);
  } finally {
    playerSaveCloudBusy = false;
    setPlayerSaveCloudControlsEnabled(Boolean(signedInUser));
  }
}



function setAccountStatus(message: string, isError = false): void {
  if (accountStatus) {
    accountStatus.textContent = translate(message, appLanguage);
    accountStatus.dataset.state = isError ? 'error' : 'ready';
  }
  if (cloudStatus) {
    cloudStatus.textContent = translate(message, appLanguage);
    cloudStatus.dataset.state = isError ? 'error' : 'ready';
  }
}

function renderSocialAuthOptions(): void {
  if (!accountSocialButtons) return;
  const enabledProviders = new Set(getConfiguredSocialProviders());
  accountSocialButtons.replaceChildren();
  const visibleProviders = SOCIAL_AUTH_PROVIDER_OPTIONS.filter((provider) =>
    provider.id === 'discord' || enabledProviders.has(provider.id)
  );
  for (const provider of visibleProviders) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'button button-quiet account-social-button';
    button.dataset.socialProvider = provider.id;
    if (provider.id === 'discord') button.id = 'account-discord-button';
    button.textContent = provider.translationKey;
    button.disabled = !isAuthConfigured() || !enabledProviders.has(provider.id);
    button.addEventListener('click', () => { void startSocialSignIn(provider.id, button); });
    accountSocialButtons.append(button);
  }
  if (accountSocialNote) {
    let note = 'Discord sign-in is not configured yet. Add Discord OAuth credentials to Neon Auth to enable it.';
    if (!isAuthConfigured()) note = 'Online sign-in is not configured for this build.';
    else if (enabledProviders.has('discord')) note = 'Use a verified email address on your Discord account.';
    accountSocialNote.textContent = note;
  }
  if (accountSocialButtons.parentElement) applyAppLanguage(appLanguage, accountSocialButtons.parentElement);
}

async function startSocialSignIn(provider: SocialAuthProvider, button: HTMLButtonElement): Promise<void> {
  if (!isAuthConfigured()) {
    setAccountStatus('Online sign-in is not configured for this build.', true);
    return;
  }
  if (!isSocialProviderConfigured(provider)) {
    setAccountStatus('Discord sign-in is not configured yet. Add Discord OAuth credentials to Neon Auth to enable it.', true);
    return;
  }
  const socialButtons = accountSocialButtons?.querySelectorAll<HTMLButtonElement>('[data-social-provider]') ?? [];
  for (const socialButton of socialButtons) socialButton.disabled = true;
  button.setAttribute('aria-busy', 'true');
  try {
    await signInWithSocialProvider(provider);
    setAccountStatus('Opening social sign-in…');
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not start social sign-in.';
    if (/email_not_found/i.test(message)) {
      setAccountStatus('Discord requires a verified email address.', true);
    } else if (/account_not_linked|unable_to_link_account/i.test(message)) {
      setAccountStatus('This provider account could not be linked. Sign in with your existing method and verify the account email.', true);
    } else {
      setAccountStatus(message, true);
    }
  } finally {
    button.removeAttribute('aria-busy');
    for (const socialButton of socialButtons) {
      const id = socialButton.dataset.socialProvider;
      socialButton.disabled = !isAuthConfigured() || !id || !isSocialAuthProvider(id) || !isSocialProviderConfigured(id);
    }
  }
}

function selectedCloudOption(): HTMLOptionElement | null {
  return cloudSelect?.selectedOptions[0] ?? null;
}

function setCloudControlsEnabled(enabled: boolean): void {
  const selected = selectedCloudOption();
  const hasSelection = Boolean(selected?.value);
  const role = selected?.dataset.role ?? '';
  const busy = cloudOperationInProgress;
  const canEdit = enabled && (!hasSelection || role === 'owner' || role === 'editor');
  const isOwner = enabled && (!hasSelection || role === 'owner');
  const canViewMembers = enabled && hasSelection && (role === 'owner' || role === 'editor');
  if (cloudSelect) cloudSelect.disabled = !enabled || busy;
  if (cloudSaveButton) cloudSaveButton.disabled = !canEdit || busy;
  if (cloudNewButton) cloudNewButton.disabled = !enabled || busy;
  if (cloudBackupAllButton) cloudBackupAllButton.disabled = !enabled || busy;
  if (cloudRefreshButton) cloudRefreshButton.disabled = !enabled || busy;
  if (cloudLoadButton) cloudLoadButton.disabled = !enabled || !hasSelection || busy;
  if (cloudDeleteButton) cloudDeleteButton.disabled = !enabled || !hasSelection || role !== 'owner' || busy;
  if (cloudVisibilitySelect) cloudVisibilitySelect.disabled = !enabled || !hasSelection || !isOwner || busy;
  if (cloudShareUserInput) cloudShareUserInput.disabled = !enabled || !hasSelection || role !== 'owner' || busy;
  if (cloudShareRoleSelect) cloudShareRoleSelect.disabled = !enabled || !hasSelection || role !== 'owner' || busy;
  if (cloudShareButton) cloudShareButton.disabled = !enabled || !hasSelection || role !== 'owner' || busy;
  if (cloudMembersButton) cloudMembersButton.disabled = !canViewMembers || busy;
  if (cloudRevisionsButton) cloudRevisionsButton.disabled = !enabled || !hasSelection || !(role === 'owner' || role === 'editor') || busy;
  if (cloudRevisionSelect) cloudRevisionSelect.disabled = !enabled || !hasSelection || !(role === 'owner' || role === 'editor') || busy;
  if (cloudRestoreButton) cloudRestoreButton.disabled = true;
  if (cloudPublicRefreshButton) cloudPublicRefreshButton.disabled = !enabled || busy;
  if (cloudPublicSelect) cloudPublicSelect.disabled = !enabled || busy;
  if (cloudPublicLoadButton) cloudPublicLoadButton.disabled = !enabled || !cloudPublicSelect?.value || busy;
}

function resetCloudWorldDetails(): void {
  cloudMemberList?.replaceChildren();
  if (cloudRevisionSelect) cloudRevisionSelect.replaceChildren();
  if (cloudRestoreButton) cloudRestoreButton.disabled = true;
}

async function refreshCloudWorldList(): Promise<void> {
  if (!signedInUser || !cloudSelect) return;
  const selectedBefore = cloudSelect.value ||
    window.localStorage.getItem(CLOUD_SELECTED_WORLD_KEY) || '';
  try {
    const worlds = await getCloudWorldsClient().list();
    cloudSelect.replaceChildren();
    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = worlds.length ? 'Select a cloud world…' : 'No cloud worlds yet';
    placeholder.disabled = worlds.length > 0;
    placeholder.selected = true;
    cloudSelect.append(placeholder);
    for (const world of worlds) {
      const option = document.createElement('option');
      option.value = world.id;
      option.textContent = world.name + ' · v' + world.version;
      option.dataset.version = String(world.version);
      option.dataset.role = world.role ?? '';
      option.dataset.visibility = world.visibility;
      option.dataset.ownerId = world.ownerId;
      cloudSelect.append(option);
    }
    if (selectedBefore && worlds.some((world) => world.id === selectedBefore)) {
      cloudSelect.value = selectedBefore;
    } else {
      cloudSelect.value = '';
    }
    const selected = worlds.find((world) => world.id === cloudSelect.value);
    if (selected) {
      window.localStorage.setItem(CLOUD_SELECTED_WORLD_KEY, selected.id);
      if (cloudVisibilitySelect) cloudVisibilitySelect.value = selected.visibility;
    } else {
      window.localStorage.removeItem(CLOUD_SELECTED_WORLD_KEY);
      if (cloudVisibilitySelect) cloudVisibilitySelect.value = 'private';
      resetCloudWorldDetails();
    }
    setCloudControlsEnabled(true);
    if (cloudStatus) {
      cloudStatus.textContent = worlds.length
        ? worlds.length + ' online worlds · select one to load, edit, share or restore'
        : 'No cloud worlds yet. Create a cloud copy or back up all local worlds.';
      cloudStatus.dataset.state = 'ready';
    }
  } catch (error) {
    setAccountStatus(error instanceof Error ? error.message : 'Could not load cloud worlds.', true);
    setCloudControlsEnabled(false);
  }
}

async function refreshAccountState(): Promise<void> {
  try {
    const auth = getAuthClient();
    const result = await auth.getSession();
    if (result.error) throw result.error;
    const sessionData = result.data as { user?: { name?: string; email?: string } } | null;
    signedInUser = sessionData?.user ?? null;
    if (signedInUser) {
      const label = signedInUser.name || signedInUser.email || 'Signed in';
      if (accountButton) accountButton.textContent = label.length > 18 ? label.slice(0, 16) + '…' : label;
      if (accountUserLabel) accountUserLabel.textContent = label;
      if (accountForm) accountForm.hidden = true;
      if (accountSignedIn) accountSignedIn.hidden = false;
      if (cloudAccountState) cloudAccountState.textContent = 'SIGNED IN';
      setCloudControlsEnabled(true);
      await Promise.all([refreshCloudWorldList(), refreshPlayerSaveCloudStatus(), refreshPlayerSafetyState()]);
    } else {
      if (accountButton) accountButton.textContent = translate('Sign in', appLanguage);
      if (accountForm) accountForm.hidden = false;
      if (accountSignedIn) accountSignedIn.hidden = true;
      if (cloudAccountState) cloudAccountState.textContent = 'OFFLINE';
      setCloudControlsEnabled(false);
      await Promise.all([refreshPlayerSaveCloudStatus(), refreshPlayerSafetyState()]);
      if (cloudSelect) cloudSelect.replaceChildren();
      if (cloudLoadButton) cloudLoadButton.disabled = true;
      setAccountStatus('Sign in to back up worlds and use them on other devices.');
    }
  } catch (error) {
    signedInUser = null;
    if (accountButton) accountButton.textContent = 'Sign in';
    if (accountForm) accountForm.hidden = false;
    if (accountSignedIn) accountSignedIn.hidden = true;
    if (cloudAccountState) cloudAccountState.textContent = 'NOT CONFIGURED';
    setCloudControlsEnabled(false);
    await Promise.all([refreshPlayerSaveCloudStatus(), refreshPlayerSafetyState()]);
    const message = error instanceof Error ? error.message : 'Neon Auth is not available.';
    setAccountStatus(message, true);
  }
}

async function requestCurrentWorldExport(): Promise<{ fileName: string; serialized: string }> {
  return new Promise((resolve, reject) => {
    const timeout = window.setTimeout(() => {
      pendingCloudExport = null;
      reject(new Error('The active world could not be read for cloud save.'));
    }, 5000);
    pendingCloudExport = (detail) => {
      window.clearTimeout(timeout);
      resolve(detail);
    };
    dispatch('astrix:world-export', true);
  });
}

async function requestCurrentWorkspaceExport(): Promise<{ fileName: string; serialized: string }> {
  return new Promise((resolve, reject) => {
    const timeout = window.setTimeout(() => {
      pendingCloudWorkspaceExport = null;
      reject(new Error('The complete local workspace could not be read for cloud backup.'));
    }, 5000);
    pendingCloudWorkspaceExport = (detail) => {
      window.clearTimeout(timeout);
      resolve(detail);
    };
    dispatch('astrix:workspace-export', true);
  });
}

function requireCloudAccount(): boolean {
  if (signedInUser) return true;
  setAccountStatus('Sign in before using cloud worlds.', true);
  accountDialog?.showModal();
  return false;
}

async function createCloudWorldFromExport(
  exported: { fileName: string; serialized: string },
  nameOverride?: string,
  visibility: 'private' | 'unlisted' | 'public' = 'private'
): Promise<string> {
  const document = JSON.parse(exported.serialized) as unknown;
  const created = await getCloudWorldsClient().create({
    name: nameOverride ?? exported.fileName,
    description: nameOverride === 'Pocket Worlds Backup'
      ? 'Complete local workspace backup from ASTRIX Pocket Worlds'
      : 'Saved from ASTRIX Pocket Worlds',
    visibility,
    document
  });
  return created.id;
}

async function createNewCloudWorld(): Promise<void> {
  if (!requireCloudAccount() || !cloudNewButton) return;
  cloudNewButton.disabled = true;
  try {
    const exported = await requestCurrentWorldExport();
    const id = await createCloudWorldFromExport(exported);
    window.localStorage.setItem(CLOUD_SELECTED_WORLD_KEY, id);
    await refreshCloudWorldList();
    if (cloudSelect) cloudSelect.value = id;
    setCloudControlsEnabled(true);
    setAccountStatus('A new cloud world was created. Your previous cloud worlds were left unchanged.');
  } catch (error) {
    setAccountStatus(error instanceof Error ? error.message : 'Could not create a cloud world.', true);
  } finally {
    setCloudControlsEnabled(Boolean(signedInUser));
  }
}

async function backupAllLocalWorldsToCloud(): Promise<void> {
  if (!requireCloudAccount() || !cloudBackupAllButton) return;
  cloudBackupAllButton.disabled = true;
  try {
    const exported = await requestCurrentWorkspaceExport();
    const id = await createCloudWorldFromExport(exported, 'Pocket Worlds Backup', 'private');
    window.localStorage.setItem(CLOUD_SELECTED_WORLD_KEY, id);
    await refreshCloudWorldList();
    if (cloudSelect) cloudSelect.value = id;
    setCloudControlsEnabled(true);
    setAccountStatus('All local worlds were backed up together. The original local workspace remains unchanged.');
  } catch (error) {
    setAccountStatus(error instanceof Error ? error.message : 'Could not back up the complete workspace.', true);
  } finally {
    setCloudControlsEnabled(Boolean(signedInUser));
  }
}

async function saveCurrentWorldToCloud(): Promise<void> {
  if (!requireCloudAccount() || !cloudSaveButton || cloudOperationInProgress) return;

  // Capture the selected destination before the asynchronous export. Never
  // let a later UI selection redirect this snapshot to another cloud world.
  const selectedOption = selectedCloudOption();
  const selectedId = selectedOption?.value ?? '';
  const selectedRole = selectedOption?.dataset.role ?? '';
  const baseVersion = selectedId ? Number(selectedOption?.dataset.version) : null;
  const selectedVisibility = cloudVisibilitySelect?.value === 'public' ||
    cloudVisibilitySelect?.value === 'unlisted'
      ? cloudVisibilitySelect.value
      : 'private';

  if (selectedId && selectedRole !== 'owner' && selectedRole !== 'editor') {
    setAccountStatus('Select a cloud world you own or can edit before saving.', true);
    return;
  }
  if (selectedId && (!Number.isInteger(baseVersion) || (baseVersion ?? 0) < 1)) {
    setAccountStatus('Refresh your cloud-world list before saving this world.', true);
    return;
  }

  cloudOperationInProgress = true;
  setCloudControlsEnabled(Boolean(signedInUser));
  if (cloudStatus) cloudStatus.textContent = 'Preparing a snapshot of the current world…';
  try {
    const exported = await requestCurrentWorldExport();
    const document = JSON.parse(exported.serialized) as unknown;
    let saved;
    if (selectedId) {
      // Re-read the remote item immediately before writing. This verifies the
      // live permission/version and prevents replacing a full workspace
      // backup (or an unknown future document type) with one world snapshot.
      const remote = await getCloudWorldsClient().get(selectedId);
      if (remote.role !== 'owner' && remote.role !== 'editor') {
        throw new CloudWorldApiError('You no longer have permission to edit this cloud world.', 403, 'FORBIDDEN');
      }
      if (remote.version !== baseVersion) {
        throw new CloudWorldApiError(
          'This cloud world changed on another device. Refresh it before saving.',
          409,
          'VERSION_CONFLICT',
          remote.version
        );
      }
      if (!isValidWorldDocument(remote.document)) {
        throw new Error('This item is a full workspace backup or an unsupported document. Create a separate cloud world instead of overwriting it with a single-world save.');
      }
      saved = await getCloudWorldsClient().save(selectedId, {
        baseVersion: remote.version,
        document,
        name: exported.fileName,
        ...(remote.role === 'owner' ? { visibility: selectedVisibility } : {})
      });
    } else {
      saved = await getCloudWorldsClient().create({
        name: exported.fileName,
        description: 'Saved from ASTRIX Pocket Worlds',
        visibility: selectedVisibility,
        document
      });
    }
    window.localStorage.setItem(CLOUD_SELECTED_WORLD_KEY, saved.id);
    await refreshCloudWorldList();
    if (cloudSelect) cloudSelect.value = saved.id;
    setStatus('Cloud backup saved · version ' + saved.version);
    setAccountStatus(translate('Cloud backup saved successfully · version {version}', appLanguage, { version: saved.version }));
  } catch (error) {
    if (error instanceof CloudWorldApiError && error.status === 409) {
      const current = error.currentVersion ? ' Server version: ' + error.currentVersion + '.' : '';
      setAccountStatus('This world changed on another device. Refresh the cloud list and load the latest version before saving again.' + current, true);
    } else {
      setAccountStatus(error instanceof Error ? error.message : 'Cloud save failed.', true);
    }
  } finally {
    cloudOperationInProgress = false;
    setCloudControlsEnabled(Boolean(signedInUser));
  }
}

async function loadCloudWorld(id: string, replacePrompt: string): Promise<void> {
  const remote = await getCloudWorldsClient().get(id);
  if (!window.confirm(replacePrompt.replace('{name}', remote.name))) return;
  dispatch('astrix:world-import', JSON.stringify(remote.document));
  setStatus(translate('Loaded cloud world · version {version}', appLanguage, { version: remote.version }));
  setAccountStatus('Loaded "' + remote.name + '" from the cloud.');
}

async function loadSelectedCloudWorld(): Promise<void> {
  const id = cloudSelect?.value;
  if (!id || !requireCloudAccount()) return;
  if (cloudLoadButton) cloudLoadButton.disabled = true;
  try {
    await loadCloudWorld(
      id,
      'Load "{name}" from the cloud and replace the current local workspace? The local copy remains on this device.'
    );
  } catch (error) {
    setAccountStatus(error instanceof Error ? error.message : 'Could not load this cloud world.', true);
  } finally {
    setCloudControlsEnabled(Boolean(signedInUser));
  }
}

async function deleteSelectedCloudWorld(): Promise<void> {
  const option = selectedCloudOption();
  if (!option?.value || !requireCloudAccount()) return;
  if (option.dataset.role !== 'owner') {
    setAccountStatus('Only the world owner can delete a cloud world.', true);
    return;
  }
  if (!window.confirm('Delete "' + option.textContent + '" from cloud storage? This cannot be undone from the game.')) return;
  try {
    await getCloudWorldsClient().delete(option.value);
    window.localStorage.removeItem(CLOUD_SELECTED_WORLD_KEY);
    resetCloudWorldDetails();
    await refreshCloudWorldList();
    setAccountStatus('Cloud world deleted. Your local worlds were not changed.');
  } catch (error) {
    setAccountStatus(error instanceof Error ? error.message : 'Could not delete this cloud world.', true);
  }
}

async function refreshSelectedCloudRevisions(): Promise<void> {
  const option = selectedCloudOption();
  if (!option?.value || !requireCloudAccount()) return;
  if (cloudRevisionsButton) cloudRevisionsButton.disabled = true;
  try {
    const revisions = await getCloudWorldsClient().revisions(option.value);
    if (cloudRevisionSelect) {
      cloudRevisionSelect.replaceChildren();
      const placeholder = document.createElement('option');
      placeholder.value = '';
      placeholder.textContent = 'Choose a saved version…';
      cloudRevisionSelect.append(placeholder);
      for (const revision of revisions) {
        const item = document.createElement('option');
        item.value = String(revision.version);
        item.textContent = 'Version ' + revision.version + ' · ' +
          new Date(revision.created_at).toLocaleString() + ' · ' + revision.created_by.slice(0, 8);
        cloudRevisionSelect.append(item);
      }
    }
    setAccountStatus(revisions.length + ' saved revisions loaded.');
  } catch (error) {
    setAccountStatus(error instanceof Error ? error.message : 'Could not load revision history.', true);
  } finally {
    setCloudControlsEnabled(Boolean(signedInUser));
    if (cloudRevisionSelect) cloudRevisionSelect.disabled = !signedInUser || !selectedCloudOption()?.value;
  }
}

async function restoreSelectedCloudRevision(): Promise<void> {
  const option = selectedCloudOption();
  const targetVersion = Number(cloudRevisionSelect?.value);
  const baseVersion = Number(option?.dataset.version);
  if (!option?.value || !Number.isInteger(targetVersion) || targetVersion < 1 ||
      !Number.isInteger(baseVersion) || baseVersion < 1 || !requireCloudAccount()) return;
  if (targetVersion === baseVersion) {
    setAccountStatus('This is already the current version.', true);
    return;
  }
  if (!window.confirm('Restore version ' + targetVersion + '? A new revision will be created and the current cloud version will remain in history.')) return;
  try {
    const restored = await getCloudWorldsClient().restore(option.value, baseVersion, targetVersion);
    dispatch('astrix:world-import', JSON.stringify(restored.document));
    await refreshCloudWorldList();
    if (cloudSelect) cloudSelect.value = restored.id;
    setAccountStatus('Cloud revision restored as version ' + restored.version + '.');
  } catch (error) {
    setAccountStatus(error instanceof Error ? error.message : 'Could not restore this revision.', true);
  }
}

async function refreshSelectedCloudMembers(): Promise<void> {
  const option = selectedCloudOption();
  const worldId = option?.value ?? '';
  const role = option?.dataset.role ?? '';
  const ownerId = option?.dataset.ownerId ?? '';
  if (!worldId || !requireCloudAccount()) return;
  if (role !== 'owner' && role !== 'editor') {
    setAccountStatus('Only owners and editors can view shared members.', true);
    return;
  }
  if (cloudMembersButton) cloudMembersButton.disabled = true;
  try {
    const members = await getCloudWorldsClient().members(worldId);
    if (cloudSelect?.value !== worldId || !cloudMemberList) return;
    cloudMemberList.replaceChildren();
    if (!members.length) {
      const empty = document.createElement('p');
      empty.className = 'cloud-empty-note';
      empty.textContent = 'No shared members yet.';
      cloudMemberList.append(empty);
      return;
    }
    for (const member of members) {
      const row = document.createElement('div');
      row.className = 'cloud-member-row';
      const label = document.createElement('span');
      label.textContent = member.user_id + ' · ' + member.role;
      row.append(label);
      if (role === 'owner' && member.user_id !== ownerId) {
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'cloud-member-remove';
        remove.dataset.memberUserId = member.user_id;
        remove.textContent = 'Remove';
        row.append(remove);
      }
      cloudMemberList.append(row);
    }
  } catch (error) {
    setAccountStatus(error instanceof Error ? error.message : 'Could not load shared members.', true);
  } finally {
    setCloudControlsEnabled(Boolean(signedInUser));
  }
}

async function shareSelectedCloudWorld(): Promise<void> {
  const option = selectedCloudOption();
  const targetUserId = cloudShareUserInput?.value.trim() ?? '';
  const role = cloudShareRoleSelect?.value;
  if (!option?.value || !requireCloudAccount()) return;
  if (option.dataset.role !== 'owner') {
    setAccountStatus('Only the world owner can invite or change members.', true);
    return;
  }
  if (!targetUserId || targetUserId.length > 200 || (role !== 'editor' && role !== 'visitor')) {
    setAccountStatus('Enter a valid account user ID and a sharing role.', true);
    return;
  }
  try {
    await getCloudWorldsClient().share(option.value, targetUserId, role);
    if (cloudShareUserInput) cloudShareUserInput.value = '';
    await refreshSelectedCloudMembers();
    setAccountStatus('World access updated for the selected account.');
  } catch (error) {
    setAccountStatus(error instanceof Error ? error.message : 'Could not share this cloud world.', true);
  }
}

cloudMemberList?.addEventListener('click', (event) => {
  const target = event.target instanceof Element
    ? event.target.closest<HTMLButtonElement>('[data-member-user-id]')
    : null;
  const userId = target?.dataset.memberUserId;
  const worldId = cloudSelect?.value;
  if (!userId || !worldId || !requireCloudAccount()) return;
  void getCloudWorldsClient().removeMember(worldId, userId)
    .then(() => refreshSelectedCloudMembers())
    .then(() => setAccountStatus('Shared member removed.'))
    .catch((error) => setAccountStatus(error instanceof Error ? error.message : 'Could not remove this member.', true));
});

async function refreshPublicCloudWorlds(): Promise<void> {
  if (!requireCloudAccount() || !cloudPublicSelect) return;
  if (cloudPublicRefreshButton) cloudPublicRefreshButton.disabled = true;
  try {
    const worlds = await getCloudWorldsClient().listPublic();
    cloudPublicSelect.replaceChildren();
    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = worlds.length ? 'Choose a public world…' : 'No public worlds found';
    cloudPublicSelect.append(placeholder);
    for (const world of worlds) {
      const option = document.createElement('option');
      option.value = world.id;
      option.textContent = world.name + ' · v' + world.version;
      cloudPublicSelect.append(option);
    }
    if (cloudPublicLoadButton) cloudPublicLoadButton.disabled = !worlds.length;
    setAccountStatus(worlds.length + ' public worlds discovered.');
  } catch (error) {
    setAccountStatus(error instanceof Error ? error.message : 'Could not discover public worlds.', true);
  } finally {
    if (cloudPublicRefreshButton) cloudPublicRefreshButton.disabled = !signedInUser;
  }
}

async function visitSelectedPublicCloudWorld(): Promise<void> {
  const id = cloudPublicSelect?.value;
  if (!id || !requireCloudAccount()) return;
  if (cloudPublicLoadButton) cloudPublicLoadButton.disabled = true;
  try {
    await loadCloudWorld(
      id,
      'Visit public world "{name}" and replace the current local workspace? Your local copy remains on this device.'
    );
  } catch (error) {
    setAccountStatus(error instanceof Error ? error.message : 'Could not open this public world.', true);
  } finally {
    if (cloudPublicLoadButton) cloudPublicLoadButton.disabled = !signedInUser || !cloudPublicSelect?.value;
  }
}

accountButton?.addEventListener('click', () => {
  accountDialog?.showModal();
});
accountCloseButton?.addEventListener('click', () => accountDialog?.close());
accountDialog?.addEventListener('click', (event) => {
  if (event.target === accountDialog) accountDialog.close();
});
accountForm?.addEventListener('submit', (event) => event.preventDefault());
accountSignInButton?.addEventListener('click', async () => {
  const email = accountEmailInput?.value.trim() ?? '';
  const password = accountPasswordInput?.value ?? '';
  if (!email || !password) {
    setAccountStatus('Enter your email and password.', true);
    return;
  }
  accountSignInButton.disabled = true;
  try {
    const result = await getAuthClient().signIn.email({ email, password });
    if (result.error) throw result.error;
    setAccountStatus('Signed in successfully.');
    await refreshAccountState();
    accountDialog?.close();
  } catch (error) {
    setAccountStatus(error instanceof Error ? error.message : 'Could not sign in.', true);
  } finally {
    accountSignInButton.disabled = false;
  }
});
accountSignUpButton?.addEventListener('click', async () => {
  const email = accountEmailInput?.value.trim() ?? '';
  const password = accountPasswordInput?.value ?? '';
  const name = accountNameInput?.value.trim() || email.split('@')[0] || 'Wanderer';
  if (!email || !password) {
    setAccountStatus('Enter your email and password to create an account.', true);
    return;
  }
  if (password.length < 8) {
    setAccountStatus('Your password must contain at least 8 characters.', true);
    return;
  }
  accountSignUpButton.disabled = true;
  try {
    const result = await getAuthClient().signUp.email({ email, password, name });
    if (result.error) throw result.error;
    setAccountStatus('Account created. You can now sign in.');
    await refreshAccountState();
    if (signedInUser) accountDialog?.close();
    else if (accountPasswordInput) accountPasswordInput.value = '';
  } catch (error) {
    setAccountStatus(error instanceof Error ? error.message : 'Could not create your account.', true);
  } finally {
    accountSignUpButton.disabled = false;
  }
});
accountSignOutButton?.addEventListener('click', async () => {
  if (accountSignOutButton) accountSignOutButton.disabled = true;
  try {
    // Close account-bound realtime sockets before ending the browser session.
    lobbyPresenceClient?.leave();
    lobbyPresenceClient = null;
    lobbyPresenceJoining = false;
    voiceClient?.leave();
    const result = await getAuthClient().signOut();
    if (result.error) throw result.error;
    window.localStorage.removeItem(CLOUD_SELECTED_WORLD_KEY);
    setAccountStatus('You have signed out. Your local worlds are unchanged.');
    await refreshAccountState();
  } catch (error) {
    setAccountStatus(error instanceof Error ? error.message : 'Could not sign out.', true);
  } finally {
    if (accountSignOutButton) accountSignOutButton.disabled = false;
  }
});
playerSaveCloudRefreshButton?.addEventListener('click', () => { void refreshPlayerSaveCloudStatus(); });
playerSaveCloudUploadButton?.addEventListener('click', () => { void uploadLocalPlayerSaveToCloud(); });
playerSaveCloudDownloadButton?.addEventListener('click', () => { void downloadPlayerSaveFromCloud(); });
cloudSaveButton?.addEventListener('click', () => { void saveCurrentWorldToCloud(); });
cloudNewButton?.addEventListener('click', () => { void createNewCloudWorld(); });
cloudBackupAllButton?.addEventListener('click', () => { void backupAllLocalWorldsToCloud(); });
cloudRefreshButton?.addEventListener('click', () => { void refreshCloudWorldList(); });
cloudLoadButton?.addEventListener('click', () => { void loadSelectedCloudWorld(); });
cloudDeleteButton?.addEventListener('click', () => { void deleteSelectedCloudWorld(); });
cloudShareButton?.addEventListener('click', () => { void shareSelectedCloudWorld(); });
cloudMembersButton?.addEventListener('click', () => { void refreshSelectedCloudMembers(); });
cloudRevisionsButton?.addEventListener('click', () => { void refreshSelectedCloudRevisions(); });
cloudRestoreButton?.addEventListener('click', () => { void restoreSelectedCloudRevision(); });
cloudPublicRefreshButton?.addEventListener('click', () => { void refreshPublicCloudWorlds(); });
cloudPublicLoadButton?.addEventListener('click', () => { void visitSelectedPublicCloudWorld(); });
cloudRevisionSelect?.addEventListener('change', () => {
  const target = Number(cloudRevisionSelect.value);
  const current = Number(selectedCloudOption()?.dataset.version);
  if (cloudRestoreButton) {
    cloudRestoreButton.disabled = !signedInUser || !Number.isInteger(target) ||
      target < 1 || !Number.isInteger(current) || target === current;
  }
});
cloudPublicSelect?.addEventListener('change', () => {
  if (cloudPublicLoadButton) cloudPublicLoadButton.disabled = !signedInUser || !cloudPublicSelect.value;
});
cloudSelect?.addEventListener('change', () => {
  const value = cloudSelect.value;
  const option = selectedCloudOption();
  if (value) window.localStorage.setItem(CLOUD_SELECTED_WORLD_KEY, value);
  else window.localStorage.removeItem(CLOUD_SELECTED_WORLD_KEY);
  if (cloudVisibilitySelect) cloudVisibilitySelect.value = option?.dataset.visibility ?? 'private';
  resetCloudWorldDetails();
  setCloudControlsEnabled(Boolean(signedInUser));
});

renderSocialAuthOptions();
void refreshAccountState();

if (import.meta.hot) {
  import.meta.hot.dispose(() => game?.destroy(true));
}


characterCloudRefreshButton?.addEventListener('click', () => void refreshCloudCharacterImages());
characterCloudSelect?.addEventListener('change', () => {
  const selected = characterCloudAssets.find((asset) => asset.id === selectedCloudAssetId());
  if (characterCloudDownloadButton) characterCloudDownloadButton.disabled = !selected || selected.status !== 'ready';
  if (characterCloudDeleteButton) characterCloudDeleteButton.disabled = !selected;
});
characterCloudDownloadButton?.addEventListener('click', () => void downloadSelectedCloudCharacterImage());
characterCloudDeleteButton?.addEventListener('click', () => void deleteSelectedCloudCharacterImage());
if (characterCloudRefreshButton) {
  characterCloudRefreshButton.disabled = !isOnlineAccountConfigured();
  if (!isOnlineAccountConfigured()) {
    void refreshCloudCharacterImages();
  }
}
