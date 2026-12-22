import Phaser from 'phaser';
import {
  isValidWorldDocument,
  type DecorationType,
  type TileType,
  type WorldDocument
} from '../core/world';
import {
  findAvatarSpawn,
  findNearbyDecoration,
  moveAvatar,
  type AvatarDirection,
  type AvatarPosition
} from '../core/world-avatar';
import {
  createDefaultPlayerProfile,
  getSavedPlayerPosition,
  parsePlayerProfile,
  PLAYER_PROFILE_STORAGE_KEY,
  serializePlayerProfile,
  withPlayerAvatar,
  withPlayerPosition,
  type PlayerProfile
} from '../core/player-profile';
import { listCharacterImages } from '../storage/characterAssetStore';
import { drawPixelCharacter, getWorldCharacter, getWorldCharacterDialogue, isWorldCharacterId, WORLD_CHARACTERS } from './world-characters';
import { getNpcAmbientDialogue, getNpcEmoteResponse, getNpcLocalizedDialogue, type NpcChatLanguage, type NpcEmote } from './npc-chat';
import { getWorldAtmosphere } from './world-atmosphere';
import { getNpcWanderDestination } from './npc-routines';
import { getCenteredWorldBounds } from '../core/camera-bounds';
import { getSavedAppLanguage, isAppLanguage } from './language';
import { MULTIVERSE_GATEWAYS } from './multiverse-lobby';
import { type LobbyPlayer, type LobbyEmote } from './lobby-presence';

const TILE_SIZE = 32;
const TILE_COLORS: Record<TileType, number> = {
  grass: 0x75a85b,
  water: 0x4e9eaa,
  stone: 0x929b91,
  sand: 0xd9bd78
};

interface PlaySceneData {
  world?: unknown;
}

interface RemotePlayerVisual {
  container: Phaser.GameObjects.Container;
  graphic: Phaser.GameObjects.Graphics;
  label: Phaser.GameObjects.Text;
  x: number;
  y: number;
  emoteVersion: number;
}

function dispatchWindowEvent<T>(name: string, detail: T): void {
  window.dispatchEvent(new CustomEvent<T>(name, { detail }));
}

const INTERACTION_COPY: Record<DecorationType, string> = {
  tree: 'A quiet tree. Its leaves move gently in the breeze.',
  house: 'A small home. It is not open yet, but it feels welcoming.',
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

export class PlayScene extends Phaser.Scene {
  private world!: WorldDocument;
  private position!: AvatarPosition;
  private worldGraphics!: Phaser.GameObjects.Graphics;
  private npcGraphics = new Map<string, Phaser.GameObjects.Graphics>();
  private remotePlayers = new Map<string, RemotePlayerVisual>();
  private avatarGraphics!: Phaser.GameObjects.Graphics;
  private avatarImage?: Phaser.GameObjects.Image;
  private avatarTextureKey?: string;
  private profile: PlayerProfile = createDefaultPlayerProfile();
  private dialogueProgress = new Map<string, number>();
  private atmosphereTimer?: Phaser.Time.TimerEvent;
  private npcIdleTimer?: Phaser.Time.TimerEvent;
  private npcHomePositions = new Map<string, AvatarPosition>();
  private npcWanderSteps = new Map<string, number>();
  private npcWanderCursor = 0;
  private isShuttingDown = false;
  private npcLanguage: NpcChatLanguage = 'en';

  constructor() {
    super({ key: 'PlayScene' });
  }

  create(data: PlaySceneData = {}): void {
    this.isShuttingDown = false;
    this.npcLanguage = getSavedAppLanguage();
    this.avatarImage = undefined;
    this.avatarTextureKey = undefined;
    if (!isValidWorldDocument(data?.world)) {
      dispatchWindowEvent('astrix:world-status', { message: 'Could not open Play Mode: the active world is invalid.' });
      this.scene.start('WorldScene');
      return;
    }

    // Keep simulation movement ephemeral: NPCs can wander in Play Mode without
    // mutating the saved editor document or creating accidental save changes.
    this.world = copyWorldForPlay(data.world);
    this.npcHomePositions.clear();
    this.npcWanderSteps.clear();
    for (const graphic of this.npcGraphics.values()) graphic.destroy();
    this.npcGraphics.clear();
    this.npcWanderCursor = 0;
    for (const decoration of this.world.decorations) {
      if (!isNpcDecoration(decoration)) continue;
      this.npcHomePositions.set(decoration.id, { x: decoration.x, y: decoration.y });
      this.npcWanderSteps.set(decoration.id, 0);
    }
    this.profile = this.loadPlayerProfile();
    this.position = getSavedPlayerPosition(this.profile, this.world) ?? findAvatarSpawn(this.world);
    this.worldGraphics = this.add.graphics().setDepth(0);
    this.avatarGraphics = this.add.graphics().setDepth(2);

    this.drawWorld();
    this.drawNpcCharacters();
    this.drawAvatar();
    this.persistPlayerPosition();
    void this.loadPlayerAvatar();
    this.updateCameraBounds();
    this.centerCamera();
    this.updateWorldAtmosphere();
    this.atmosphereTimer = this.time.addEvent({ delay: 30_000, loop: true, callback: this.updateWorldAtmosphere });
    this.npcIdleTimer = this.time.addEvent({ delay: 6_000, loop: true, callback: this.updateNpcIdleRoutines });

    this.input.keyboard?.on('keydown', this.onKeyDown);
    window.addEventListener('astrix:play-move', this.onPlayMove);
    window.addEventListener('astrix:play-interact', this.onPlayInteract);
    window.addEventListener('astrix:play-emote', this.onPlayEmote);
    window.addEventListener('astrix:play-language', this.onPlayLanguage);
    window.addEventListener('astrix:play-exit', this.onPlayExit);
    window.addEventListener('astrix:lobby-players', this.onLobbyPlayers);
    window.addEventListener('astrix:lobby-player-joined', this.onLobbyPlayerJoined);
    window.addEventListener('astrix:lobby-player-moved', this.onLobbyPlayerMoved);
    window.addEventListener('astrix:lobby-player-left', this.onLobbyPlayerLeft);
    window.addEventListener('astrix:lobby-player-emote', this.onLobbyPlayerEmote);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.removeWindowListeners);

    dispatchWindowEvent('astrix:play-lobby-state', { active: this.world.id === 'astrix-multiverse-lobby' });
    dispatchWindowEvent('astrix:play-state', { active: true });
    this.emitPosition();
    dispatchWindowEvent('astrix:play-interaction', {
      message: 'Explore your world. Use WASD or arrow keys to move; press E near an object to interact.'
    });
  }

  private updateWorldAtmosphere = (): void => {
    const atmosphere = getWorldAtmosphere(new Date(), this.world.id);
    dispatchWindowEvent('astrix:play-atmosphere', { ...atmosphere, worldId: this.world.id });
  };

  private onKeyDown = (event: KeyboardEvent): void => {
    const target = event.target;
    if (target instanceof HTMLElement && (
      target.isContentEditable ||
      ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
    )) return;
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;

    const key = event.key.toLowerCase();
    const direction: Record<string, AvatarDirection> = {
      arrowup: 'up',
      w: 'up',
      arrowdown: 'down',
      s: 'down',
      arrowleft: 'left',
      a: 'left',
      arrowright: 'right',
      d: 'right'
    };
    if (direction[key]) {
      event.preventDefault();
      this.move(direction[key]);
    } else if (key === 'e' || key === 'enter') {
      event.preventDefault();
      this.interact();
    } else if (key === 'escape') {
      event.preventDefault();
      this.exitToBuild();
    }
  };

  private onPlayMove = (event: Event): void => {
    const direction = (event as CustomEvent<AvatarDirection>).detail;
    if (direction === 'up' || direction === 'down' || direction === 'left' || direction === 'right') {
      this.move(direction);
    }
  };

  private onPlayInteract = (): void => {
    this.interact();
  };

  private onPlayEmote = (event: Event): void => {
    const emote = (event as CustomEvent<NpcEmote>).detail;
    if (emote !== 'wave' && emote !== 'heart' && emote !== 'dance' && emote !== 'cheer') return;
    const target = findNearbyDecoration(this.world, this.position, 1);
    if (target && (target.type === 'npc' || isWorldCharacterId(target.type))) {
      const characterId = target.type === 'npc' ? 'npc_mira' : target.type;
      const character = getWorldCharacter(characterId);
      dispatchWindowEvent('astrix:play-interaction', {
        id: target.id,
        type: target.type,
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

  private onPlayLanguage = (event: Event): void => {
    const language = (event as CustomEvent<NpcChatLanguage>).detail;
    if (isAppLanguage(language)) this.npcLanguage = language;
  };

  private onPlayExit = (): void => {
    this.exitToBuild();
  };

  private move(direction: AvatarDirection): void {
    const next = moveAvatar(this.world, this.position, direction);
    if (next.x === this.position.x && next.y === this.position.y) return;
    this.position = next;
    this.drawAvatar();
    this.centerCamera();
    this.persistPlayerPosition();
    this.emitPosition();
  }

  private interact(): void {
    // NPCs can take one or two idle steps away from their home tile. Keep
    // interactions forgiving so a resident remains approachable after a short wander.
    const target = findNearbyDecoration(this.world, this.position, 2);
    if (!target) {
      dispatchWindowEvent('astrix:play-interaction', {
        message: 'There is nothing close enough to interact with.'
      });
      return;
    }
    if (target.type === 'portal') {
      const gatewayId = target.id.replace(/^lobby-portal-/, '');
      const gateway = MULTIVERSE_GATEWAYS.find((item) => item.id === gatewayId);
      if (gateway) {
        if (gateway.id === 'storybook') {
          dispatchWindowEvent('astrix:lobby-open-storybook', true);
        }
        const status = gateway.destinationReady
          ? 'This area is part of the local prototype. Its complete multiplayer destination is not connected yet.'
          : gateway.id === 'voice'
            ? 'Voice Plaza is a preview. Real-time voice requires the shared multiplayer and voice service to be configured.'
            : 'Gateway preview only. The destination world has not been connected yet.';
        dispatchWindowEvent('astrix:lobby-gateway', {
          id: gateway.id,
          title: gateway.title,
          subtitle: gateway.subtitle,
          zone: gateway.zone,
          destinationReady: gateway.destinationReady,
          message: gateway.title + ' · ' + gateway.subtitle + ' ' + status
        });
        return;
      }
    }
    if (target.type === 'npc' || isWorldCharacterId(target.type)) {
      const characterId = target.type === 'npc' ? 'npc_mira' : target.type;
      const character = getWorldCharacter(characterId);
      const dialogue = this.npcLanguage === 'en' || this.npcLanguage === 'vi'
        ? getWorldCharacterDialogue(characterId)
        : getNpcLocalizedDialogue(characterId, this.npcLanguage);
      const lines = [...dialogue, getNpcAmbientDialogue(characterId, this.world.id, new Date(), this.npcLanguage)];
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
      position: { x: target.x, y: target.y },
      message: INTERACTION_COPY[target.type]
    });
  }

  private exitToBuild(): void {
    this.scene.start('WorldScene');
  }

  private drawWorld(): void {
    this.worldGraphics.clear();
    for (let y = 0; y < this.world.height; y += 1) {
      for (let x = 0; x < this.world.width; x += 1) {
        const tile = this.world.tiles[y][x];
        this.worldGraphics.fillStyle(TILE_COLORS[tile], 1);
        this.worldGraphics.fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
      }
    }

    for (const decoration of this.world.decorations) {
      const centerX = (decoration.x + 0.5) * TILE_SIZE;
      const centerY = (decoration.y + 0.5) * TILE_SIZE;
      if (decoration.type === 'tree') {
        this.worldGraphics.fillStyle(0x79563b, 1);
        this.worldGraphics.fillRect(centerX - 3, centerY + 1, 6, 13);
        this.worldGraphics.fillStyle(0x32694b, 1);
        this.worldGraphics.fillCircle(centerX, centerY - 5, 12);
        this.worldGraphics.fillStyle(0x4d8a57, 1);
        this.worldGraphics.fillCircle(centerX - 4, centerY - 8, 7);
      } else if (decoration.type === 'portal') {
        this.worldGraphics.fillStyle(0x17263d, 1);
        this.worldGraphics.fillRoundedRect(centerX - 12, centerY - 13, 24, 27, 8);
        this.worldGraphics.fillStyle(0x9b7bff, 0.24);
        this.worldGraphics.fillRoundedRect(centerX - 8, centerY - 10, 16, 22, 6);
        this.worldGraphics.lineStyle(3, 0x9b7bff, 0.95);
        this.worldGraphics.strokeRoundedRect(centerX - 10, centerY - 12, 20, 25, 7);
        this.worldGraphics.fillStyle(0x55c8e8, 0.9);
        this.worldGraphics.fillCircle(centerX, centerY - 1, 3);
        this.worldGraphics.fillStyle(0xf3f1ff, 0.95);
        this.worldGraphics.fillCircle(centerX - 5, centerY - 15, 1.4);
        this.worldGraphics.fillCircle(centerX + 6, centerY - 9, 1.2);
      } else if (decoration.type === 'house') {
        this.worldGraphics.fillStyle(0xe8d5a1, 1);
        this.worldGraphics.fillRect(centerX - 10, centerY - 3, 20, 16);
        this.worldGraphics.fillStyle(0x9c5f4d, 1);
        this.worldGraphics.fillTriangle(centerX - 13, centerY - 13, centerX, centerY - 3, centerX + 13, centerY - 13);
        this.worldGraphics.fillStyle(0x5d4839, 1);
        this.worldGraphics.fillRect(centerX - 3, centerY + 4, 6, 9);
      } else if (decoration.type === 'flower') {
        this.worldGraphics.fillStyle(0x43834f, 1);
        this.worldGraphics.fillRect(centerX - 1, centerY, 2, 10);
        this.worldGraphics.fillStyle(0xf4d27b, 1);
        this.worldGraphics.fillCircle(centerX, centerY - 2, 4);
        this.worldGraphics.fillStyle(0xe28b9a, 1);
        this.worldGraphics.fillCircle(centerX - 5, centerY - 2, 3);
        this.worldGraphics.fillCircle(centerX + 5, centerY - 2, 3);
      }
    }

    this.worldGraphics.lineStyle(1, 0x284638, 0.28);
    for (let x = 0; x <= this.world.width; x += 1) {
      this.worldGraphics.lineBetween(x * TILE_SIZE, 0, x * TILE_SIZE, this.world.height * TILE_SIZE);
    }
    for (let y = 0; y <= this.world.height; y += 1) {
      this.worldGraphics.lineBetween(0, y * TILE_SIZE, this.world.width * TILE_SIZE, y * TILE_SIZE);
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
      const centerX = (decoration.x + 0.5) * TILE_SIZE;
      const centerY = (decoration.y + 0.5) * TILE_SIZE;
      graphic.clear();
      drawPixelCharacter(graphic, centerX, centerY, decoration.type === 'npc' ? 'npc_mira' : decoration.type);
      // Per-resident depth lets the player naturally walk in front of or behind each NPC.
      graphic.setDepth(centerY + 1);
    }
    for (const [id, graphic] of this.npcGraphics) {
      if (activeIds.has(id)) continue;
      graphic.destroy();
      this.npcGraphics.delete(id);
    }
  }

  private updateNpcIdleRoutines = (): void => {
    if (this.isShuttingDown) return;
    const residents = this.world.decorations.filter(isNpcDecoration);
    if (!residents.length) return;

    const start = this.npcWanderCursor % residents.length;
    let checked = 0;
    let moved = 0;
    // A small number of residents move per tick. This avoids a large burst of
    // redraw work in worlds containing dozens of characters.
    while (checked < residents.length && moved < 2) {
      const npc = residents[(start + checked) % residents.length];
      checked += 1;
      if (!npc) continue;
      const home = this.npcHomePositions.get(npc.id);
      if (!home) continue;
      const nextStep = (this.npcWanderSteps.get(npc.id) ?? 0) + 1;
      this.npcWanderSteps.set(npc.id, nextStep);
      const destination = getNpcWanderDestination(this.world, npc, home, this.position, nextStep);
      if (destination.x === npc.x && destination.y === npc.y) continue;
      npc.x = destination.x;
      npc.y = destination.y;
      moved += 1;
    }
    this.npcWanderCursor = (start + Math.max(1, checked)) % residents.length;
    if (moved > 0) this.drawNpcCharacters();
  };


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

    const centerX = (player.x + 0.5) * TILE_SIZE;
    const centerY = (player.y + 0.5) * TILE_SIZE;
    let visual = this.remotePlayers.get(player.id);
    if (!visual) {
      const graphic = this.add.graphics();
      const label = this.add.text(0, -17, player.displayName, {
        fontFamily: 'monospace',
        fontSize: '8px',
        color: '#f7f3ff',
        backgroundColor: '#17192b',
        padding: { x: 3, y: 2 },
        align: 'center'
      }).setOrigin(0.5, 1);
      const container = this.add.container(centerX, centerY, [graphic, label]);
      visual = { container, graphic, label, x: player.x, y: player.y, emoteVersion: 0 };
      this.remotePlayers.set(player.id, visual);
    } else {
      // Interpolate tile changes instead of teleporting remote residents.
      this.tweens.killTweensOf(visual.container);
      this.tweens.add({
        targets: visual.container,
        x: centerX,
        y: centerY,
        duration: 110,
        ease: 'Linear'
      });
    }

    visual.x = player.x;
    visual.y = player.y;
    const palette = [0x6f93d1, 0x9877c9, 0x4e9c9e, 0xc47f89, 0x8a9c63, 0xc08b55];
    let hash = 0;
    for (let index = 0; index < player.id.length; index += 1) {
      hash = (hash * 31 + player.id.charCodeAt(index)) >>> 0;
    }
    const shirt = palette[hash % palette.length] ?? 0x6f93d1;

    visual.graphic.clear();
    visual.graphic.fillStyle(0x101525, 0.4);
    visual.graphic.fillEllipse(0, 9, 20, 8);
    visual.graphic.fillStyle(shirt, 1);
    visual.graphic.fillRoundedRect(-7, -2, 14, 16, 3);
    visual.graphic.fillStyle(0xf0c8a7, 1);
    visual.graphic.fillRoundedRect(-5, -13, 10, 10, 3);
    visual.graphic.fillStyle(0x34344c, 1);
    visual.graphic.fillRect(-6, -15, 12, 4);
    visual.graphic.fillStyle(0xf8f2df, 1);
    visual.graphic.fillRect(-2, -9, 1.5, 1.5);
    visual.graphic.fillRect(2, -9, 1.5, 1.5);
    visual.container.setDepth(centerY + 1);
    visual.label.name = player.displayName.slice(0, 16);
    if (!visual.label.text.startsWith('👋') && !visual.label.text.startsWith('♥') &&
        !visual.label.text.startsWith('♪') && !visual.label.text.startsWith('✦')) {
      visual.label.setText(visual.label.name);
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
    const centerX = (this.position.x + 0.5) * TILE_SIZE;
    const centerY = (this.position.y + 0.5) * TILE_SIZE;
    if (this.avatarImage) {
      this.avatarImage.setPosition(centerX, centerY).setDepth(centerY + 2).setVisible(true);
      this.avatarGraphics.setVisible(false);
      return;
    }
    this.avatarGraphics.setDepth(centerY + 2).setVisible(true);
    this.avatarGraphics.clear();
    this.avatarGraphics.fillStyle(0x1a2a26, 0.35);
    this.avatarGraphics.fillEllipse(centerX, centerY + 9, 20, 8);
    this.avatarGraphics.fillStyle(0x5d74b7, 1);
    this.avatarGraphics.fillRoundedRect(centerX - 7, centerY - 1, 14, 17, 4);
    this.avatarGraphics.fillStyle(0xf1c7a5, 1);
    this.avatarGraphics.fillCircle(centerX, centerY - 8, 7);
    this.avatarGraphics.fillStyle(0x303044, 1);
    this.avatarGraphics.fillRoundedRect(centerX - 7, centerY - 15, 14, 6, 3);
    this.avatarGraphics.fillStyle(0xf4f0df, 1);
    this.avatarGraphics.fillCircle(centerX - 2, centerY - 8, 1);
    this.avatarGraphics.fillCircle(centerX + 2, centerY - 8, 1);
  }

  private centerCamera(): void {
    this.cameras.main.centerOn(
      (this.position.x + 0.5) * TILE_SIZE,
      (this.position.y + 0.5) * TILE_SIZE
    );
  }

  private updateCameraBounds(): void {
    const camera = this.cameras.main;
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
      const raw = window.localStorage.getItem(PLAYER_PROFILE_STORAGE_KEY);
      return raw ? parsePlayerProfile(raw) : createDefaultPlayerProfile();
    } catch {
      dispatchWindowEvent('astrix:play-interaction', {
        message: 'Player profile could not be read. This session will use a temporary profile.'
      });
      return createDefaultPlayerProfile();
    }
  }

  private persistPlayerPosition(): void {
    try {
      this.profile = withPlayerPosition(this.profile, this.world.id, this.position);
      window.localStorage.setItem(PLAYER_PROFILE_STORAGE_KEY, serializePlayerProfile(this.profile));
      dispatchWindowEvent('astrix:play-profile-state', { displayName: this.profile.displayName });
    } catch {
      dispatchWindowEvent('astrix:play-interaction', {
        message: 'Your position could not be saved in this browser. Export your world as a backup.'
      });
    }
  }

  private async loadPlayerAvatar(): Promise<void> {
    const imageId = this.profile.avatarImageId;
    dispatchWindowEvent('astrix:play-profile-state', { displayName: this.profile.displayName });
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
        window.localStorage.setItem(PLAYER_PROFILE_STORAGE_KEY, serializePlayerProfile(this.profile));
        dispatchWindowEvent('astrix:play-avatar-state', { loaded: false, selected: false });
        dispatchWindowEvent('astrix:play-interaction', {
          message: 'The selected avatar image is no longer in your Character Library. A placeholder avatar is being used.'
        });
        return;
      }

      const bitmap = await createImageBitmap(record.editedBlob ?? record.blob);
      if (this.isShuttingDown) { bitmap.close(); return; }
      const canvas = document.createElement('canvas');
      canvas.width = 64;
      canvas.height = 64;
      const context = canvas.getContext('2d');
      if (!context) {
        bitmap.close();
        throw new Error('Could not create the avatar texture.');
      }
      const scale = Math.min(56 / bitmap.width, 56 / bitmap.height);
      const width = Math.max(1, Math.round(bitmap.width * scale));
      const height = Math.max(1, Math.round(bitmap.height * scale));
      context.clearRect(0, 0, 64, 64);
      context.drawImage(bitmap, Math.round((64 - width) / 2), Math.round((64 - height) / 2), width, height);
      bitmap.close();

      const textureKey = 'astrix-player-avatar-' + Math.random().toString(36).slice(2);
      const texture = this.textures.addCanvas(textureKey, canvas);
      if (!texture) throw new Error('Could not register the avatar texture.');
      this.avatarTextureKey = textureKey;
      this.avatarImage = this.add.image(
        (this.position.x + 0.5) * TILE_SIZE,
        (this.position.y + 0.5) * TILE_SIZE,
        textureKey
      ).setDisplaySize(30, 30).setDepth(2);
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
  }

  private removeWindowListeners = (): void => {
    this.isShuttingDown = true;
    this.atmosphereTimer?.remove(false);
    this.atmosphereTimer = undefined;
    this.npcIdleTimer?.remove(false);
    this.npcIdleTimer = undefined;
    this.npcHomePositions.clear();
    this.npcWanderSteps.clear();
    this.input.keyboard?.off('keydown', this.onKeyDown);
    window.removeEventListener('astrix:play-move', this.onPlayMove);
    window.removeEventListener('astrix:play-interact', this.onPlayInteract);
    window.removeEventListener('astrix:play-emote', this.onPlayEmote);
    window.removeEventListener('astrix:play-language', this.onPlayLanguage);
    window.removeEventListener('astrix:play-exit', this.onPlayExit);
    window.removeEventListener('astrix:lobby-players', this.onLobbyPlayers);
    window.removeEventListener('astrix:lobby-player-joined', this.onLobbyPlayerJoined);
    window.removeEventListener('astrix:lobby-player-moved', this.onLobbyPlayerMoved);
    window.removeEventListener('astrix:lobby-player-left', this.onLobbyPlayerLeft);
    window.removeEventListener('astrix:lobby-player-emote', this.onLobbyPlayerEmote);
    this.clearRemotePlayers();
    if (this.avatarTextureKey && this.textures.exists(this.avatarTextureKey)) {
      this.textures.remove(this.avatarTextureKey);
    }
    dispatchWindowEvent('astrix:play-lobby-state', { active: false });
    dispatchWindowEvent('astrix:play-state', { active: false });
  };
}
