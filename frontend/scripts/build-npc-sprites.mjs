import sharp from 'sharp';
import { extrudeIsoActorFrame, NEXUS_ISO_ACTOR_FRAME_INDICES } from './npc-iso-extrusion.mjs';
import { copyFile, mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(process.cwd(), '..');
const sourceDir = path.join(root, 'images');
const outputDir = path.join(process.cwd(), 'public', 'images', 'npc-character-sprites');
const legacySourceDir = path.join(root, 'images', 'npc-character-sheets');
const legacyOutputDir = path.join(process.cwd(), 'public', 'images', 'npc-character-sheets');
const paletteDocument = JSON.parse(await readFile(path.join(process.cwd(), 'src', 'game', 'pixel-art-palette.json'), 'utf8'));
const pixelPalette = paletteDocument.colors.map((value) => Number.parseInt(value.slice(1), 16));
const pixelPaletteLookup = new Map();
function nearestPaletteColor(red, green, blue) {
  const key = ((red & 255) << 16) | ((green & 255) << 8) | (blue & 255);
  const cached = pixelPaletteLookup.get(key);
  if (cached !== undefined) return cached;
  let best = pixelPalette[0] ?? 0, bestDistance = Number.POSITIVE_INFINITY;
  for (const color of pixelPalette) {
    const dr = red - ((color >>> 16) & 255), dg = green - ((color >>> 8) & 255), db = blue - (color & 255);
    const distance = dr * dr * 0.30 + dg * dg * 0.59 + db * db * 0.11;
    if (distance < bestDistance) { bestDistance = distance; best = color; }
  }
  pixelPaletteLookup.set(key, best);
  return best;
}
const legacySheets = [
  'npc_fern-character-sheet.jpg','npc_bram-character-sheet.jpg','npc_nori-character-sheet.jpg',
  'npc_tofu-character-sheet.jpg','npc_kiko-character-sheet.jpg','npc_puddle-character-sheet.jpg',
  'npc_wisp-character-sheet.jpg','npc_sunny-character-sheet.jpg','npc_biscuit-character-sheet.jpg',
  'npc_pebble-character-sheet.jpg','npc_berry-character-sheet.jpg','npc_clover-character-sheet.jpg',
  'npc_miso-character-sheet.jpg','npc_button-character-sheet.jpg','npc_sprout-character-sheet.jpg',
  'npc_bubbles-character-sheet.jpg'
];
const sources = [
  ['npc_mira','npc-magnific-sheets/npc_mira.jpg','standard'],
  ['npc_pip','npc-magnific-sheets/npc_pip.jpg','standard'],
  ['npc_mochi','npc-magnific-sheets/npc_mochi.jpg','petite'],
  ['npc_lumi','npc-magnific-sheets/npc_lumi.jpg','standard'],
  ['npc_comet','npc_sheet_05_input_file_4.png','standard'],
  ['npc_maple','npc_sheet_06_input_file_5.png','standard'],
  ['npc_cocoa','npc_sheet_07_input_file_6.png','standard'],
  ['npc_daisy','npc_sheet_08_input_file_7.png','standard'],
  ['npc_socks','npc_sheet_09_input_file_8.png','petite'],
  ['npc_marsh','npc_marsh-character-sheet.png','standard'],
  ['npc_tinsel','npc_tinsel-character-sheet.png','tall'],
  ['npc_ginger','npc_ginger-character-sheet.png','standard'],
  ['npc_peko','npc_peko-character-sheet.png','standard'],
  ['npc_soda','npc_sheet_14_input_file_13.png','standard'],
  ['npc_lilac','npc_sheet_15_input_file_14.png','petite'],
  ['npc_oreo','npc_sheet_16_input_file_15.png','standard'],
  ['npc_moonie','npc_sheet_17_input_file_16.png','petite'],
  ['npc_rusty','npc_sheet_18_input_file_17.png','tall'],
  ['npc_poppy','npc_sheet_19_input_file_18.png','standard'],
  ['npc_sprinkles','npc_sheet_20_input_file_19.png','petite'],
  ['npc_kiwi','npc_sheet_21_input_file_20.png','petite'],
  ['npc_snowdrop','npc_sheet_22_input_file_21.png','petite'],
  ['npc_taffy','npc_sheet_23_input_file_22.png','standard'],
  ['npc_rocket','npc_sheet_24_input_file_23.png','standard'],
  ['npc_mint','npc_sheet_25_input_file_24.png','standard'],
  ['npc_doodle','npc_sheet_26_input_file_25.png','standard'],
  ['npc_pancake','npc_sheet_27_input_file_26.png','standard'],
  ['npc_ripple','npc_sheet_28_input_file_27.png','standard'],
  ['npc_fable','npc_sheet_29_input_file_28.png','standard'],
  ['npc_coral','npc_sheet_30_input_file_29.png','standard'],
  ['npc_waffle','npc_sheet_31_input_file_30.png','standard'],
  ['npc_finch','npc_sheet_32_input_file_31.png','standard'],
  ['npc_ember','npc_sheet_33_input_file_32.png','tall'],
  ['npc_mallow','npc_sheet_34_input_file_33.png','standard'],
  ['npc_sushi','npc_sheet_35_input_file_34.png','standard'],
  ['npc_tulip','npc_sheet_36_input_file_35.png','petite'],
  ['npc_zuzu','npc_sheet_37_input_file_36.png','standard'],
  ['npc_bean','npc_sheet_38_input_file_37.png','petite'],
  ['npc_captain','npc_sheet_39_input_file_38.png','tall'],
  ['npc_locket','npc_sheet_40_input_file_39.png','standard'],
  ['npc_fizz','npc_sheet_41_input_file_40.png','tall'],
  ['npc_sable','npc_sheet_42_input_file_41.png','tall'],
  ['npc_momo','npc_sheet_43_input_file_42.png','petite'],
  ['npc_peep','npc_sheet_44_input_file_43.png','petite'],
  ['npc_acorn','npc_sheet_45_input_file_44.png','standard'],
  ['npc_moth','npc_sheet_46_input_file_45.png','standard'],
  ['npc_bloop','npc_sheet_47_input_file_46.png','standard'],
  ['npc_kumo','npc_sheet_48_input_file_47.png','standard'],
  ['npc_velvet','npc_sheet_61_input_file_60.png','standard'],
  ['npc_saffron','npc_sheet_62_input_file_61.png','tall'],
  ['npc_quill','npc_sheet_52_input_file_51.png','standard'],
  ['npc_iris','npc_sheet_53_input_file_52.png','standard'],
  ['npc_orbit','npc_sheet_54_input_file_53.png','tall'],
  ['npc_marina','npc_sheet_72_input_file_71.png','tall'],
  ['npc_thistle','npc_sheet_57_input_file_56.png','tall'],
  ['npc_cinder','npc_sheet_50_input_file_49.png','standard'],
  ['npc_echo','npc_sheet_51_input_file_50.png','standard'],
  ['npc_fennel','npc_sheet_71_input_file_70.png','standard'],
  ['npc_sol','npc_sol-character-sheet.png','tall'],
  ['npc_mistral','npc_mistral-character-sheet.png','tall'],
  ['npc_peri','npc_peri-character-sheet.png','standard'],
  ['npc_emberly','npc_emberly-character-sheet.png','standard']
];

// Every resident is reduced to the same 16×32 source-pixel sprite. This is the
// native game grid: at 2× render scale, one 16px tile becomes the existing 32px
// movement cell. The original sheets remain untouched in /images.
const legacySources = [
  [
    "npc_fern",
    "npc-magnific-sheets/npc_fern.jpg",
    "standard"
  ],
  [
    "npc_bram",
    "npc-magnific-sheets/npc_bram.jpg",
    "tall"
  ],
  [
    "npc_nori",
    "npc-magnific-sheets/npc_nori.jpg",
    "standard"
  ],
  [
    "npc_tofu",
    "npc-magnific-sheets/npc_tofu.jpg",
    "petite"
  ],
  [
    "npc_kiko",
    "npc-magnific-sheets/npc_kiko.jpg",
    "standard"
  ],
  [
    "npc_puddle",
    "npc-magnific-sheets/npc_puddle.jpg",
    "petite"
  ],
  [
    "npc_wisp",
    "npc-magnific-sheets/npc_wisp.jpg",
    "petite"
  ],
  [
    "npc_sunny",
    "npc-magnific-sheets/npc_sunny.jpg",
    "standard"
  ],
  [
    "npc_biscuit",
    "npc-magnific-sheets/npc_biscuit.jpg",
    "tall"
  ],
  [
    "npc_pebble",
    "npc-magnific-sheets/npc_pebble.jpg",
    "petite"
  ],
  [
    "npc_berry",
    "npc-magnific-sheets/npc_berry.jpg",
    "standard"
  ],
  [
    "npc_clover",
    "npc-magnific-sheets/npc_clover.jpg",
    "standard"
  ],
  [
    "npc_miso",
    "npc-magnific-sheets/npc_miso.jpg",
    "standard"
  ],
  [
    "npc_button",
    "npc-magnific-sheets/npc_button.jpg",
    "standard"
  ],
  [
    "npc_sprout",
    "npc-magnific-sheets/npc_sprout.jpg",
    "standard"
  ],
  [
    "npc_bubbles",
    "npc-magnific-sheets/npc_bubbles.jpg",
    "standard"
  ],
  [
    "npc_aster",
    "npc-magnific-sheets/npc_aster.jpg",
    "petite"
  ],
  [
    "npc_postmark",
    "npc-magnific-sheets/npc_postmark.jpg",
    "standard"
  ]
];

function detectTitleBand(data, width, height, channels) {
  const scanHeight = Math.floor(height * 0.095);
  for (let y = 0; y < scanHeight; y += 2) {
    let minX = width;
    let maxX = -1;
    let count = 0;
    for (let x = 0; x < width; x += 2) {
      const offset = (y * width + x) * channels;
      if (data[offset] < 105 && data[offset + 1] < 105 && data[offset + 2] < 105 && data[offset + 3] > 180) {
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        count += 1;
      }
    }
    if (count > 18 && maxX - minX > width * 0.52) return true;
  }
  return false;
}

function sampleBackground(data, width, height, channels) {
  // Sample many points along all four edges. Five fixed samples can land on
  // a printed frame/title and shift the estimated paper colour far enough
  // that the old flood-fill leaves the entire beige grid opaque.
  const candidates = [];
  const stepX = Math.max(2, Math.floor(width / 48));
  const stepY = Math.max(2, Math.floor(height / 48));
  const add = (x, y) => {
    const offset = (y * width + x) * channels;
    const red = data[offset] ?? 0;
    const green = data[offset + 1] ?? 0;
    const blue = data[offset + 2] ?? 0;
    const brightness = (red * 0.299 + green * 0.587 + blue * 0.114);
    const chroma = Math.max(red, green, blue) - Math.min(red, green, blue);
    if (brightness >= 185 && chroma <= 92) candidates.push([red, green, blue]);
  };
  for (let x = 0; x < width; x += stepX) {
    add(x, 1); add(x, height - 2);
  }
  for (let y = 0; y < height; y += stepY) {
    add(1, y); add(width - 2, y);
  }
  if (candidates.length < 8) {
    for (const [x, y] of [[2,2],[width-3,2],[2,height-3],[width-3,height-3]]) add(x,y);
  }
  if (!candidates.length) return [245, 238, 222];
  const median = (channel) => {
    const values = candidates.map((sample) => sample[channel]).sort((a,b) => a-b);
    return values[Math.floor(values.length / 2)] ?? 245;
  };
  return [median(0), median(1), median(2)];
}

function isPaper(data, offset, bg) {
  const red=data[offset] ?? 0, green=data[offset+1] ?? 0, blue=data[offset+2] ?? 0;
  const brightness = red * 0.299 + green * 0.587 + blue * 0.114;
  const chroma = Math.max(red, green, blue) - Math.min(red, green, blue);
  // Production sheets use pale neutral graph paper as well as cream stock.
  // The faint grid is darker than the page edge; keeping the old 188 threshold
  // lets the grid survive background removal and get mistaken for character pixels.
  // A tighter neutral/chroma gate catches the grid while preserving saturated
  // skin, hair, cloth and the dark ink outlines around the actual character.
  if (brightness < 138 || chroma > 48) return false;
  const dr=red-bg[0], dg=green-bg[1], db=blue-bg[2];
  return dr*dr+dg*dg+db*db <= 108*108;
}

function removeBorderPaper(data, width, height, channels) {
  const bg = sampleBackground(data,width,height,channels);
  const visited = new Uint8Array(width*height);
  const queue = new Int32Array(width*height);
  let tail=0, head=0;
  const enqueue = index => {
    if (visited[index]) return;
    const offset=index*channels;
    if (!isPaper(data,offset,bg)) return;
    visited[index]=1;
    queue[tail++]=index;
  };
  for(let x=0;x<width;x++){enqueue(x);enqueue((height-1)*width+x);}
  for(let y=0;y<height;y++){enqueue(y*width);enqueue(y*width+width-1);}
  while(head<tail){
    const index=queue[head++];
    const x=index%width, y=Math.floor(index/width);
    data[index*channels+3]=0;
    // Eight-neighbour flood fill steps across the hairline paper grid without
    // leaking through the dark outlines around the character.
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
      if(dx===0&&dy===0)continue;
      const nx=x+dx,ny=y+dy;
      if(nx>=0&&nx<width&&ny>=0&&ny<height)enqueue(ny*width+nx);
    }
  }

  const removedOnOuterBorder=tail;
  let removedOnPanels=0;
  // Some generated sheets put the hero inside a fully enclosed rectangular
  // panel. Its paper field never touches the outer image edge, so edge-only
  // flood fill leaves one giant opaque cream rectangle around the character.
  // Remove only large, sheet-scale paper components; small pale clothing and
  // skin regions remain untouched even when they share the paper palette.
  const minimumPanelArea = Math.max(2_400, Math.round(width*height*0.008));
  for(let start=0;start<width*height;start++){
    if(visited[start])continue;
    const offset=start*channels;
    if(!isPaper(data,offset,bg)){visited[start]=1;continue;}
    head=0;tail=0;queue[tail++]=start;visited[start]=1;
    let minX=width,minY=height,maxX=-1,maxY=-1;
    while(head<tail){
      const index=queue[head++],x=index%width,y=Math.floor(index/width);
      minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);
      for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
        if(dx===0&&dy===0)continue;
        const nx=x+dx,ny=y+dy;
        if(nx<0||nx>=width||ny<0||ny>=height)continue;
        const next=ny*width+nx;
        if(visited[next])continue;
        visited[next]=1;
        if(isPaper(data,next*channels,bg))queue[tail++]=next;
      }
    }
    const componentWidth=maxX-minX+1,componentHeight=maxY-minY+1;
    if(tail>=minimumPanelArea && componentWidth>=width*0.1 && componentHeight>=height*0.12){
      for(let index=0;index<tail;index++){data[queue[index]*channels+3]=0;removedOnPanels++;}
    }
  }
  return removedOnOuterBorder + removedOnPanels;
}

function alphaBounds(data,width,height,channels){
  let minX=width,minY=height,maxX=-1,maxY=-1,opaque=0;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    if(data[(y*width+x)*channels+3] <= 8)continue;
    opaque++;
    minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);
  }
  return maxX<minX?null:{left:Math.max(0,minX-3),top:Math.max(0,minY-3),width:Math.min(width-1,maxX+3)-Math.max(0,minX-3)+1,height:Math.min(height-1,maxY+3)-Math.max(0,minY-3)+1,opaque};
}

/** Find the single full-body hero in the first sheet column after paper removal. */
function findHeroBounds(data, width, height, channels) {
  const scanWidth = Math.max(1, Math.min(width, Math.round(width * 0.33)));
  const scanHeight = Math.max(1, Math.min(height, Math.round(height * 0.98)));
  const visited = new Uint8Array(width * height);
  const stack = new Int32Array(width * height);
  let best = null;
  const largeComponents = [];

  for (let y = 0; y < scanHeight; y += 1) {
    for (let x = 0; x < scanWidth; x += 1) {
      const start = y * width + x;
      if (visited[start]) continue;
      if ((data[start * channels + 3] ?? 0) <= 12) { visited[start] = 1; continue; }

      let top = 0;
      stack[top++] = start;
      visited[start] = 1;
      let area = 0;
      let minX = x, maxX = x, minY = y, maxY = y;
      while (top > 0) {
        const index = stack[--top];
        const px = index % width;
        const py = Math.floor(index / width);
        area += 1;
        minX = Math.min(minX, px); maxX = Math.max(maxX, px);
        minY = Math.min(minY, py); maxY = Math.max(maxY, py);
        // Four-neighbour connectivity keeps nearby turnaround figures and
        // isolated panel decorations from joining the hero silhouette.
        const neighbours = [
          px > 0 ? index - 1 : -1,
          px + 1 < scanWidth ? index + 1 : -1,
          py > 0 ? index - width : -1,
          py + 1 < scanHeight ? index + width : -1
        ];
        for (const next of neighbours) {
          if (next < 0 || visited[next]) continue;
          visited[next] = 1;
          if ((data[next * channels + 3] ?? 0) > 12) stack[top++] = next;
        }
      }

      const boxWidth = maxX - minX + 1;
      const boxHeight = maxY - minY + 1;
      const centerX = (minX + maxX) / 2;
      const minArea = Math.max(900, Math.round(width * height * 0.0008));
      if (area > minArea * 0.35) largeComponents.push({ area, x: minX, y: minY, width: boxWidth, height: boxHeight, centerX: Math.round(centerX), accepted: true });
      if (area < minArea ||
          boxWidth < width * 0.065 || boxWidth > width * 0.36 ||
          boxHeight < height * 0.18 || boxHeight > height * 0.96 ||
          centerX > width * 0.25) {
        if (area > minArea * 0.35) largeComponents[largeComponents.length - 1].accepted = false;
        continue;
      }
      const score = area * Math.pow(boxHeight / Math.max(1, boxWidth), 0.35) * (1.3 - centerX / width);
      if (!best || score > best.score) best = { minX, maxX, minY, maxY, score };
    }
  }

  if (!best) {
    console.log('NPC_HERO_COMPONENT_DIAGNOSTICS', JSON.stringify(largeComponents.sort((a,b) => b.area-a.area).slice(0,8)));
    return null;
  }
  const boxWidth = best.maxX - best.minX + 1;
  const boxHeight = best.maxY - best.minY + 1;
  const padX = Math.max(8, Math.round(boxWidth * 0.045));
  const padY = Math.max(10, Math.round(boxHeight * 0.025));
  const left = Math.max(0, best.minX - padX);
  const top = Math.max(0, best.minY - padY);
  const right = Math.min(width - 1, best.maxX + padX);
  const bottom = Math.min(height - 1, best.maxY + padY);
  return { left, top, width: right - left + 1, height: bottom - top + 1 };
}

function findHeroBoundsInRegion(data, width, height, channels, region, options = {}) {
  const left = Math.max(0, Math.floor(width * region.left));
  const right = Math.min(width, Math.ceil(width * region.right));
  const top = Math.max(0, Math.floor(height * region.top));
  const bottom = Math.min(height, Math.ceil(height * region.bottom));
  const regionWidth = right - left, regionHeight = bottom - top;
  if (regionWidth < 8 || regionHeight < 8) return null;

  const visited = new Uint8Array(width * height);
  const stack = new Int32Array(regionWidth * regionHeight);
  const minArea = Math.max(options.minimumArea ?? 90, Math.round(width * height * (options.minAreaRatio ?? 0.000035)));
  const minWidthRatio = options.minWidthRatio ?? 0.09;
  const minHeightRatio = options.minHeightRatio ?? 0.34;
  const maxWidthRatio = options.maxWidthRatio ?? 0.98;
  const maxHeightRatio = options.maxHeightRatio ?? 0.99;
  let best = null;

  for (let y = top; y < bottom; y += 1) {
    for (let x = left; x < right; x += 1) {
      const start = y * width + x;
      if (visited[start]) continue;
      if ((data[start * channels + 3] ?? 0) <= 12) { visited[start] = 1; continue; }

      let stackSize = 0, area = 0;
      let minX = x, maxX = x, minY = y, maxY = y;
      stack[stackSize++] = start;
      visited[start] = 1;
      while (stackSize > 0) {
        const index = stack[--stackSize];
        const px = index % width, py = Math.floor(index / width);
        area += 1;
        minX = Math.min(minX, px); maxX = Math.max(maxX, px);
        minY = Math.min(minY, py); maxY = Math.max(maxY, py);
        const neighbours = [
          px > left ? index - 1 : -1,
          px + 1 < right ? index + 1 : -1,
          py > top ? index - width : -1,
          py + 1 < bottom ? index + width : -1
        ];
        for (const next of neighbours) {
          if (next < 0 || visited[next]) continue;
          visited[next] = 1;
          if ((data[next * channels + 3] ?? 0) > 12 && stackSize < stack.length) stack[stackSize++] = next;
        }
      }

      const boxWidth = maxX - minX + 1, boxHeight = maxY - minY + 1;
      if (area < minArea ||
          boxWidth < regionWidth * minWidthRatio || boxWidth > regionWidth * maxWidthRatio ||
          boxHeight < regionHeight * minHeightRatio || boxHeight > regionHeight * maxHeightRatio) continue;

      const clipped = (minX <= left + 1 ? 1 : 0) + (maxX >= right - 2 ? 1 : 0);
      const aspect = boxHeight / Math.max(1, boxWidth);
      const score = area * Math.min(2.5, Math.max(0.45, Math.sqrt(aspect))) * (clipped ? 0.64 : 1);
      if (!best || score > best.score) best = { minX, maxX, minY, maxY, area, score };
    }
  }
  if (!best) return null;

  const boxWidth = best.maxX - best.minX + 1, boxHeight = best.maxY - best.minY + 1;
  const padX = Math.max(4, Math.round(boxWidth * (options.padXRatio ?? 0.055)));
  const padY = Math.max(5, Math.round(boxHeight * (options.padYRatio ?? 0.035)));
  const cropLeft = Math.max(left, best.minX - padX);
  const cropTop = Math.max(top, best.minY - padY);
  const cropRight = Math.min(right - 1, best.maxX + padX);
  const cropBottom = Math.min(bottom - 1, best.maxY + padY);
  return {
    left: cropLeft, top: cropTop,
    width: cropRight - cropLeft + 1,
    height: cropBottom - cropTop + 1,
    area: best.area
  };
}

function chooseGrid(data, width, height, channels, layouts, columns, rows, options = {}) {
  let best = null;
  for (const layout of layouts) {
    const cells = [];
    let found = 0, area = 0;
    const cellWidth = (layout.right - layout.left) / columns;
    const cellHeight = (layout.bottom - layout.top) / rows;
    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        const region = {
          left: layout.left + column * cellWidth + cellWidth * (options.insetX ?? 0.035),
          right: layout.left + (column + 1) * cellWidth - cellWidth * (options.insetX ?? 0.035),
          top: layout.top + row * cellHeight + cellHeight * (options.insetTop ?? 0.035),
          bottom: layout.top + (row + 1) * cellHeight - cellHeight * (options.insetBottom ?? 0.085)
        };
        const bounds = findHeroBoundsInRegion(data,width,height,channels,region,options);
        cells.push(bounds);
        if (bounds) { found += 1; area += bounds.width * bounds.height; }
      }
    }
    const score = found * 1_000_000 + area;
    if (!best || score > best.score) best = { cells, found, area, columns, rows, layout, score };
  }
  return best ?? { cells: new Array(columns * rows).fill(null), found: 0, area: 0, columns, rows, layout: layouts[0], score: 0 };
}


/**
 * Find isolated accessory/keepsake components without copying any recognized
 * character silhouette. The source sheets often place pendants, maps, tools,
 * badges and companion props in the negative space around the resident.
 */
function findDetachedDetailBounds(data,width,height,channels,excludedBounds,limit=4){
  const total=width*height;
  const visited=new Uint8Array(total);
  const stack=new Int32Array(total);
  // Mask the known bodies/portraits before connected-component detection.
  for(const bounds of excludedBounds){
    if(!bounds)continue;
    const pad=8;
    const left=Math.max(0,Math.floor(bounds.left-pad));
    const top=Math.max(0,Math.floor(bounds.top-pad));
    const right=Math.min(width,Math.ceil(bounds.left+bounds.width+pad));
    const bottom=Math.min(height,Math.ceil(bounds.top+bounds.height+pad));
    for(let y=top;y<bottom;y++)visited.fill(1,y*width+left,y*width+right);
  }

  const candidates=[];
  const minArea=Math.max(90,Math.round(total*0.00012));
  const maxArea=Math.round(total*0.014);
  for(let start=0;start<total;start++){
    if(visited[start])continue;
    if((data[start*channels+3]??0)<=12){visited[start]=1;continue;}
    let stackSize=0,area=0,minX=width,minY=height,maxX=-1,maxY=-1;
    const colors=new Set();
    stack[stackSize++]=start;visited[start]=1;
    while(stackSize>0){
      const index=stack[--stackSize];
      const x=index%width,y=Math.floor(index/width),offset=index*channels;
      area++;
      minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);
      if((area&3)===0&&colors.size<24){
        const red=data[offset]??0,green=data[offset+1]??0,blue=data[offset+2]??0;
        colors.add(((red>>4)<<8)|((green>>4)<<4)|(blue>>4));
      }
      const neighbours=[
        x>0?index-1:-1,
        x+1<width?index+1:-1,
        y>0?index-width:-1,
        y+1<height?index+width:-1
      ];
      for(const next of neighbours){
        if(next<0||visited[next])continue;
        visited[next]=1;
        if((data[next*channels+3]??0)>12&&stackSize<stack.length)stack[stackSize++]=next;
      }
    }

    const boxWidth=maxX-minX+1,boxHeight=maxY-minY+1;
    const aspect=boxHeight/Math.max(1,boxWidth);
    const fillRatio=area/Math.max(1,boxWidth*boxHeight);
    if(area<minArea||area>maxArea||boxWidth<8||boxHeight<8||
       boxWidth>width*0.28||boxHeight>height*0.38||
       aspect<0.14||aspect>7.2||fillRatio<0.035||colors.size<3)continue;
    const left=Math.max(0,minX-6),top=Math.max(0,minY-6);
    const right=Math.min(width-1,maxX+6),bottom=Math.min(height-1,maxY+6);
    candidates.push({
      left,top,width:right-left+1,height:bottom-top+1,area,colorCount:colors.size,
      score:area*Math.min(2.2,Math.max(0.55,Math.sqrt(aspect)))*Math.min(1.8,colors.size/8)
    });
  }

  candidates.sort((left,right)=>right.score-left.score);
  const selected=[];
  for(const candidate of candidates){
    const cx=candidate.left+candidate.width/2,cy=candidate.top+candidate.height/2;
    const duplicate=selected.some(existing=>{
      const ex=existing.left+existing.width/2,ey=existing.top+existing.height/2;
      const dx=cx-ex,dy=cy-ey;
      const overlapX=Math.max(0,Math.min(candidate.left+candidate.width,existing.left+existing.width)-Math.max(candidate.left,existing.left));
      const overlapY=Math.max(0,Math.min(candidate.top+candidate.height,existing.top+existing.height)-Math.max(candidate.top,existing.top));
      const overlap=overlapX*overlapY/Math.max(1,Math.min(candidate.width*candidate.height,existing.width*existing.height));
      return overlap>0.12||(dx*dx+dy*dy)<144;
    });
    if(duplicate)continue;
    selected.push(candidate);
    if(selected.length>=limit)break;
  }
  return selected;
}

async function create128RigFrame(pixels, width, height, channels, bounds, archetype, kind = 'body') {
  if (!bounds) return null;
  const crop = await sharp(pixels, { raw: { width, height, channels } })
    .extract({ left: bounds.left, top: bounds.top, width: bounds.width, height: bounds.height })
    .ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const trim = alphaBounds(crop.data,crop.info.width,crop.info.height,crop.info.channels);
  if (!trim) return null;
  let isolated = await sharp(crop.data,{raw:{width:crop.info.width,height:crop.info.height,channels:4}})
    .extract({left:trim.left,top:trim.top,width:trim.width,height:trim.height})
    .raw().toBuffer({resolveWithObject:true});

  // Expression cells are bust portraits. Keep the authored head/hair and trim away torso.
  if (kind === 'expression') {
    const headHeight = Math.max(1, Math.min(isolated.info.height, Math.round(isolated.info.height * 0.68)));
    isolated = await sharp(isolated.data,{raw:{width:isolated.info.width,height:isolated.info.height,channels:4}})
      .extract({left:0,top:0,width:isolated.info.width,height:headHeight})
      .raw().toBuffer({resolveWithObject:true});
  }

  const limits = kind === 'expression'
    ? { width: 88, height: 84 }
    : kind === 'detail'
      ? { width: 112, height: 112 }
      : { width: 104, height: archetype === 'petite' ? 100 : archetype === 'tall' ? 116 : 108 };
  const scale = Math.min(limits.width / isolated.info.width, limits.height / isolated.info.height);
  const drawWidth = Math.max(1,Math.round(isolated.info.width*scale));
  const drawHeight = Math.max(1,Math.round(isolated.info.height*scale));
  const resized = await sharp(isolated.data,{raw:{width:isolated.info.width,height:isolated.info.height,channels:4}})
    .resize(drawWidth,drawHeight,{fit:'fill',kernel:'nearest'})
    .ensureAlpha().raw().toBuffer();

  const rig = Buffer.alloc(128*128*4);
  const left = Math.floor(((128-drawWidth)/2)/2)*2;
  const rawTop = kind === 'body' || kind === 'action' ? 116-drawHeight
    : kind === 'expression' ? 3
      : Math.floor((128-drawHeight)/2);
  const top = Math.floor(rawTop/2)*2;
  for(let y=0;y<drawHeight;y++) for(let x=0;x<drawWidth;x++) {
    const sourceOffset=(y*drawWidth+x)*4;
    const alpha=resized[sourceOffset+3]??0;
    if(alpha<12)continue;
    const targetY=top+y;
    if((kind==='body'||kind==='action') && targetY>115) continue;
    const targetOffset=(targetY*128+left+x)*4;
    rig[targetOffset]=resized[sourceOffset]??0;
    rig[targetOffset+1]=resized[sourceOffset+1]??0;
    rig[targetOffset+2]=resized[sourceOffset+2]??0;
    rig[targetOffset+3]=alpha;
  }
  // Validate the authored foot pivot at build time instead of shipping a
  // stretched or background-contaminated body frame for the browser test to find.
  if(kind==='body'||kind==='action'){
    let minX=128,minY=128,maxX=-1,maxY=-1,opaque=0;
    for(let y=0;y<128;y++)for(let x=0;x<128;x++){
      if(rig[(y*128+x)*4+3]<=12)continue;
      opaque++;minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);
    }
    // Action slots are rendered as full-body poses in PlayScene. Reject busts,
    // detached prop panels and partial crops instead of passing them off as actions.
    const minHeight=kind==='body'?68:kind==='action'?80:0;
    const minOpaque=kind==='body'?500:kind==='action'?420:0;
    if(maxY>115 || maxY<108 || maxX<minX || maxY-minY<minHeight || opaque<minOpaque) {
      if(kind==='action') return null;
      throw new Error('Invalid full-body rig or foot pivot for '+kind+': bounds '+minX+','+minY+'-'+maxX+','+maxY+' with '+opaque+' pixels.');
    }
  }
  // Quantize opaque pixels to the shared Nexus palette and remove semi-transparent
  // antialias halos so the exported frames use the same pixel language as terrain.
  for (let offset = 0; offset < rig.length; offset += 4) {
    const alpha = rig[offset + 3] ?? 0;
    if (alpha < 112) {
      rig[offset] = 0; rig[offset + 1] = 0; rig[offset + 2] = 0; rig[offset + 3] = 0;
      continue;
    }
    const color = nearestPaletteColor(rig[offset] ?? 0, rig[offset + 1] ?? 0, rig[offset + 2] ?? 0);
    rig[offset] = (color >>> 16) & 255; rig[offset + 1] = (color >>> 8) & 255;
    rig[offset + 2] = color & 255; rig[offset + 3] = 255;
  }
  return rig;
}

function makeNpcAtlas(frames) {
  const frameCount = 26;
  const frameWidth = 128;
  const frameHeight = 128;
  const atlasWidth = frameWidth * frameCount;
  const atlas = Buffer.alloc(atlasWidth * frameHeight * 4);

  // The atlas is a single wide row of frames. Copy each source row into that
  // frame's x-offset; a single contiguous Buffer.copy would instead lay the
  // frames end-to-end across scanlines and turn every NPC into horizontal bands.
  frames.forEach((frame,index) => {
    if (!frame || frame.length !== frameWidth * frameHeight * 4) return;
    for (let y = 0; y < frameHeight; y += 1) {
      const sourceStart = y * frameWidth * 4;
      const destinationStart = (y * atlasWidth + index * frameWidth) * 4;
      frame.copy(
        atlas,
        destinationStart,
        sourceStart,
        sourceStart + frameWidth * 4
      );
    }
  });

  return { data: atlas, width: atlasWidth, height: frameHeight, frameCount };
}

/** Extract a transparent head overlay from this resident's own front-view body rig. */
async function createHeadOnlyFallbackFrame(bodyFrame) {
  if (!bodyFrame || bodyFrame.length !== 128*128*4) return null;
  let minX=128,minY=128,maxX=-1,maxY=-1;
  for(let y=0;y<128;y++)for(let x=0;x<128;x++){
    if((bodyFrame[(y*128+x)*4+3]??0)<=12)continue;
    minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);
  }
  if(maxX<minX||maxY<minY)return null;
  const bodyHeight=maxY-minY+1;
  const headBottom=Math.min(maxY+1,minY+Math.max(30,Math.round(bodyHeight*0.48)));
  const cropWidth=maxX-minX+1;
  const cropHeight=headBottom-minY;
  if(cropWidth<8||cropHeight<8)return null;
  const resized=await sharp(bodyFrame,{raw:{width:128,height:128,channels:4}})
    .extract({left:minX,top:minY,width:cropWidth,height:cropHeight})
    .resize(78,76,{fit:'inside',kernel:'nearest',withoutEnlargement:false})
    .ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const overlay=Buffer.alloc(128*128*4);
  const left=Math.floor(((128-resized.info.width)/2)/2)*2;
  const top=4;
  let copied=0;
  for(let y=0;y<resized.info.height;y++)for(let x=0;x<resized.info.width;x++){
    const source=(y*resized.info.width+x)*4;
    if((resized.data[source+3]??0)<=12)continue;
    const target=((top+y)*128+left+x)*4;
    overlay[target]=resized.data[source]??0;
    overlay[target+1]=resized.data[source+1]??0;
    overlay[target+2]=resized.data[source+2]??0;
    overlay[target+3]=resized.data[source+3]??0;
    copied++;
  }
  return copied>=240?overlay:null;
}

function hasOpaquePixels(frame,minimum=1){
  if(!frame||frame.length!==128*128*4)return false;
  let count=0;
  for(let offset=3;offset<frame.length;offset+=4)if((frame[offset]??0)>12&&++count>=minimum)return true;
  return false;
}

/**
 * Magnific character boards use editorial layouts rather than a uniform grid:
 * bust portraits, full-body actions and isolated accessories can share one row.
 * These roles were reviewed against each original 1024×512 source sheet. Indices
 * are the left-to-right connected subject cells from the selected lower-row grid.
 * Explicit detail cells are never sent through the actor foot-pivot rig.
 */
const MAGNIFIC_LOWER_PANEL_ROLE_OVERRIDES = Object.freeze({
  npc_mira:   {expression:[0,1], action:[2,3,4,5]},
  npc_pip:    {expression:[0,1,2,3,4,5], action:[]},
  npc_mochi:  {expression:[0,1,3], action:[2,5]},
  npc_lumi:   {expression:[], action:[0,1,2,3,4]},
  // Aster's replacement sheet uses one chart pose, three expressions, and two telescope actions.
  npc_aster:  {expression:[1,2,3], action:[0,4,5]},
  npc_fern:   {expression:[0,1,2,4], action:[3,5]},
  npc_bram:   {expression:[0,1,2], action:[3,5], detail:[4]},
  npc_nori:   {expression:[], action:[0,1,2,3,4,5,6]},
  npc_tofu:   {expression:[], action:[0,1,2,3,4]},
  npc_kiko:   {expression:[], action:[0,1,2,4,5]},
  // Puddle's lower-row frog-like poses conflict with the canonical humanoid
  // pond-sprite turnaround. Keep the umbrella close-up as a detail, but never
  // feed those alternate species poses into the 26-frame actor rig.
  npc_puddle: {expression:[], action:[], detail:[1], ignore:[0,2,3,5,6]},
  // Only two Wisp action panels preserve the pale lavender-haired night-light
  // identity. Three costume/face-drift panels are explicitly excluded.
  npc_wisp:   {expression:[], action:[0,3], ignore:[1,2,4]},
  npc_sunny:  {expression:[], action:[0,1,2,3,4,5]},
  npc_biscuit:{expression:[0,1,2,3,4,5], action:[], detail:[6]},
  npc_pebble: {expression:[0,1,2,3], action:[], detail:[4]},
  npc_berry:  {expression:[0,1,2,3], action:[4]},
  npc_clover: {expression:[0,1,2,3], action:[], detail:[4,5,6,7]},
  npc_miso:   {expression:[], action:[0,1,2,3,4]},
  npc_button: {expression:[], action:[0,1,2,3,4]},
  // Panel 1 contains two characters; keep it out of Sprout's identity rig.
  npc_sprout: {expression:[], action:[0,2,3,4], ignore:[1]},
  npc_bubbles:{expression:[], action:[0,1,2,3,4]}
});

const LEGACY_CHARACTER_SHEET_SUPPLEMENT_IDS=Object.freeze(["npc_berry","npc_biscuit","npc_bram","npc_bubbles","npc_button","npc_clover","npc_fern","npc_kiko","npc_lumi","npc_mira","npc_miso","npc_mochi","npc_nori","npc_pebble","npc_pip","npc_puddle","npc_sprout","npc_sunny","npc_tofu","npc_wisp"]);
const LEGACY_CHARACTER_SHEET_SUPPLEMENT_SOURCES=Object.freeze(Object.fromEntries(
  LEGACY_CHARACTER_SHEET_SUPPLEMENT_IDS.map(id=>[id,[{
    file:'npc-character-sheets/'+id+'-character-sheet.jpg',
    // The reviewed legacy boards share a five-view turnaround above a lower
    // eight-panel strip. Panels 0–3 are identity-matched expressions, panel 4
    // is detached role art, and panels 5–7 are full-body actions.
    columns:8,
    expressionPanels:[0,1,2,3],
    actionPanels:[5,6,7],
    expressionRegion:{left:0.012,right:0.988,top:0.50,bottom:0.988},
    actionRegion:{left:0.012,right:0.988,top:0.50,bottom:0.988},
    expressionOptions:{minAreaRatio:0.000014,minWidthRatio:0.08,minHeightRatio:0.22,maxWidthRatio:0.92,maxHeightRatio:0.99,padXRatio:0.035,padYRatio:0.025,insetX:0.025,insetTop:0.03,insetBottom:0.055},
    actionOptions:{minAreaRatio:0.000014,minWidthRatio:0.08,minHeightRatio:0.38,maxWidthRatio:0.92,maxHeightRatio:0.99,padXRatio:0.035,padYRatio:0.025,insetX:0.025,insetTop:0.03,insetBottom:0.055}
  }]]))
);

const MAGNIFIC_SUPPLEMENTAL_FRAME_SOURCES = Object.freeze({
  ...LEGACY_CHARACTER_SHEET_SUPPLEMENT_SOURCES,
  npc_aster: [
    {
      file:'npc-magnific-sheets/npc_aster-expanded.jpg',
      // This board has seven expression and seven action panels beneath the
      // five-view turnaround; an eighth column split the edge panels in half.
      columns:7,
      expressionPanels:[0,1,2,3,4,5,6],
      actionPanels:[0,1,2,3,4,5,6],
      expressionRegion:{left:0.012,right:0.988,top:0.375,bottom:0.645},
      actionRegion:{left:0.012,right:0.988,top:0.645,bottom:0.988}
    },
    {
      file:'npc-magnific-sheets/npc_aster-agent-supplement.jpg',
      columns:6,
      expressionPanels:[0,1,2,3,4,5],
      actionPanels:[0,1,2,3,4,5],
      expressionRegion:{left:0.012,right:0.988,top:0.01,bottom:0.49},
      actionRegion:{left:0.012,right:0.988,top:0.50,bottom:0.988},
      expressionOptions:{minAreaRatio:0.000014,minWidthRatio:0.08,minHeightRatio:0.22,maxWidthRatio:0.92,maxHeightRatio:0.99,padXRatio:0.035,padYRatio:0.025,insetX:0.025,insetTop:0.03,insetBottom:0.055},
      actionOptions:{minAreaRatio:0.000014,minWidthRatio:0.08,minHeightRatio:0.38,maxWidthRatio:0.92,maxHeightRatio:0.99,padXRatio:0.035,padYRatio:0.025,insetX:0.025,insetTop:0.03,insetBottom:0.055}
    }
  ],
  npc_postmark: [
    {
      file:'npc-magnific-sheets/npc_postmark-expanded.jpg',
      columns:8,
      expressionPanels:[0,1,2,3,4,5,6,7],
      actionPanels:[0,1,2,3,4,5,6],
      expressionRegion:{left:0.012,right:0.988,top:0.375,bottom:0.645},
      actionRegion:{left:0.012,right:0.988,top:0.645,bottom:0.988}
    },
    {
      file:'npc-magnific-sheets/npc_postmark-agent-supplement.jpg',
      columns:6,
      expressionPanels:[0,1,2,3,4,5],
      // The lower six courier scenes are full-body, role-specific delivery
      // actions (letters, mailbox and pigeon post), not decorative props.
      actionPanels:[0,1,2,3,4,5],
      expressionRegion:{left:0.012,right:0.988,top:0.01,bottom:0.49},
      actionRegion:{left:0.012,right:0.988,top:0.50,bottom:0.988},
      expressionOptions:{minAreaRatio:0.000014,minWidthRatio:0.08,minHeightRatio:0.30,maxWidthRatio:0.92,maxHeightRatio:0.99,padXRatio:0.035,padYRatio:0.025,insetX:0.025,insetTop:0.03,insetBottom:0.055}
    }
  ]
});

async function buildOne(id,file,archetype) {
  const isMagnificSheet = file.startsWith('npc-magnific-sheets/');
  const input = path.join(sourceDir,file);
  const meta = await sharp(input).metadata();
  if (!meta.width || !meta.height) throw new Error('Invalid NPC sheet: '+file);
  const extracted = await sharp(input).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const width = extracted.info.width, height = extracted.info.height, channels = extracted.info.channels;
  const pixels = extracted.data;
  const removedPaperPixels = removeBorderPaper(pixels,width,height,channels);
  if (removedPaperPixels/(width*height) < 0.12) {
    throw new Error('Could not isolate paper background for '+id+' ('+file+').');
  }

  const showcaseBounds = isMagnificSheet
    ? findHeroBoundsInRegion(pixels,width,height,channels,
        {left:0.005,right:0.195,top:0.01,bottom:0.49},
        {minAreaRatio:0.00005,minWidthRatio:0.08,minHeightRatio:0.48,maxHeightRatio:0.99,padXRatio:0.045,padYRatio:0.025})
      ?? findHeroBounds(pixels,width,height,channels)
    : findHeroBounds(pixels,width,height,channels);
  if (!showcaseBounds) throw new Error('Could not isolate the main full-body character for '+id+' ('+file+').');
  const showcase = await create128RigFrame(pixels,width,height,channels,showcaseBounds,archetype,'body');
  if (!showcase) throw new Error('The main showcase crop is empty for '+id+' ('+file+').');

  // Turnaround strips vary between four-view and five-view source layouts.
  const directionGrid = chooseGrid(pixels,width,height,channels,isMagnificSheet ? [
    // Magnific sheets place five turnaround poses across the complete top row.
    {left:0.01,right:0.99,top:0.015,bottom:0.49},
    {left:0.02,right:0.985,top:0.035,bottom:0.48}
  ] : [
    {left:0.365,right:0.99,top:0.055,bottom:0.415},
    {left:0.365,right:0.99,top:0.095,bottom:0.425},
    {left:0.375,right:0.985,top:0.125,bottom:0.435}
  ],5,1,isMagnificSheet
    ? {minAreaRatio:0.00004,minWidthRatio:0.12,minHeightRatio:0.46,padXRatio:0.04,padYRatio:0.03,insetX:0.045,insetTop:0.035,insetBottom:0.05}
    : {minAreaRatio:0.000045,minWidthRatio:0.075,minHeightRatio:0.30,padXRatio:0.045,padYRatio:0.03});
  const fourDirectionGrid = isMagnificSheet ? {found:0,area:0,cells:[],columns:4} : chooseGrid(pixels,width,height,channels,[
    {left:0.365,right:0.99,top:0.095,bottom:0.425},
    {left:0.375,right:0.985,top:0.125,bottom:0.435}
  ],4,1,{minAreaRatio:0.000045,minWidthRatio:0.075,minHeightRatio:0.30,padXRatio:0.045,padYRatio:0.03});
  const selectedDirections = isMagnificSheet
    ? directionGrid
    : directionGrid.found >= 5 && directionGrid.area > fourDirectionGrid.area * 1.05
      ? directionGrid : fourDirectionGrid;
  if (isMagnificSheet && selectedDirections.found < 4) {
    throw new Error('Magnific turnaround layout could not be read for '+id+': found '+selectedDirections.found+' of 5 top-row views.');
  }

  let frontBounds, quarterBounds, leftBounds, rightBounds, backBounds;
  if (selectedDirections.columns === 5) {
    [frontBounds,quarterBounds,leftBounds,rightBounds,backBounds] = selectedDirections.cells;
  } else {
    [frontBounds,backBounds,leftBounds,rightBounds] = selectedDirections.cells;
    quarterBounds = frontBounds;
  }
  const directionBounds = [frontBounds,quarterBounds,leftBounds,rightBounds,backBounds];
  const detailExclusionBounds=[showcaseBounds,...directionBounds.filter(Boolean)];
  const directions = [];
  for (const bounds of directionBounds) {
    directions.push(await create128RigFrame(pixels,width,height,channels,bounds ?? showcaseBounds,archetype,'body') ?? Buffer.from(showcase));
  }

  // Magnific sheets are 5–7 panel character boards, not ten tiny cells.
  // The lower row is kept intact: splitting each panel in half clips bodies and
  // makes portraits/props look like unrelated animation frames.
  let sourceLayout = 'native-production-grid';
  let expressionBounds = [];
  let actionBounds = [];
  let portraitBounds = [];
  let lowerPanelsFound = 0;
  let lowerPanelColumns = 0;
  let lowerPanelClassifications = [];
  const lowerPanelDetailBounds = [];
  if (isMagnificSheet) {
    const lowerRegion = [{left:0.012,right:0.988,top:0.49,bottom:0.988}];
    const lowerGridCandidates = [5,6,7,8].map((columns) =>
      chooseGrid(pixels,width,height,channels,lowerRegion,columns,1,{
        minAreaRatio:0.000018,minWidthRatio:0.075,minHeightRatio:0.18,
        maxWidthRatio:0.90,maxHeightRatio:0.98,
        padXRatio:0.035,padYRatio:0.03,
        insetX:0.025,insetTop:0.035,insetBottom:0.065
      })
    );
    // Score candidate grids by complete, uncut standing silhouettes rather
    // than raw component count. An eight-column grid can otherwise split one
    // full-body pose into two tall half-characters and appear to "find" more.
    const getCompletePanelCount=(grid)=>{
      const cellWidth=(grid.layout.right-grid.layout.left)/grid.columns;
      const cellHeight=grid.layout.bottom-grid.layout.top;
      return grid.cells.filter((bounds,index)=>{
        if(!bounds)return false;
        const column=index%grid.columns;
        const cellLeft=(grid.layout.left+column*cellWidth+cellWidth*0.025)*width;
        const cellRight=(grid.layout.left+(column+1)*cellWidth-cellWidth*0.025)*width;
        const touchesHorizontalEdge=bounds.left<=cellLeft+2||bounds.left+bounds.width>=cellRight-2;
        const aspect=bounds.height/Math.max(1,bounds.width);
        const relativePanelHeight=bounds.height/Math.max(1,height*cellHeight);
        return !touchesHorizontalEdge&&aspect>=1.12&&relativePanelHeight>=0.46;
      }).length;
    };
    const scoredLowerGrids=lowerGridCandidates.map(grid=>({
      ...grid,completePanels:getCompletePanelCount(grid)
    }));
    const lowerGrid=scoredLowerGrids.sort((left,right)=>
      right.completePanels-left.completePanels||
      right.found-left.found||
      left.columns-right.columns||
      right.area-left.area
    )[0];
    if (!lowerGrid || lowerGrid.found < 2) {
      throw new Error('Could not isolate Magnific lower-row character panels for '+id+'.');
    }
    lowerPanelsFound = lowerGrid.found;
    lowerPanelColumns = lowerGrid.columns;
    sourceLayout = 'magnific-five-view-lower-'+lowerGrid.columns+'-panel';
    const lowerCellWidth=(lowerGrid.layout.right-lowerGrid.layout.left)/lowerGrid.columns;
    const lowerCellHeight=lowerGrid.layout.bottom-lowerGrid.layout.top;
    const roleOverride=MAGNIFIC_LOWER_PANEL_ROLE_OVERRIDES[id];
    for (const [index,componentBounds] of lowerGrid.cells.entries()) {
      if (!componentBounds) continue;
      const aspectRatio=componentBounds.height/Math.max(1,componentBounds.width);
      const relativeHeight=componentBounds.height/Math.max(1,height*lowerCellHeight);
      const relativeWidth=componentBounds.width/Math.max(1,width*lowerCellWidth);
      const explicitRole=roleOverride?.ignore?.includes(index)?'ignore'
        :roleOverride?.expression.includes(index)?'expression'
        :roleOverride?.action.includes(index)?'action'
        :roleOverride?.detail?.includes(index)?'detail'
        :undefined;
      // Every source panel has a reviewed role. Keep a conservative shape-based
      // fallback only for future sheets that have not yet received an override.
      const role=explicitRole??(relativeHeight>=0.50||(relativeHeight>=0.45&&aspectRatio>=1.22)?'action':'expression');
      const sourceBounds={left:componentBounds.left,top:componentBounds.top,width:componentBounds.width,height:componentBounds.height};
      if(role==='ignore'){
        // Extra-character panels, species drift and costume mismatches must
        // never enter an NPC's expression/action rig or accessory discovery.
        detailExclusionBounds.push(componentBounds);
        lowerPanelClassifications.push({
          panelIndex:index,classification:'ignored-identity-risk',frameIndex:null,
          aspectRatio:Number(aspectRatio.toFixed(3)),
          relativeHeight:Number(relativeHeight.toFixed(3)),
          relativeWidth:Number(relativeWidth.toFixed(3)),
          sourceBounds
        });
        continue;
      }
      if(role==='detail'){
        const frameIndex=lowerPanelDetailBounds.length;
        lowerPanelDetailBounds.push(componentBounds);
        detailExclusionBounds.push(componentBounds);
        lowerPanelClassifications.push({
          panelIndex:index,classification:'detail',frameIndex,
          aspectRatio:Number(aspectRatio.toFixed(3)),
          relativeHeight:Number(relativeHeight.toFixed(3)),
          relativeWidth:Number(relativeWidth.toFixed(3)),
          sourceBounds
        });
        continue;
      }
      if(role==='action'){
        const frame=await create128RigFrame(
          pixels,width,height,channels,componentBounds,archetype,'action'
        );
        if(!frame||!hasOpaquePixels(frame,280)){
          if(explicitRole)throw new Error('Audited full-body action panel failed validation for '+id+' panel '+index+'.');
          continue;
        }
        const frameIndex=actionBounds.length;
        actionBounds.push(componentBounds);
        detailExclusionBounds.push(componentBounds);
        lowerPanelClassifications.push({
          panelIndex:index,classification:'action',frameIndex,
          aspectRatio:Number(aspectRatio.toFixed(3)),
          relativeHeight:Number(relativeHeight.toFixed(3)),
          relativeWidth:Number(relativeWidth.toFixed(3)),
          sourceBounds
        });
        continue;
      }
      const expression=await create128RigFrame(
        pixels,width,height,channels,componentBounds,archetype,'expression'
      );
      if(!expression||!hasOpaquePixels(expression,150)){
        if(explicitRole)throw new Error('Audited portrait panel failed head-crop validation for '+id+' panel '+index+'.');
        continue;
      }
      const frameIndex=expressionBounds.length;
      expressionBounds.push(componentBounds);
      detailExclusionBounds.push(componentBounds);
      lowerPanelClassifications.push({
        panelIndex:index,classification:'expression',frameIndex,
        aspectRatio:Number(aspectRatio.toFixed(3)),
        relativeHeight:Number(relativeHeight.toFixed(3)),
        relativeWidth:Number(relativeWidth.toFixed(3)),
        sourceBounds
      });
    }
  } else {
    const expressionGrid = chooseGrid(pixels,width,height,channels,[
      {left:0.345,right:0.99,top:0.365,bottom:0.68},
      {left:0.345,right:0.99,top:0.405,bottom:0.69},
      {left:0.02,right:0.99,top:0.365,bottom:0.68},
      {left:0.02,right:0.99,top:0.405,bottom:0.69}
    ],4,2,{minAreaRatio:0.000018,minWidthRatio:0.08,minHeightRatio:0.30,maxHeightRatio:0.99,padXRatio:0.07,padYRatio:0.04,insetX:0.045,insetTop:0.04,insetBottom:0.11});
    const actionGrid = chooseGrid(pixels,width,height,channels,[
      {left:0.02,right:0.685,top:0.655,bottom:0.985},
      {left:0.02,right:0.72,top:0.68,bottom:0.99},
      {left:0.02,right:0.685,top:0.685,bottom:0.99},
      {left:0.02,right:0.72,top:0.66,bottom:0.985}
    ],4,2,{minAreaRatio:0.000018,minWidthRatio:0.07,minHeightRatio:0.24,maxHeightRatio:0.99,padXRatio:0.06,padYRatio:0.03,insetX:0.035,insetTop:0.035,insetBottom:0.12});
    expressionBounds = expressionGrid.cells;
    actionBounds = actionGrid.cells;
    detailExclusionBounds.push(...expressionBounds.filter(Boolean),...actionBounds.filter(Boolean));
  }
  const emotions = [];
  for (let index=0;index<8;index++) {
    emotions.push(await create128RigFrame(pixels,width,height,channels,expressionBounds[index] ?? null,archetype,'expression'));
  }
  const portraitEmotionFrames=[];
  // Rehome explicit short-panel upper bodies to vacant expression slots. They
  // remain same-resident portraits and are never stretched into standing poses.
  for(const bounds of portraitBounds){
    const portrait=await create128RigFrame(pixels,width,height,channels,bounds,archetype,'expression');
    if(!portrait)continue;
    const emotionSlot=emotions.findIndex((frame)=>!frame);
    if(emotionSlot<0)break;
    emotions[emotionSlot]=portrait;
    portraitEmotionFrames.push(emotionSlot);
  }
  const actions = [];
  for (let index=0;index<8;index++) {
    const bounds=actionBounds[index]??null;
    const actionFrame=await create128RigFrame(pixels,width,height,channels,bounds,archetype,'action');
    actions.push(actionFrame);
    // A tall lower-row panel can still be a bust/portrait rather than a standing
    // pose. If it fails the foot-pivot rig, reuse only its upper head area as an
    // emotion overlay for this same resident.
    if(!actionFrame&&isMagnificSheet&&bounds){
      const portrait=await create128RigFrame(pixels,width,height,channels,bounds,archetype,'expression');
      if(portrait){
        const emotionSlot=emotions.findIndex((frame)=>!frame);
        if(emotionSlot>=0){
          emotions[emotionSlot]=portrait;
          portraitEmotionFrames.push(emotionSlot);
        }
      }
    }
  }

  // Some approved identity sheets need a second, role-specific board to fill
  // the full 8-expression + 8-action rig. The main source still owns the
  // five-view turnaround; these supplemental boards feed only vacant frame slots.
  const supplementalFrameConfigs=MAGNIFIC_SUPPLEMENTAL_FRAME_SOURCES[id]??[];
  const supplementalFrameSourceFiles=[];
  const supplementalPanelClassifications=[];
  const supplementalEmotionSlotsUsed=[];
  const supplementalActionSlotsUsed=[];
  if(isMagnificSheet){
    for(const supplementalFrameConfig of supplementalFrameConfigs){
      const supplementalInput=path.join(sourceDir,supplementalFrameConfig.file);
      const supplementalMeta=await sharp(supplementalInput).metadata();
      if(!supplementalMeta.width||!supplementalMeta.height)throw new Error('Invalid supplemental NPC sheet for '+id+': '+supplementalFrameConfig.file);
      const supplementalExtracted=await sharp(supplementalInput).ensureAlpha().raw().toBuffer({resolveWithObject:true});
      const sw=supplementalExtracted.info.width,sh=supplementalExtracted.info.height,sch=supplementalExtracted.info.channels;
      const spixels=supplementalExtracted.data;
      const supplementalPaperRemoved=removeBorderPaper(spixels,sw,sh,sch);
      if(supplementalPaperRemoved/(sw*sh)<0.12)throw new Error('Could not isolate supplemental paper background for '+id+'.');
      supplementalFrameSourceFiles.push(supplementalFrameConfig.file);
      const defaultPanelOptions={
        minAreaRatio:0.000014,minWidthRatio:0.12,minHeightRatio:0.48,
        maxWidthRatio:0.90,maxHeightRatio:0.99,
        padXRatio:0.035,padYRatio:0.025,insetX:0.025,insetTop:0.035,insetBottom:0.055
      };
      const expressionGrid=supplementalFrameConfig.expressionPanels.length
        ? chooseGrid(spixels,sw,sh,sch,[supplementalFrameConfig.expressionRegion],supplementalFrameConfig.columns,1,{
            ...defaultPanelOptions,...(supplementalFrameConfig.expressionOptions??{})
          })
        : {cells:[]};
      const actionGrid=supplementalFrameConfig.actionPanels.length
        ? chooseGrid(spixels,sw,sh,sch,[supplementalFrameConfig.actionRegion],supplementalFrameConfig.columns,1,{
            ...defaultPanelOptions,...(supplementalFrameConfig.actionOptions??{})
          })
        : {cells:[]};
      for(const panelIndex of supplementalFrameConfig.expressionPanels){
        const bounds=expressionGrid.cells[panelIndex]??null;
        if(!bounds)continue;
        const frame=await create128RigFrame(spixels,sw,sh,sch,bounds,archetype,'expression');
        if(!frame||!hasOpaquePixels(frame,140))continue;
        const slot=emotions.findIndex((existing)=>!existing);
        if(slot<0)break;
        emotions[slot]=frame;
        supplementalEmotionSlotsUsed.push(slot);
        supplementalPanelClassifications.push({kind:'expression',sourceFile:supplementalFrameConfig.file,panelIndex,frameIndex:slot,sourceBounds:bounds});
      }
      for(const panelIndex of supplementalFrameConfig.actionPanels){
        const bounds=actionGrid.cells[panelIndex]??null;
        if(!bounds)continue;
        const frame=await create128RigFrame(spixels,sw,sh,sch,bounds,archetype,'action');
        if(!frame||!hasOpaquePixels(frame,280))continue;
        const slot=actions.findIndex((existing)=>!existing);
        if(slot<0)break;
        actions[slot]=frame;
        supplementalActionSlotsUsed.push(slot);
        supplementalPanelClassifications.push({kind:'action',sourceFile:supplementalFrameConfig.file,panelIndex,frameIndex:slot,sourceBounds:bounds});
      }
    }
    if(supplementalEmotionSlotsUsed.length||supplementalActionSlotsUsed.length){
      sourceLayout=sourceLayout+'+supplemental-expression-action-board';
    }
  }

  // Preserve explicit native detail quadrants first. Magnific sheets have no
  // fixed detail strip, so discover only detached items outside character crops.
  const details=[];
  const detailCalloutSources=[];
  // Explicit detached art cells from the reviewed lower-row layouts take
  // priority over heuristic negative-space extraction.
  for(const [index,bounds] of lowerPanelDetailBounds.slice(0,4).entries()){
    const frame=await create128RigFrame(pixels,width,height,channels,bounds,archetype,'detail');
    if(!frame||!hasOpaquePixels(frame,90))continue;
    details[index]=frame;
    detailCalloutSources.push({
      frameIndex:index,method:'authored-lower-panel-detail',left:bounds.left,top:bounds.top,
      width:bounds.width,height:bounds.height,area:bounds.area??bounds.width*bounds.height
    });
  }
  if(!isMagnificSheet){
    const detailGrid=chooseGrid(pixels,width,height,channels,[
      {left:0.66,right:0.99,top:0.66,bottom:0.985},
      {left:0.70,right:0.99,top:0.685,bottom:0.99},
      {left:0.67,right:0.99,top:0.70,bottom:0.99}
    ],2,2,{minAreaRatio:0.000012,minWidthRatio:0.05,minHeightRatio:0.13,maxHeightRatio:0.99,padXRatio:0.06,padYRatio:0.05,insetX:0.035,insetTop:0.035,insetBottom:0.08});
    for(const bounds of detailGrid.cells){
      const index=details.length;
      const frame=await create128RigFrame(pixels,width,height,channels,bounds,archetype,'detail');
      details.push(frame);
      if(frame&&bounds)detailCalloutSources.push({
        frameIndex:index,method:'native-detail-grid',left:bounds.left,top:bounds.top,
        width:bounds.width,height:bounds.height,area:bounds.area??0
      });
    }
  }
  while(details.length<4)details.push(null);

  const detachedDetailBounds=findDetachedDetailBounds(
    pixels,width,height,channels,detailExclusionBounds,4
  );
  for(let index=0;index<4;index++){
    if(details[index])continue;
    const bounds=detachedDetailBounds.shift();
    if(!bounds)continue;
    const frame=await create128RigFrame(pixels,width,height,channels,bounds,archetype,'detail');
    if(!frame)continue;
    details[index]=frame;
    detailCalloutSources.push({
      frameIndex:index,method:'detached-accessory-component',left:bounds.left,top:bounds.top,
      width:bounds.width,height:bounds.height,area:bounds.area,colorCount:bounds.colorCount
    });
  }

  const missingEmotionFrames = emotions.map((frame,index) => frame ? -1 : index).filter((index) => index >= 0);
  const missingActionFrames = actions.map((frame,index) => frame ? -1 : index).filter((index) => index >= 0);
  const sourceTier = isMagnificSheet ? 'magnific-production-sheet' : file.startsWith('npc-character-sheets/') ? 'legacy-review' : 'production-sheet';
  const frontView = directions[0] ?? showcase;
  const headFallback = await createHeadOnlyFallbackFrame(frontView);
  const emotionFallback = emotions[0] ?? emotions.find(Boolean) ?? headFallback;
  if(!emotionFallback)throw new Error('Could not create a same-character head fallback for '+id+'.');
  const actionFallback = actions[0] ?? frontView ?? showcase;
  const fallbackEmotionFrames = [];
  const fallbackActionFrames = [];
  const runtimeEmotions = emotions.map((frame,index)=>{
    if(frame)return frame;
    fallbackEmotionFrames.push(index);
    return Buffer.from(emotionFallback);
  });
  const runtimeActions = actions.map((frame,index)=>{
    if(frame)return frame;
    fallbackActionFrames.push(index);
    return Buffer.from(actionFallback);
  });
  const runtimeEmotionFramesPopulated = runtimeEmotions.every((frame)=>hasOpaquePixels(frame,80));
  const runtimeActionFramesPopulated = runtimeActions.every((frame)=>hasOpaquePixels(frame,180));
  if(!runtimeEmotionFramesPopulated||!runtimeActionFramesPopulated){
    throw new Error('An emotion/action runtime slot remained empty for '+id+'.');
  }
  const frames = [
    showcase,
    directions[0] ?? showcase, directions[1] ?? directions[0] ?? showcase,
    directions[2] ?? directions[0] ?? showcase, directions[3] ?? directions[0] ?? showcase,
    directions[4] ?? directions[0] ?? showcase,
    ...runtimeEmotions,
    ...runtimeActions,
    ...details.map((frame, index) => frame ?? actions[index] ?? directions[index] ?? showcase)
  ];
  if (frames.length !== 26) throw new Error('Invalid frame contract for '+id+'.');
  // A subtle lower-right bevel adds 2.5D volume only to body/direction/action
  // slots. Portraits, expressions and detail callouts keep their authored pixels.
  const isoFrames=frames.map((frame,index)=>NEXUS_ISO_ACTOR_FRAME_INDICES.includes(index)
    ? Buffer.from(extrudeIsoActorFrame(frame,128,128,116))
    : frame);
  const atlas = makeNpcAtlas(isoFrames);
  await sharp(atlas.data,{raw:{width:atlas.width,height:atlas.height,channels:4}})
    .webp({lossless:true,effort:6})
    .toFile(path.join(outputDir,id+'-production.webp'));
  return {
    id,sourceFile:file,sourceTier,sourceLayout,frameCount:atlas.frameCount,
    directionsFound:selectedDirections.found,
    lowerPanelsFound,lowerPanelColumns,lowerPanelClassifications,
    expressionsFound:emotions.filter(Boolean).length,
    actionsFound:actions.filter(Boolean).length,
    authoredEmotionFrames:emotions.map((frame,index)=>frame?index:-1).filter(index=>index>=0),
    authoredActionFrames:actions.map((frame,index)=>frame?index:-1).filter(index=>index>=0),
    portraitEmotionFrames,
    portraitPanelCandidates:portraitBounds.length,
    missingEmotionFrames,
    missingActionFrames,
    fallbackEmotionFrames,
    fallbackActionFrames,
    frameSourcesComplete:missingEmotionFrames.length===0 && missingActionFrames.length===0,
    runtimeEmotionFramesPopulated,
    runtimeActionFramesPopulated,
    emotionFallbackSource:portraitEmotionFrames.length?'same-character-portrait-panel':emotions.some(Boolean)?'authored-expression':headFallback?'same-character-front-head':'none',
    actionFallbackSource:actions[0]?'authored-action':frontView?'same-character-front-view':'same-character-showcase',
    supplementalFrameSourceFiles,
    supplementalExpressionFramesUsed:supplementalEmotionSlotsUsed,
    supplementalActionFramesUsed:supplementalActionSlotsUsed,
    supplementalPanelClassifications,
    detailCalloutsFound:details.filter(Boolean).length,
    detailCalloutSources,
    fallbackDetailFrames:details.map((frame,index)=>frame?-1:index).filter(index=>index>=0),
    isoDepthExtrudedFrames:[...NEXUS_ISO_ACTOR_FRAME_INDICES]
  };
}

await mkdir(outputDir,{recursive:true});
await mkdir(legacyOutputDir,{recursive:true});
const buildFailures = [];
const buildReports = [];
for (const source of [...sources,...legacySources]) {
  try {
    buildReports.push(await buildOne(...source));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    buildFailures.push(message);
    console.error('NPC_SPRITE_BUILD_FAILURE',message);
  }
}
if (buildFailures.length) {
  throw new Error('NPC artwork build rejected '+buildFailures.length+' of '+(sources.length+legacySources.length)+' sheets after validation:\\n'+buildFailures.join('\\n'));
}
for (const file of legacySheets) await copyFile(path.join(legacySourceDir,file),path.join(legacyOutputDir,file));
await (await import('node:fs/promises')).writeFile(
  path.join(outputDir,'npc-art-build-report.json'),
  JSON.stringify({
    schemaVersion:8,rigSize:128,frameCount:26,paletteColorCount:pixelPalette.length,pixelGridSize:2,
    expressionRig:'head-only-overlay-on-independent-head-anchor',
    legacyReferenceCharacters:buildReports.filter((c)=>c.sourceTier==='legacy-review').map((c)=>c.id),
    magnificProductionCharacters:buildReports.filter((c)=>c.sourceTier==='magnific-production-sheet').map((c)=>c.id),
    frames:['showcase','front','quarter','left','right','back','neutral','happy','excited','sad','surprised','angry','curious','sleepy','idle','walking','running','waving','sitting','working','interacting','unique','detail-1','detail-2','detail-3','detail-4'],
    incompleteCharacters:buildReports.filter((c)=>!c.frameSourcesComplete).map((c)=>({
      id:c.id,sourceTier:c.sourceTier,missingEmotionFrames:c.missingEmotionFrames,
      missingActionFrames:c.missingActionFrames,fallbackEmotionFrames:c.fallbackEmotionFrames,
      fallbackActionFrames:c.fallbackActionFrames
    })),
    characters:buildReports
  },null,2)
);
console.log('Built '+buildReports.length+' palette-locked 128×128 NPC atlases. Extracted '+buildReports.reduce((n,x)=>n+x.expressionsFound,0)+' authored expressions and '+buildReports.reduce((n,x)=>n+x.actionsFound,0)+' authored actions; fallback slots remain explicitly reported.');