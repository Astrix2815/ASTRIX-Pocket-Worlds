import type Phaser from 'phaser';
import { quantizePixelColor } from './pixel-art-palette';
import type { WorldAtmosphere } from './world-atmosphere';

type Painter = (color: number, x: number, y: number, width: number, height: number, alpha?: number) => void;

function shade(color: number, amount: number): number {
  const r = Math.max(0, Math.min(255, ((color >>> 16) & 0xff) + amount));
  const g = Math.max(0, Math.min(255, ((color >>> 8) & 0xff) + amount));
  const b = Math.max(0, Math.min(255, (color & 0xff) + amount));
  return (r << 16) | (g << 8) | b;
}

/**
 * Build a structure from independent architectural planes. Unlike the old shared
 * facade, every family owns its roofline, wall mass, openings and porch geometry.
 */
export function drawFineVoxelHouse(
  graphics: Phaser.GameObjects.Graphics,
  centerX: number,
  centerY: number,
  variant: number,
  identity = '',
  atmosphere?: Pick<WorldAtmosphere, 'dayPart' | 'weather' | 'season'>
): void {
  const x0 = Math.round(centerX);
  const y0 = Math.round(centerY);
  const PIXEL = 2;
  const snap = (value: number): number => Math.round(value / PIXEL) * PIXEL;
  const paint: Painter = (color, x, y, width, height, alpha = 1) => {
    graphics.fillStyle(quantizePixelColor(color), alpha);
    graphics.fillRect(snap(x0+x), snap(y0+y), Math.max(PIXEL,snap(width)), Math.max(PIXEL,snap(height)));
  };
  const oval = (color: number, x: number, y: number, width: number, height: number, alpha = 1): void => {
    const rx=Math.max(PIXEL,width)/2,ry=Math.max(PIXEL,height)/2;
    graphics.fillStyle(quantizePixelColor(color),alpha);
    for(let row=-ry;row<ry;row+=PIXEL){
      const n=Math.max(-1,Math.min(1,(row+PIXEL/2)/ry)),span=rx*Math.sqrt(Math.max(0,1-n*n));
      const left=snap(x0+x-span),right=snap(x0+x+span);
      graphics.fillRect(left,snap(y0+y+row),Math.max(PIXEL,right-left),PIXEL);
    }
  };
  const rounded = (color: number, x: number, y: number, width: number, height: number, radius = 4, alpha = 1): void => {
    const w=Math.max(PIXEL,snap(width)),h=Math.max(PIXEL,snap(height));
    const r=Math.max(0,Math.min(Math.floor(Math.min(w,h)/2),snap(radius)));
    graphics.fillStyle(quantizePixelColor(color),alpha);
    for(let row=0;row<h;row+=PIXEL){
      const edge=Math.min(row,h-row-PIXEL),inset=r>0&&edge<r?snap(r-Math.sqrt(Math.max(0,r*r-(r-edge)*(r-edge)))):0;
      graphics.fillRect(snap(x0+x+inset),snap(y0+y+row),Math.max(PIXEL,w-inset*2),PIXEL);
    }
  };
  const line = (color: number, thickness: number, x1: number, y1: number, x2: number, y2: number, alpha = 1): void => {
    const size=Math.max(PIXEL,snap(thickness)),dx=x2-x1,dy=y2-y1,steps=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))/PIXEL));
    graphics.fillStyle(quantizePixelColor(color),alpha);
    const seen=new Set<string>();
    for(let index=0;index<=steps;index++){
      const t=index/steps,px=snap(x0+x1+dx*t-size/2),py=snap(y0+y1+dy*t-size/2),key=px+':'+py;
      if(seen.has(key))continue;seen.add(key);graphics.fillRect(px,py,size,size);
    }
  };
  const seed = hashIdentity(identity);
  const roofSet = [
    [0x85483e, 0x9c4e41, 0xd98468],
    [0x3d5065, 0x4e6278, 0x91a9bc],
    [0x58486e, 0x8773a6, 0xb5a1d9],
    [0x44362f, 0x6e4b3a, 0x9b7862],
    [0x486b60, 0x6b9488, 0xa8c8bd],
    [0x405948, 0x506d58, 0x9ab58a],
    [0x29324d, 0x3e4668, 0x8595b2],
    [0x79563c, 0xb27a4c, 0xd5a568]
  ] as const;
  const wallSet = [
    [0xa8764c, 0xddd0bc, 0x76513a],
    [0x46372f, 0x8d6b50, 0x3d2d27],
    [0x8b8177, 0xb8b0a3, 0x554c46],
    [0x7d6858, 0xddd0bc, 0x6e4b3a],
    [0x486b60, 0xb7d6ca, 0x355448],
    [0x77716a, 0xc0b6a7, 0x554e47],
    [0x777b8a, 0xc3cad1, 0x4c5369],
    [0xd0b48d, 0xead4ad, 0x73513c]
  ] as const;
  const palette = variant % 8;
  const roofDark = roofSet[palette]![0];
  const roofBase = roofSet[palette]![1];
  const roofLight = roofSet[palette]![2];
  const wallDark = wallSet[palette]![0];
  const wallBase = wallSet[palette]![1];
  const wood = wallSet[palette]![2];
  const stoneDark = 0x625a55;
  const stone = 0x938477;
  const stoneLight = 0xc4b29a;
  const glassDark = 0x315a6d;
  const glass = 0x74b6c3;
  const glassLight = 0xd1f1e4;
  const brass = 0xe7c47a;

  const coldAfternoon = atmosphere?.season === 'winter' &&
    atmosphere.weather === 'cloudy' && atmosphere.dayPart === 'afternoon';
  const drawWindow = (x: number, y: number, w = 18, h = 19): void => {
    rounded(outlineColor, x - 2, y - 2, w + 4, h + 4, 5);
    rounded(wood, x - 1, y - 1, w + 2, h + 2, 4);
    rounded(glassDark, x + 1, y + 1, w - 2, h - 2, 3);
    rounded(coldAfternoon ? 0x8d7053 : glass, x + 2, y + 2, w - 5, h - 5, 2, 0.98);
    if (coldAfternoon) {
      rounded(0xf5d487, x + 3, y + 3, w - 6, h - 6, 2, 0.85);
      rounded(0xffe7ad, x + 4, y + 4, Math.max(2, Math.floor(w / 3)), Math.max(2, h - 9), 2, 0.34);
    }
    line(glassLight, 1.4, x + 3, y + 3, x + Math.floor(w / 2) - 2, y + 3, 0.92);
    line(wood, 1.6, x + Math.floor(w / 2), y + 1, x + Math.floor(w / 2), y + h - 1, 0.9);
    line(wood, 1.4, x + 1, y + Math.floor(h / 2), x + w - 1, y + Math.floor(h / 2), 0.9);
    oval(coldAfternoon ? 0xffe3a2 : 0xf8f3d7, x + 4, y + 4, 3, 3, coldAfternoon ? 0.85 : 1);
  };

  const drawDoor = (x: number, y: number, width = 18, height = 30): void => {
    oval(0x271f25, x + width / 2, y + height + 8, width + 18, 11, 0.2);
    rounded(outlineColor, x - 3, y - 3, width + 6, height + 7, 7);
    rounded(wood, x - 1, y - 1, width + 2, height + 3, 6);
    rounded(0x62483b, x + 1, y + 1, width - 2, height, 5);
    rounded(0x986547, x + 3, y + 3, width - 6, height - 5, 4);
    line(shade(wood, 28), 1.4, x + 5, y + 5, x + 5, y + height - 4, 0.8);
    line(0x49362e, 1, x + Math.floor(width / 2), y + 8, x + Math.floor(width / 2), y + height - 3, 0.5);
    oval(brass, x + width - 5, y + Math.floor(height * 0.55), 3.5, 3.5, 1);
    rounded(0x4f3f38, x - 5, y + height + 3, width + 10, 4, 2, 0.92);
    line(0xe0c99d, 1.3, x - 4, y + height + 4, x + width + 4, y + height + 4, 0.9);
  };

  const drawFoundation = (left: number, y: number, width: number, height = 13): void => {
    oval(0x2d3440, left + width / 2, y + height + 4, width + 18, 15, 0.2);
    rounded(stoneDark, left, y, width, height, 4);
    for (let row = 0; row < 2; row += 1) {
      for (let col = 0; col < Math.ceil(width / 15); col += 1) {
        const bx = left + col * 15 + (row % 2 ? 5 : 0);
        rounded(stone, bx, y + 2 + row * 5, 12, 4, 2);
        line(stoneLight, 1, bx + 2, y + 3 + row * 5, bx + 7, y + 3 + row * 5, 0.9);
        line(stoneDark, 1, bx + 10, y + 3 + row * 5, bx + 10, y + 5 + row * 5, 0.8);
      }
    }
    line(stoneLight, 1.5, left + 3, y + 1, left + width - 3, y + 1, 0.82);
  };

  const drawShinglePlane = (left: number, top: number, width: number, rows: number, color: number, highlight: number): void => {
    for (let row = 0; row < rows; row += 1) {
      const y = top + row * 6;
      paint(roofDark, left - 3, y - 1, width + 6, 8);
      paint(color, left, y, width, 5);
      const tileCount = Math.max(1, Math.floor(width / 11));
      for (let tile = 0; tile < tileCount; tile += 1) {
        const tx = left + tile * 11 + (row % 2 ? 5 : 0);
        if (tx + 5 <= left + width) {
          paint(shade(color, -20), tx, y + 3, 5, 1, 0.9);
          paint(highlight, tx + 1, y + 1, 3, 1, 0.86);
        }
      }
      paint(shade(color, -30), left, y + 4, width, 1, 0.75);
    }
  };

  const drawGableRoof = (top: number, halfWidth: number, rows: number, leftColor: number = roofBase, rightColor: number = roofDark): void => {
    for (let row = 0; row < rows; row += 1) {
      const half = Math.max(5, Math.round(halfWidth * ((row + 1) / rows)));
      const y = top + row * 6;
      paint(roofDark, -half - 4, y - 2, half * 2 + 8, 9);
      paint(leftColor, -half, y, half, 6);
      paint(rightColor, 0, y, half, 6);
      paint(roofLight, -half + 4, y + 1, Math.max(2, half - 9), 2, 0.72);
      paint(shade(rightColor, 20), 4, y + 1, Math.max(2, half - 10), 1, 0.76);
      for (let tile = -half + 5; tile < half - 3; tile += 9) {
        paint(shade(tile < 0 ? leftColor : rightColor, -18), tile, y + 4, 5, 1);
      }
    }
    paint(0x4a3839, -halfWidth - 6, top + rows * 6 - 1, halfWidth * 2 + 12, 5);
    paint(brass, -2, top + 1, 4, 2, 0.78);
  };

  const drawPorch = (width: number, y: number, depth = 20): void => {
    oval(0x303440, 0, y + depth + 6, width + 24, 17, 0.2);
    rounded(shade(wood, -20), -width / 2, y, width, depth, 5);
    rounded(wood, -width / 2, y - 2, width, depth - 4, 5);
    line(shade(wood, 28), -1.2, -width / 2 + 6, y + 1, width / 2 - 6, y + 1, 0.82);
    line(shade(wood, -28), 1.4, -width / 2 + 5, y + depth - 3, width / 2 - 5, y + depth - 3, 0.8);
    for (const postX of [-width / 2 + 4, width / 2 - 9]) {
      rounded(shade(wood, -14), postX, y - 21, 6, 22, 2);
      rounded(shade(wood, 24), postX + 1, y - 20, 2, 18, 1, 0.84);
      rounded(wood, postX - 2, y - 24, 10, 4, 2);
    }
    rounded(wood, -width / 2 - 1, y - 22, width + 2, 4, 2);
    line(shade(wood, 23), 1.2, -width / 2 + 4, y - 20, width / 2 - 4, y - 20, 0.84);
    for (let rail = -width / 2 + 14; rail < width / 2 - 6; rail += 14) {
      rounded(shade(wood, 5), rail, y - 15, 2.5, 13, 1);
    }
  };

  const drawFlowerBox = (x: number, y: number, accent: number): void => {
    paint(0x5c4037, x, y + 7, 23, 4);
    paint(0x986247, x + 1, y + 2, 21, 6);
    paint(0x47794c, x + 2, y - 2, 5, 6);
    paint(0x5f9852, x + 8, y - 5, 5, 8);
    paint(0x4c8248, x + 15, y - 3, 5, 7);
    paint(accent, x + 3, y - 4, 4, 4);
    paint(0xf1cf87, x + 10, y - 7, 3, 3);
    paint(0xd68eae, x + 17, y - 5, 4, 4);
  };

  const outlineColor = [1,2,4,5,6].includes(palette) ? 0x2a2233 : 0x3a2921;
  const drawChimney = (x: number, y: number, height = 36): void => {
    paint(outlineColor, x - 3, y - 3, 18, height + 6);
    paint(0x9a7564, x, y, 12, height);
    for (let row = 0; row < Math.floor(height / 8); row += 1) {
      paint(0x74534b, x, y + row * 8 + 5, 12, 2);
      paint(0xd2a78b, x + 2 + (row % 2) * 4, y + row * 8, 3, 3);
    }
    paint(0x4c4345, x - 4, y - 3, 20, 5);
    paint(0xd8c2a0, x - 2, y - 2, 16, 2);
  };

  const plant = (x: number, y: number, color: number): void => {
    paint(0x4a443e, x - 3, y + 8, 22, 3, 0.18);
    paint(0x6d4937, x, y + 3, 16, 6);
    paint(0x477b49, x + 3, y - 2, 3, 7);
    paint(0x649b50, x + 6, y - 4, 5, 8);
    paint(0x83b35b, x + 11, y - 1, 4, 7);
    paint(color, x + 6, y - 6, 4, 4);
    paint(0xf6e2a9, x + 7, y - 5, 2, 2);
  };

  const drawBarrel = (x: number, y: number): void => {
    paint(0x3f302a, x - 9, y - 2, 19, 18);
    paint(0x9a6844, x - 7, y, 15, 14);
    paint(0x70492f, x - 7, y + 4, 15, 2);
    paint(0x70492f, x - 7, y + 10, 15, 2);
    paint(0xc18a58, x - 4, y + 1, 2, 11);
    paint(0xd0a06c, x - 6, y - 2, 13, 2);
  };

  const drawLantern = (x: number, y: number): void => {
    paint(0x3a2921, x - 4, y - 3, 10, 17);
    paint(0x8d704c, x - 2, y - 1, 6, 13);
    paint(0xf5d487, x - 1, y + 1, 4, 8, coldAfternoon ? 0.85 : 0.72);
    paint(0xffe8b5, x, y + 2, 2, 3, 0.9);
  };

  const drawSnowLip = (left: number, y: number, width: number, phase: number): void => {
    paint(0xdce5ec, left, y, width, 4, 0.96);
    for (let x = 0; x < width; x += 12) {
      const drift = ((seed >>> ((x + phase) % 24)) & 3);
      paint(0xeaf0f4, left + x + 2, y + 2 + drift, 6, Math.max(1, 4 - drift), 0.96);
      paint(0xc8d4df, left + x + 8, y + 3, 3, 2, 0.9);
    }
  };

  switch (variant) {
    case 0: { // Meadow cottage: off-centre gable, stone footings and a covered porch.
      paint(0x303440, -68, 25, 136, 13, 0.24);
      drawFoundation(-58, 7, 116, 15);
      paint(wood, 47, -31, 13, 42);
      paint(shade(wallBase, -38), 39, -39, 20, 49);
      paint(wallDark, -56, -43, 99, 52);
      paint(wallBase, -52, -41, 91, 48);
      paint(wallBase, -45, -34, 79, 38, 0.98);
      for (let post = -45; post <= 38; post += 21) {
        paint(wood, post, -38, 5, 45);
        paint(shade(wood, 30), post + 1, -36, 2, 40);
      }
      drawGableRoof(-97, 67, 9, roofBase, shade(roofDark, 15));
      drawChimney(39, -102, 38);
      paint(wood, -54, -38, 110, 5);
      paint(shade(wood, 27), -52, -37, 106, 2);
      drawWindow(-39, -21, 21, 22); drawWindow(16, -21, 21, 22);
      drawDoor(-9, -15, 19, 29);
      drawPorch(68, 17, 18);
      drawFlowerBox(-38, 4, 0xd87591); drawFlowerBox(17, 4, 0xe6b65e);
      paint(0x765642, -65, 24, 24, 3); paint(0x765642, 41, 24, 22, 3);
      plant(-65, 12, 0xd981a0); plant(50, 12, 0xe7b86e);
      drawBarrel(58, 12);
      paint(0x6c4534, -8, -100, 16, 5);
      paint(0xf2d99a, -5, -91, 10, 4);
      break;
    }
    case 1: { // Workshop / market-front: broad awning, side counter and hanging sign.
      paint(0x303440, -74, 25, 148, 14, 0.24);
      drawFoundation(-64, 9, 128, 15);
      paint(wallDark, -63, -49, 126, 61);
      paint(wallBase, -59, -46, 117, 55);
      paint(shade(wallBase, -35), 43, -46, 17, 55);
      for (let beam = -56; beam <= 48; beam += 26) paint(wood, beam, -47, 5, 57);
      drawGableRoof(-82, 76, 7, roofBase, shade(roofDark, 16));
      paint(wood, -72, -33, 143, 5);
      for (let stripe = 0; stripe < 8; stripe += 1) {
        paint(stripe % 2 ? 0xe8c88e : 0xa95e54, -61 + stripe * 16, -24, 16, 19);
      }
      paint(0x4e3d38, -64, -28, 132, 4);
      paint(0xf4e1bd, -62, -27, 128, 2);
      paint(0x63493b, -58, -5, 116, 15);
      paint(0x9f7653, -55, -3, 110, 10);
      paint(0x4b3934, -12, 1, 22, 35);
      paint(0x7c5742, -9, 4, 16, 29);
      paint(brass, 3, 16, 3, 4);
      drawWindow(-48, -43, 20, 25);
      paint(0x473b38, 49, -55, 4, 30);
      paint(0xe7c47a, 40, -59, 24, 17);
      paint(0x76513d, 43, -56, 18, 11);
      paint(0xffe0a0, 47, -53, 10, 5);
      for (let crate = 0; crate < 3; crate += 1) {
        paint(0x715039, -50 + crate * 24, 14, 18, 11);
        paint(0xc08a55, -48 + crate * 24, 16, 14, 2);
      }
      // A side-facing stock counter and a small anvil make the workshop read as a craft shop.
      paint(0x40343a, 49, 8, 22, 15);
      paint(0x8b989f, 52, 4, 14, 5);
      paint(0xc9d5d8, 55, 1, 8, 3);
      drawLantern(-57, -26);
      plant(57, 8, 0xd68eae);
      break;
    }
    case 2: { // Forest cabin: steep A-frame, exposed log ends and stone chimney.
      paint(0x303440, -68, 25, 136, 13, 0.25);
      drawFoundation(-55, 9, 110, 17);
      paint(0x4e4037, -48, -39, 96, 51);
      paint(0x956f4d, -45, -35, 89, 45);
      paint(0x614635, -48, -32, 7, 42);
      for (let row = 0; row < 7; row += 1) {
        paint(row % 2 ? 0xb07b50 : 0x986945, -42, -31 + row * 6, 84, 3);
        paint(0xd4a06a, -39, -30 + row * 6, 26, 1, 0.8);
        paint(0x664a38, 37, -31 + row * 6, 5, 4);
      }
      drawChimney(41, -110, 58);
      // A-frame roof planes taper to the ridge, not a shared cottage roof.
      for (let row = 0; row < 15; row += 1) {
        const half = 7 + row * 5;
        const y = -115 + row * 6;
        paint(0x413744, -half - 5, y - 1, half * 2 + 10, 8);
        paint(roofBase, -half, y, half, 6);
        paint(roofDark, 0, y, half, 6);
        paint(roofLight, -half + 3, y + 1, Math.max(2, half - 12), 2, 0.84);
        paint(shade(roofDark, 22), 7, y + 1, Math.max(2, half - 15), 1, 0.75);
        for (let tile = -half + 3; tile < half - 3; tile += 11) paint(shade(tile < 0 ? roofBase : roofDark, -15), tile, y + 4, 5, 1);
      }
      paint(0x332f39, -82, -29, 164, 5);
      drawWindow(-35, -22, 20, 19);
      drawDoor(11, -12, 18, 25);
      drawPorch(50, 18, 17);
      for (let log = 0; log < 6; log += 1) {
        paint(0x5d4031, -50, -28 + log * 6, 6, 3);
        paint(0x5d4031, 44, -28 + log * 6, 6, 3);
        paint(0xd2a06c, -49, -27 + log * 6, 2, 1);
        paint(0xd2a06c, 45, -27 + log * 6, 2, 1);
      }
      plant(-65, 12, 0xd18d80); plant(55, 10, 0xd3ab73);
      break;
    }
    case 3: { // Townhouse: real second floor, balcony, bay window and dormers.
      paint(0x303440, -61, 26, 122, 13, 0.25);
      drawFoundation(-52, 9, 104, 15);
      paint(wallDark, -52, -100, 104, 112);
      paint(wallBase, -47, -96, 94, 104);
      paint(shade(wallBase, -34), 32, -95, 14, 103);
      paint(wood, -52, -48, 104, 6);
      paint(shade(wood, 22), -48, -46, 96, 2);
      for (const x of [-38, -7, 25]) drawWindow(x, -82, 18, 21);
      for (const x of [-40, 24]) {
        paint(wood, x, -40, 5, 26);
        paint(shade(wood, 28), x + 1, -39, 2, 22);
      }
      drawWindow(-40, -25, 22, 22);
      drawWindow(18, -25, 22, 22);
      drawDoor(-10, -17, 20, 27);
      // Narrow mansard roof with a separate dormer silhouette.
      paint(0x443b41, -60, -107, 120, 14);
      paint(roofDark, -57, -105, 114, 9);
      paint(roofBase, -53, -103, 104, 4);
      for (let tile = -52; tile < 50; tile += 12) {
        paint(roofLight, tile, -102, 6, 2);
        paint(shade(roofDark, -15), tile + 5, -98, 5, 2);
      }
      paint(0x453a43, -10, -122, 40, 21);
      paint(roofBase, -7, -120, 34, 16);
      drawWindow(-1, -115, 21, 14);
      // Balcony sits in front of the upper wall and has real balusters.
      paint(0x4b3a35, -47, -45, 96, 5);
      paint(wood, -44, -43, 90, 3);
      paint(wood, -45, -65, 3, 23); paint(wood, 42, -65, 3, 23);
      for (let rail = -34; rail <= 34; rail += 13) paint(wood, rail, -59, 2, 15);
      paint(brass, -4, -43, 8, 3);
      paint(wood, -52, 13, 104, 5);
      paint(0xe4cda8, -49, 15, 98, 2);
      plant(-66, 11, 0xd58ea7); plant(48, 13, 0xe3b46c);
      break;
    }
    case 4: { // Garden house: asymmetric cottage plus a separate glass conservatory wing.
      paint(0x303440, -78, 27, 156, 14, 0.24);
      drawFoundation(-60, 8, 119, 14);
      paint(wallDark, -58, -48, 104, 58);
      paint(wallBase, -54, -45, 96, 52);
      paint(shade(wallBase, -30), 23, -43, 19, 48);
      drawGableRoof(-90, 63, 8, roofBase, shade(roofDark, 17));
      drawChimney(-47, -95, 35);
      drawWindow(-42, -23, 20, 22); drawWindow(7, -23, 20, 22);
      drawDoor(-15, -15, 18, 26);
      // Conservatory projects to the right with its own glazing and roof.
      paint(0x394b50, 36, -30, 43, 51);
      paint(0x6b9a91, 40, -26, 36, 43);
      paint(glassDark, 42, -23, 32, 36);
      for (let pane = 0; pane < 4; pane += 1) {
        paint(glass, 44 + pane * 8, -21, 5, 31);
        paint(glassLight, 45 + pane * 8, -20, 2, 8, 0.88);
        paint(wood, 43 + pane * 8, -24, 2, 39);
      }
      // Visible interior silhouettes and pots distinguish this as a greenhouse, not another house.
      plant(44, -4, 0x94c36a); plant(58, -7, 0xd7a45e); plant(68, 0, 0xb7d87b);
      paint(0x486b60, 37, -33, 43, 5);
      paint(0xa8d0d8, 39, -43, 39, 13, 0.72);
      paint(0xdaf0f0, 43, -42, 27, 3, 0.85);
      paint(0x6d9a72, 68, 20, 10, 7);
      paint(0x9b7653, 69, 13, 8, 8);
      paint(0x527c4d, -63, 1, 8, 37);
      paint(0x6b9a53, -67, 9, 5, 24);
      for (let vine = 0; vine < 5; vine += 1) {
        paint(0x47764a, -61 + vine * 6, -10 + (vine % 2) * 8, 3, 23);
        paint(0x84b35c, -60 + vine * 6, -6 + (vine % 2) * 8, 2, 5);
      }
      drawPorch(47, 17, 17);
      plant(-72, 17, 0xd58cac); plant(67, 23, 0xe9bd70);
      drawFlowerBox(-38, 2, 0xd58cac);
      break;
    }
    case 5: { // Riverside inn: broad double roof, framed sign and deep veranda.
      paint(0x303440, -80, 28, 160, 15, 0.25);
      drawFoundation(-68, 10, 136, 17);
      paint(wallDark, -66, -54, 132, 67);
      paint(wallBase, -61, -50, 122, 60);
      paint(shade(wallBase, -35), 41, -49, 18, 59);
      drawShinglePlane(-70, -87, 140, 5, roofBase, roofLight);
      paint(roofDark, -75, -62, 150, 6);
      paint(wood, -66, -43, 132, 7);
      drawWindow(-49, -27, 21, 24); drawWindow(28, -27, 21, 24);
      drawDoor(-11, -20, 22, 30);
      drawPorch(110, 16, 24);
      // Riverside dock projects beyond the veranda; two tables and hanging lanterns animate the frontage.
      paint(0x3f302a, 62, 18, 42, 5);
      paint(0x9b7049, 64, 20, 39, 4);
      for (let plank = 0; plank < 5; plank += 1) paint(0x694a36, 66 + plank * 7, 20, 2, 18);
      paint(0x6a4b36, -56, 21, 18, 3); paint(0x9b7049, -55, 18, 16, 3);
      paint(0x6a4b36, 34, 23, 18, 3); paint(0x9b7049, 35, 20, 16, 3);
      drawLantern(-40, -43); drawLantern(38, -43);
      paint(0x513e34, -25, -70, 50, 17);
      paint(0xe5c47a, -22, -68, 44, 12);
      paint(0x563c36, -18, -65, 36, 7);
      paint(0xffe5a1, -13, -64, 26, 3);
      for (let post = -52; post <= 52; post += 26) paint(wood, post, -10, 4, 28);
      plant(-73, 14, 0xd48ba0); plant(53, 14, 0xe5b85c);
      break;
    }
    case 6: { // Astral observatory: octagonal base, stepped dome, lens and brass rings.
      paint(0x303440, -76, 27, 152, 15, 0.25);
      drawFoundation(-64, 10, 128, 17);
      paint(0x49435c, -61, -48, 122, 61);
      paint(0x77718a, -56, -45, 112, 56);
      paint(0x5b5874, -53, -42, 18, 51);
      paint(0xa4a0b5, 35, -40, 18, 48, 0.8);
      // Dome narrows at the crown and exposes a shaded far plane.
      const domeRows = [
        [-105, 22], [-99, 42], [-93, 58], [-87, 72], [-81, 83],
        [-75, 91], [-69, 98], [-63, 104], [-57, 110]
      ] as const;
      for (let row = 0; row < domeRows.length; row += 1) {
        const [y, width] = domeRows[row]!;
        paint(0x453b62, -width / 2 - 4, y - 1, width + 8, 8);
        paint(0x6a5a8e, -width / 2, y, Math.floor(width / 2), 6);
        paint(0x4a426e, 0, y, Math.ceil(width / 2), 6);
        paint(0xb5a2d9, -width / 2 + 5, y + 1, Math.floor(width / 3), 2, 0.82);
        paint(0x302d4c, 4, y + 4, Math.floor(width / 3), 1, 0.8);
      }
      paint(brass, -58, -53, 116, 5);
      paint(0x6c5288, -48, -47, 96, 4);
      paint(0x402f5c, -42, -43, 84, 3);
      // Central star-glass lens and side observatory windows.
      paint(0x3b345d, -24, -76, 48, 31);
      paint(brass, -20, -72, 40, 25);
      paint(glassDark, -16, -68, 32, 19);
      paint(0x5ab4c6, -12, -64, 24, 11);
      paint(glassLight, -9, -62, 8, 4);
      paint(0xffffff, -2, -61, 4, 4);
      drawWindow(-47, -20, 18, 22); drawWindow(29, -20, 18, 22);
      drawDoor(-10, -16, 20, 26);
      paint(brass, -3, -99, 6, 7); paint(0x9b7bff, -1, -103, 3, 4);
      paint(0x55c8e8, 3, -95, 2, 15);
      // A telescope arm protrudes through the opening of the dome.
      paint(0x6b594b, -5, -118, 13, 5);
      paint(0xe6c47c, -2, -121, 10, 3);
      paint(0x9eb8c2, 5, -124, 15, 4);
      paint(0xd7eef0, 17, -125, 4, 2);
      for (let star = 0; star < 5; star += 1) paint(0xf3e6ff, -48 + star * 24, -91 + (star % 2) * 8, 2, 2);
      plant(-68, 14, 0x9b7bff); plant(52, 14, 0x55c8e8);
      break;
    }
    default: { // Artisan guild: offset roof sections, side tower and covered gallery.
      paint(0x303440, -78, 27, 156, 15, 0.25);
      drawFoundation(-66, 10, 132, 17);
      paint(wallDark, -63, -48, 126, 61);
      paint(wallBase, -59, -44, 118, 55);
      paint(shade(wallBase, -33), 39, -43, 18, 54);
      paint(wood, -62, -46, 124, 5);
      drawShinglePlane(-69, -84, 138, 6, roofBase, roofLight);
      paint(roofDark, -74, -50, 148, 6);
      paint(0x574b43, 32, -103, 30, 57);
      paint(wood, 35, -98, 24, 49);
      for (let row = 0; row < 5; row += 1) paint(0x59473e, 39, -90 + row * 9, 17, 4);
      drawWindow(-46, -21, 21, 24); drawWindow(18, -21, 21, 24);
      drawDoor(-10, -15, 20, 26);
      drawPorch(94, 16, 22);
      paint(brass, 46, -109, 10, 10);
      paint(0x55c8e8, 49, -106, 4, 4);
      paint(0x6a4c3c, -17, -65, 34, 13);
      paint(0xe5c47a, -14, -63, 28, 9);
      paint(0x53413a, -10, -61, 20, 5);
      plant(-72, 13, 0xd78fa7); plant(58, 14, 0xe6b46e);
      break;
    }
  }

  // Shared finishing pass: timber seams, eaves shade, gutter, doormat and path-to-door cue.
  const wallTopByVariant = [-43, -49, -39, -100, -48, -54, -48, -48] as const;
  const wallWidthByVariant = [104, 126, 96, 104, 104, 132, 122, 126] as const;
  const wallTop = wallTopByVariant[palette] ?? -48;
  const wallWidth = wallWidthByVariant[palette] ?? 120;
  paint(0x140f19, -wallWidth / 2 - 4, wallTop, wallWidth + 8, 10, 0.25);
  paint(0x6c4534, -wallWidth / 2, wallTop - 2, wallWidth, 3, 0.9);
  paint(wood, -7, 6, 3, 11);
  paint(shade(wood, -26), -8, 16, 19, 3);
  paint(0xf0d7a0, 0, -5, 2, 3);
  paint(0x4f4c4d, -21, 29, 42, 5, 0.22);
  paint(0xb9a68b, -20, 28, 40, 2);
  for (let stone = 0; stone < 5; stone += 1) {
    paint(stone % 2 ? 0xa89b87 : 0xc9baa0, -14 + stone * 6, 34 + (stone % 2), 5, 3);
  }
  // A few roof glints and warm-lit windows create depth without making every pixel noisy.
  for (let glint = 0; glint < 7; glint += 1) {
    const gx = -46 + ((seed >>> (glint * 3)) & 7) * 13;
    const gy = -87 + ((seed >>> (glint * 2 + 1)) & 3) * 9;
    paint(glint % 2 ? roofLight : brass, gx, gy, 2, 1, 0.8);
  }

  // Winter overlay is drawn only across roof ridges/eaves; the facade remains untouched.
  if (coldAfternoon) {
    if (palette === 0) {
      drawSnowLip(-65, -98, 130, 0); drawSnowLip(-47, -44, 94, 5);
      paint(0xdce5ec, 41, -104, 10, 4);
    } else if (palette === 1) {
      drawSnowLip(-74, -83, 148, 3); drawSnowLip(-67, -40, 134, 8);
    } else if (palette === 2) {
      drawSnowLip(-73, -116, 146, 4); drawSnowLip(-48, -33, 96, 9);
    } else if (palette === 3) {
      drawSnowLip(-58, -107, 116, 2); drawSnowLip(-31, -98, 62, 11);
    } else if (palette === 4) {
      drawSnowLip(-64, -91, 128, 1); drawSnowLip(37, -44, 42, 7);
    } else if (palette === 5) {
      drawSnowLip(-75, -88, 150, 6);
    } else if (palette === 6) {
      drawSnowLip(-52, -107, 104, 5); drawSnowLip(-56, -54, 112, 12);
    } else {
      drawSnowLip(-74, -85, 148, 4); drawSnowLip(32, -103, 30, 13);
    }
    // Snow caps the chimney and the window ledges as a thin independent layer.
    paint(0xdce5ec, 37, -106, 17, 4);
    paint(0xeaf0f4, 40, -107, 10, 2);
    for (const windowX of [-47, 19]) {
      paint(0xdce5ec, windowX - 2, -1, 25, 2, 0.94);
    }
  }

  // Contact shadow follows the upper-left light source and trails six pixels right.
  paint(0x140f19, -wallWidth / 2 + 6, 32, wallWidth, 8, 0.18);
}

function hashIdentity(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}
