import Phaser from 'phaser';
import { quantizePixelColor } from './pixel-art-palette';
import type { WorldDocument } from '../core/world';
import { INVENTORY_ITEMS, type InventoryState } from './inventory';
import { getSavedAppLanguage, type AppLanguage } from './language';

const DISTRICT_COPY: Record<AppLanguage, Record<'canopy' | 'lakeside' | 'garden' | 'market' | 'plaza' | 'old', string>> = {
  en: { canopy: 'Whispering Woods', lakeside: 'Riverside District', garden: 'Meadow Homes', market: 'Market Street', plaza: 'Central Atrium', old: 'Observatory Hill' },
  vi: { canopy: 'Rừng Thì Thầm', lakeside: 'Khu Ven Sông', garden: 'Khu Nhà Đồng Cỏ', market: 'Phố Thương Mại', plaza: 'Quảng Trường Trung Tâm', old: 'Đồi Đài Quan Sát' },
  ja: { canopy: 'ささやきの森', lakeside: '川辺地区', garden: '草原の住居区', market: 'マーケット通り', plaza: '中央アトリウム', old: '天文台の丘' },
  'zh-CN': { canopy: '低语森林', lakeside: '河畔区', garden: '草甸住宅区', market: '商业街', plaza: '中央中庭', old: '天文台山丘' },
  hi: { canopy: 'फुसफुसाता वन', lakeside: 'नदी तट क्षेत्र', garden: 'घासभूमि आवास', market: 'बाज़ार सड़क', plaza: 'केंद्रीय प्रांगण', old: 'वेधशाला पहाड़ी' },
  ko: { canopy: '속삭이는 숲', lakeside: '강변 지구', garden: '초원 주거 지구', market: '시장 거리', plaza: '중앙 아트리움', old: '천문대 언덕' }
};

const TILE_COLORS: Record<string, number> = {
  grass: 0x5d8765,
  water: 0x397b9a,
  stone: 0x9a9aa8,
  sand: 0xc4a978
};

export interface PlayHudInventoryPlacement {
  x: number;
  y: number;
  slot: number;
}

/**
 * Keep the six inventory markers away from the mobile D-pad. Desktop retains
 * the mirrored corner groups; phones stack both groups on the left in two rows.
 */
export function getPlayHudInventoryLayout(width: number, height: number): PlayHudInventoryPlacement[] {
  const mobile = width <= 620;
  const slot = mobile ? 28 : 34;
  const gap = mobile ? 3 : 4;
  const bottom = height - 12 - slot;
  const leftStart = 12;
  const rightStart = Math.max(12, width - 12 - (slot * 3 + gap * 2));

  return INVENTORY_ITEMS.map((_, index) => {
    const column = index % 3;
    const group = index < 3 ? 0 : 1;
    const row = mobile ? Math.floor(index / 3) : 0;
    const x = mobile
      ? leftStart + column * (slot + gap)
      : (group === 0 ? leftStart : rightStart) + column * (slot + gap);
    return { x, y: bottom - row * (slot + gap), slot };
  });
}

/** Screen-space minimap and corner inventory HUD for Play Mode. */
export class PlayHud {
  private readonly panel: Phaser.GameObjects.Graphics;
  private readonly map: Phaser.GameObjects.Graphics;
  private readonly markers: Phaser.GameObjects.Graphics;
  private readonly playerMarker: Phaser.GameObjects.Graphics;
  private readonly title: Phaser.GameObjects.Text;
  private readonly district: Phaser.GameObjects.Text;
  private readonly inventoryPanels: Phaser.GameObjects.Graphics[] = [];
  private readonly inventoryIcons: Phaser.GameObjects.Text[] = [];
  private readonly inventoryCounts: Phaser.GameObjects.Text[] = [];
  private readonly world: WorldDocument;
  private readonly showWorldMap: boolean;
  private readonly mapX = 22;
  private readonly mapY = 43;
  private readonly mapScale: number;
  private readonly mapWidth: number;
  private readonly mapHeight: number;
  private language: AppLanguage;
  private lastDistrict = '';
  private lastWorldActorsRefreshAt = Number.NEGATIVE_INFINITY;
  private lastWorldX = 0;
  private lastWorldY = 0;

  constructor(private readonly scene: Phaser.Scene, world: WorldDocument) {
    this.world = world;
    this.showWorldMap = world.id !== 'astrix-multiverse-lobby';
    this.language = getSavedAppLanguage();
    document.documentElement.dataset.nexusPhaserMap = this.showWorldMap ? 'visible' : 'hidden';
    this.mapScale = Math.min(1.8, 120 / world.width, 88 / world.height);
    this.mapWidth = world.width * this.mapScale;
    this.mapHeight = world.height * this.mapScale;
    this.panel = scene.add.graphics().setScrollFactor(0).setDepth(10000).setVisible(this.showWorldMap);
    this.map = scene.add.graphics().setScrollFactor(0).setDepth(10001).setVisible(this.showWorldMap);
    this.markers = scene.add.graphics().setScrollFactor(0).setDepth(10002).setVisible(this.showWorldMap);
    this.playerMarker = scene.add.graphics().setScrollFactor(0).setDepth(10004).setVisible(this.showWorldMap);
    this.title = scene.add.text(20, 15, world.name, {
      fontFamily: 'monospace', fontSize: '11px', color: '#f5f1ff',
      fontStyle: 'bold', stroke: '#17182a', strokeThickness: 2
    }).setScrollFactor(0).setDepth(10003).setVisible(this.showWorldMap);
    this.district = scene.add.text(20, 28, 'Central Plaza', {
      fontFamily: 'monospace', fontSize: '8px', color: '#b9c8e9'
    }).setScrollFactor(0).setDepth(10003).setVisible(this.showWorldMap);

    if (this.showWorldMap) {
      this.panel.fillStyle(quantizePixelColor(0x101322), 0.96).fillRect(10, 10, 144, 130);
    this.panel.fillStyle(quantizePixelColor(0x8f83c8), 0.9);
    this.panel.fillRect(10, 10, 144, 2);
    this.panel.fillRect(10, 138, 144, 2);
    this.panel.fillRect(10, 10, 2, 130);
    this.panel.fillRect(152, 10, 2, 130);
    this.map.fillStyle(quantizePixelColor(0x1a2430), 1).fillRect(this.mapX - 2, this.mapY - 2, this.mapWidth + 4, this.mapHeight + 4);
      this.drawTerrain();
      this.drawDecorations();
    }
    this.createInventoryCorners();
    this.scene.scale.on(Phaser.Scale.Events.RESIZE, this.layoutInventory, this);
  }

  updatePlayerPosition(worldX: number, worldY: number): void {
    this.lastWorldX = worldX / 32;
    this.lastWorldY = worldY / 32;
    const x = this.mapX + Math.max(0, Math.min(this.world.width - 1, this.lastWorldX)) * this.mapScale;
    const y = this.mapY + Math.max(0, Math.min(this.world.height - 1, this.lastWorldY)) * this.mapScale;
    this.playerMarker.clear();
    const markerX = Math.round(x / 2) * 2;
    const markerY = Math.round(y / 2) * 2;
    this.playerMarker.fillStyle(quantizePixelColor(0x241f38), 1).fillRect(markerX - 4, markerY - 4, 8, 8);
    this.playerMarker.fillStyle(quantizePixelColor(0xffe17d), 1).fillRect(markerX - 2, markerY - 2, 4, 4);
    const district = this.getDistrictName(worldX / 32, worldY / 32);
    if (district !== this.lastDistrict) {
      this.lastDistrict = district;
      this.district.setText(district);
    }
  }

  setLanguage(language: AppLanguage): void {
    this.language = language;
    this.lastDistrict = this.getDistrictName(this.lastWorldX, this.lastWorldY);
    this.district.setText(this.lastDistrict);
  }

  refreshWorldActors(): void {
    if (!this.showWorldMap) return;
    const now = this.scene.time.now;
    if (now - this.lastWorldActorsRefreshAt < 3_000) return;
    this.lastWorldActorsRefreshAt = now;
    this.drawDecorations();
  }

  updateInventory(inventory: InventoryState): void {
    INVENTORY_ITEMS.forEach((item, index) => {
      const quantity = inventory.items[item.id] ?? 0;
      this.inventoryIcons[index]?.setText(item.icon);
      this.inventoryCounts[index]?.setText(quantity > 0 ? String(quantity) : '');
    });
  }

  destroy(): void {
    if (document.documentElement.dataset.nexusPhaserMap === (this.showWorldMap ? 'visible' : 'hidden')) delete document.documentElement.dataset.nexusPhaserMap;
    this.scene.scale.off(Phaser.Scale.Events.RESIZE, this.layoutInventory, this);
    this.panel.destroy();
    this.map.destroy();
    this.markers.destroy();
    this.playerMarker.destroy();
    this.title.destroy();
    this.district.destroy();
    for (const item of [...this.inventoryPanels, ...this.inventoryIcons, ...this.inventoryCounts]) item.destroy();
    this.inventoryPanels.length = 0;
    this.inventoryIcons.length = 0;
    this.inventoryCounts.length = 0;
  }

  private drawTerrain(): void {
    for (let y = 0; y < this.world.height; y += 1) {
      for (let x = 0; x < this.world.width; x += 1) {
        const tile = this.world.tiles[y]?.[x] ?? 'grass';
        this.map.fillStyle(quantizePixelColor(TILE_COLORS[tile] ?? TILE_COLORS.grass), 1);
        this.map.fillRect(this.mapX + x * this.mapScale, this.mapY + y * this.mapScale,
          Math.ceil(this.mapScale), Math.ceil(this.mapScale));
      }
    }
  }

  private drawDecorations(): void {
    this.markers.clear();
    for (const item of this.world.decorations) {
      const x = this.mapX + (item.x + 0.5) * this.mapScale;
      const y = this.mapY + (item.y + 0.5) * this.mapScale;
      const color = item.type === 'portal' ? 0xc8a5ff
        : item.type === 'house' ? 0xe5b77e
          : item.type.startsWith('npc_') || item.type === 'npc' ? 0xffe17d
            : item.type === 'tree' ? 0x2e624b
              : item.type === 'land-plot' ? 0x8fd3c4 : 0xf2d8a7;
      this.markers.fillStyle(quantizePixelColor(color), 1).fillRect(Math.round(x), Math.round(y), 2, 2);
    }
  }

  private createInventoryCorners(): void {
    for (let index = 0; index < INVENTORY_ITEMS.length; index += 1) {
      const panel = this.scene.add.graphics().setScrollFactor(0).setDepth(10000);
      const icon = this.scene.add.text(0, 0, INVENTORY_ITEMS[index]!.icon, {
        fontFamily: 'sans-serif', fontSize: '15px', color: '#f5f1ff'
      }).setOrigin(0.5, 0).setScrollFactor(0).setDepth(10001);
      const count = this.scene.add.text(0, 0, '', {
        fontFamily: 'monospace', fontSize: '9px', color: '#ffe7a0',
        stroke: '#101322', strokeThickness: 2, fontStyle: 'bold'
      }).setOrigin(1, 1).setScrollFactor(0).setDepth(10002);
      this.inventoryPanels.push(panel);
      this.inventoryIcons.push(icon);
      this.inventoryCounts.push(count);
    }
    this.layoutInventory();
  }

  private layoutInventory = (): void => {
    const width = this.scene.scale.width || 1280;
    const height = this.scene.scale.height || 720;
    const placements = getPlayHudInventoryLayout(width, height);
    for (let index = 0; index < INVENTORY_ITEMS.length; index += 1) {
      const placement = placements[index];
      if (!placement) continue;
      const { x, y, slot } = placement;
      const panel = this.inventoryPanels[index];
      const frame = panel?.clear();
      frame?.fillStyle(quantizePixelColor(0x101322), 0.96).fillRect(x, bottom, slot, slot);
      frame?.fillStyle(quantizePixelColor(0x8f83c8), 0.9);
      frame?.fillRect(x, bottom, slot, 2);
      frame?.fillRect(x, bottom + slot - 2, slot, 2);
      frame?.fillRect(x, bottom, 2, slot);
      frame?.fillRect(x + slot - 2, bottom, 2, slot);
      this.inventoryIcons[index]?.setPosition(x + slot / 2, y + 5);
      this.inventoryCounts[index]?.setPosition(x + slot - 3, y + slot - 3);
    }
  };

  private getDistrictName(x: number, y: number): string {
    if (this.world.id !== 'astrix-multiverse-lobby') return this.world.name;
    const key = x >= 84 && y >= 84 ? 'canopy'
      : x < 40 && y >= 84 ? 'lakeside'
        : x < 40 && y < 40 ? 'garden'
          : x >= 84 && y < 40 ? 'old'
            : x >= 40 && x < 80 && y >= 40 && y < 80 ? 'plaza'
              : x >= 40 && x < 80 && y < 40 ? 'market'
                : x >= 80 && y < 80 ? 'old'
                  : y >= 80 ? 'lakeside' : 'plaza';
    return DISTRICT_COPY[this.language][key];
  }
}
