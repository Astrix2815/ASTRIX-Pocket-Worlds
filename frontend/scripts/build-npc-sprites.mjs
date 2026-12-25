import sharp from 'sharp';
import { copyFile, mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(process.cwd(), '..');
const sourceDir = path.join(root, 'images');
const outputDir = path.join(process.cwd(), 'public', 'images', 'npc-character-sprites');
const legacySourceDir = path.join(root, 'images', 'npc-character-sheets');
const legacyOutputDir = path.join(process.cwd(), 'public', 'images', 'npc-character-sheets');
const paletteDocument = JSON.parse(await readFile(path.join(process.cwd(), 'src', 'game', 'pixel-art-palette.json'), 'utf8'));
const pixelPalette = paletteDocument.colors.map((value) => Number.parseInt(value.slice(1), 16));
function nearestPaletteColor(red, green, blue) {
  let best = pixelPalette[0] ?? 0, bestDistance = Number.POSITIVE_INFINITY;
  for (const color of pixelPalette) {
    const dr = red - ((color >>> 16) & 255), dg = green - ((color >>> 8) & 255), db = blue - (color & 255);
    const distance = dr * dr * 0.30 + dg * dg * 0.59 + db * db * 0.11;
    if (distance < bestDistance) { bestDistance = distance; best = color; }
  }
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
  ['npc_mira','npc_sheet_01_input_file_0.png','standard'],
  ['npc_pip','npc_sheet_02_input_file_1.png','standard'],
  ['npc_mochi','npc_sheet_03_input_file_2.png','petite'],
  ['npc_lumi','npc_sheet_04_input_file_3.png','standard'],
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
  ['npc_aster','npc_sheet_49_input_file_48.png','petite'],
  ['npc_velvet','npc_sheet_50_input_file_49.png','standard'],
  ['npc_saffron','npc_sheet_51_input_file_50.png','tall'],
  ['npc_quill','npc_sheet_52_input_file_51.png','standard'],
  ['npc_iris','npc_sheet_53_input_file_52.png','standard'],
  ['npc_orbit','npc_sheet_54_input_file_53.png','tall'],
  ['npc_marina','npc_sheet_55_input_file_54.png','tall'],
  ['npc_thistle','npc_sheet_56_input_file_55.png','tall'],
  ['npc_cinder','npc_sheet_57_input_file_56.png','tall'],
  ['npc_postmark','npc_sheet_58_input_file_57.png','standard'],
  ['npc_echo','npc_sheet_59_input_file_58.png','standard'],
  ['npc_fennel','npc_sheet_60_input_file_59.png','tall'],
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
    "npc-character-sheets/npc_fern-character-sheet.jpg",
    "standard"
  ],
  [
    "npc_bram",
    "npc-character-sheets/npc_bram-character-sheet.jpg",
    "tall"
  ],
  [
    "npc_nori",
    "npc-character-sheets/npc_nori-character-sheet.jpg",
    "standard"
  ],
  [
    "npc_tofu",
    "npc-character-sheets/npc_tofu-character-sheet.jpg",
    "petite"
  ],
  [
    "npc_kiko",
    "npc-character-sheets/npc_kiko-character-sheet.jpg",
    "standard"
  ],
  [
    "npc_puddle",
    "npc-character-sheets/npc_puddle-character-sheet.jpg",
    "petite"
  ],
  [
    "npc_wisp",
    "npc-character-sheets/npc_wisp-character-sheet.jpg",
    "petite"
  ],
  [
    "npc_sunny",
    "npc-character-sheets/npc_sunny-character-sheet.jpg",
    "standard"
  ],
  [
    "npc_biscuit",
    "npc-character-sheets/npc_biscuit-character-sheet.jpg",
    "tall"
  ],
  [
    "npc_pebble",
    "npc-character-sheets/npc_pebble-character-sheet.jpg",
    "petite"
  ],
  [
    "npc_berry",
    "npc-character-sheets/npc_berry-character-sheet.jpg",
    "standard"
  ],
  [
    "npc_clover",
    "npc-character-sheets/npc_clover-character-sheet.jpg",
    "standard"
  ],
  [
    "npc_miso",
    "npc-character-sheets/npc_miso-character-sheet.jpg",
    "standard"
  ],
  [
    "npc_button",
    "npc-character-sheets/npc_button-character-sheet.jpg",
    "standard"
  ],
  [
    "npc_sprout",
    "npc-character-sheets/npc_sprout-character-sheet.jpg",
    "standard"
  ],
  [
    "npc_bubbles",
    "npc-character-sheets/npc_bubbles-character-sheet.jpg",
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
  // Cream stock and its faint printed grid are darker and warmer than pure
  // white. Keep the mask broad enough for paper, but reject saturated skin,
  // hair and clothing. Flood fill only removes pixels connected to the sheet edge.
  if (brightness < 188 || chroma > 92) return false;
  const dr=red-bg[0], dg=green-bg[1], db=blue-bg[2];
  return dr*dr+dg*dg+db*db <= 112*112;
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

function findHeroBoundsInRegion(data, width, height, channels, region) {
  const left = Math.max(0, Math.floor(width * region.left)), right = Math.min(width, Math.ceil(width * region.right));
  const top = Math.max(0, Math.floor(height * region.top)), bottom = Math.min(height, Math.ceil(height * region.bottom));
  const regionWidth = right - left, regionHeight = bottom - top;
  if (regionWidth < 8 || regionHeight < 8) return null;
  const visited = new Uint8Array(width * height), stack = new Int32Array(regionWidth * regionHeight);
  let best = null;
  for (let y = top; y < bottom; y += 1) for (let x = left; x < right; x += 1) {
    const start = y * width + x;
    if (visited[start]) continue;
    if ((data[start * channels + 3] ?? 0) <= 12) { visited[start] = 1; continue; }
    let stackSize = 0, area = 0, minX = x, maxX = x, minY = y, maxY = y;
    stack[stackSize++] = start; visited[start] = 1;
    while (stackSize > 0) {
      const index = stack[--stackSize]!, px = index % width, py = Math.floor(index / width);
      area += 1; minX = Math.min(minX, px); maxX = Math.max(maxX, px); minY = Math.min(minY, py); maxY = Math.max(maxY, py);
      const neighbours = [px > left ? index - 1 : -1, px + 1 < right ? index + 1 : -1, py > top ? index - width : -1, py + 1 < bottom ? index + width : -1];
      for (const next of neighbours) {
        if (next < 0 || visited[next]) continue;
        visited[next] = 1;
        if ((data[next * channels + 3] ?? 0) > 12 && stackSize < stack.length) stack[stackSize++] = next;
      }
    }
    const boxWidth = maxX - minX + 1, boxHeight = maxY - minY + 1;
    if (area < Math.max(160, Math.round(width * height * 0.00016)) ||
        boxWidth < regionWidth * 0.10 || boxWidth > regionWidth * 0.98 ||
        boxHeight < regionHeight * 0.42 || boxHeight > regionHeight * 0.99) continue;
    const score = area * Math.pow(boxHeight / Math.max(1, boxWidth), 0.35);
    if (!best || score > best.score) best = { minX, maxX, minY, maxY, score };
  }
  if (!best) return null;
  const boxWidth = best.maxX - best.minX + 1, boxHeight = best.maxY - best.minY + 1;
  const padX = Math.max(4, Math.round(boxWidth * 0.05)), padY = Math.max(6, Math.round(boxHeight * 0.025));
  const cropLeft = Math.max(left, best.minX - padX), cropTop = Math.max(top, best.minY - padY);
  const cropRight = Math.min(right - 1, best.maxX + padX), cropBottom = Math.min(bottom - 1, best.maxY + padY);
  return { left: cropLeft, top: cropTop, width: cropRight - cropLeft + 1, height: cropBottom - cropTop + 1 };
}

async function buildPixelRigFromBounds(pixels, width, height, channels, bounds, archetype, maxWidthRatio = 0.34, minHeightRatio = 0.16) {
  if (!bounds) return null;
  const trimmed = await sharp(pixels, { raw: { width, height, channels } }).extract(bounds).raw().toBuffer({ resolveWithObject: true });
  const tightBounds = alphaBounds(trimmed.data, trimmed.info.width, trimmed.info.height, trimmed.info.channels);
  if (!tightBounds || tightBounds.width > width * maxWidthRatio || tightBounds.height < height * minHeightRatio) return null;
  const isolated = await sharp(trimmed.data, { raw: { width: trimmed.info.width, height: trimmed.info.height, channels: 4 } }).extract(tightBounds).raw().toBuffer({ resolveWithObject: true });
  if (isolated.info.height < Math.round(height * minHeightRatio) || isolated.info.width > Math.round(width * maxWidthRatio)) return null;
  const targetHeight = archetype === 'petite' ? 26 : archetype === 'tall' ? 30 : 28;
  const scale = Math.min(targetHeight / isolated.info.height, 16 / isolated.info.width);
  const drawWidth = Math.max(1, Math.round(isolated.info.width * scale)), drawHeight = Math.max(1, Math.round(isolated.info.height * scale));
  const reduced = await sharp(isolated.data, { raw: { width: isolated.info.width, height: isolated.info.height, channels: 4 } })
    .resize(drawWidth, drawHeight, { fit: 'fill', kernel: 'lanczos3' }).ensureAlpha().raw().toBuffer();
  const rig = Buffer.alloc(16 * 32 * 4), left = Math.floor((16 - drawWidth) / 2), rigTop = 32 - drawHeight;
  for (let y = 0; y < drawHeight; y += 1) for (let x = 0; x < drawWidth; x += 1) {
    const sourceOffset = (y * drawWidth + x) * 4, alpha = reduced[sourceOffset + 3] ?? 0;
    if (alpha < 96) continue;
    const color = nearestPaletteColor(reduced[sourceOffset] ?? 0, reduced[sourceOffset + 1] ?? 0, reduced[sourceOffset + 2] ?? 0);
    const targetOffset = ((rigTop + y) * 16 + left + x) * 4;
    rig[targetOffset] = color >>> 16; rig[targetOffset + 1] = (color >>> 8) & 255; rig[targetOffset + 2] = color & 255; rig[targetOffset + 3] = 255;
  }
  return rig;
}

function makeWalkFrame(rig, phase) {
  const output = Buffer.from(rig), startY = 25;
  for (let y = startY; y < 32; y += 1) for (let x = 0; x < 16; x += 1) {
    const offset = (y * 16 + x) * 4;
    output[offset] = 0; output[offset + 1] = 0; output[offset + 2] = 0; output[offset + 3] = 0;
  }
  for (let y = startY; y < 32; y += 1) for (let x = 0; x < 16; x += 1) {
    const sourceOffset = (y * 16 + x) * 4;
    if ((rig[sourceOffset + 3] ?? 0) === 0) continue;
    const side = x < 8 ? -1 : 1, shift = phase === 0 ? side : phase === 2 ? -side : 0;
    const stepY = phase === 1 ? (x < 8 ? 1 : 0) : phase === 3 ? (x >= 8 ? 1 : 0) : 0;
    const targetX = Math.max(0, Math.min(15, x + shift)), targetY = Math.max(startY, Math.min(31, y + stepY));
    const targetOffset = (targetY * 16 + targetX) * 4;
    output[targetOffset] = rig[sourceOffset] ?? 0; output[targetOffset + 1] = rig[sourceOffset + 1] ?? 0;
    output[targetOffset + 2] = rig[sourceOffset + 2] ?? 0; output[targetOffset + 3] = rig[sourceOffset + 3] ?? 0;
  }
  return output;
}

function makeCharacterSpriteSheet(directionRigs) {
  const frameCount = 20, atlas = Buffer.alloc(16 * frameCount * 32 * 4);
  let frameIndex = 0;
  const append = (frame) => { frame.copy(atlas, frameIndex * 16 * 32 * 4, 0, 16 * 32 * 4); frameIndex += 1; };
  for (const rig of directionRigs) append(rig);
  for (const rig of directionRigs) for (let phase = 0; phase < 4; phase += 1) append(makeWalkFrame(rig, phase));
  return { data: atlas, width: 16 * frameCount, height: 32 };
}

async function buildOne(id,file,archetype){
  const input=path.join(sourceDir,file);
  const meta=await sharp(input).metadata();
  if(!meta.width||!meta.height)throw new Error('Invalid NPC sheet: '+file);
  const extracted=await sharp(input).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const width=extracted.info.width, height=extracted.info.height, channels=extracted.info.channels;
  const pixels=extracted.data;
  const removedPaperPixels=removeBorderPaper(pixels,width,height,channels);
  const transparentRatio=removedPaperPixels/(width*height);
  if(transparentRatio<0.12){
    throw new Error('Could not isolate paper background for '+id+' ('+file+'): only '+(transparentRatio*100).toFixed(1)+'% of the sheet was removed.');
  }

  // Never fall back to a rectangular piece of the contact sheet. If the
  // full-body hero cannot be isolated, fail the build instead of shipping
  // a strip of tiny turnarounds/expressions as a character.
  const bounds=findHeroBounds(pixels,width,height,channels);
  if(!bounds){
    throw new Error('Could not isolate one full-body hero in the left sheet panel for '+id+' ('+file+').');
  }
  const frontRig = await buildPixelRigFromBounds(pixels,width,height,channels,bounds,archetype);
  if(!frontRig) throw new Error('Hero crop failed pixel-rig validation for '+id+' ('+file+').');
  // Supplied character sheets contain back/left/right turnaround views in the
  // upper-right. Older refs use the verified front pose as a safe directional fallback.
  const regions = [
    { left: 0.49, right: 0.65, top: 0.15, bottom: 0.47 },
    { left: 0.65, right: 0.81, top: 0.15, bottom: 0.47 },
    { left: 0.81, right: 0.97, top: 0.15, bottom: 0.47 }
  ];
  const directions = [frontRig];
  for (const region of regions) {
    const regionBounds = findHeroBoundsInRegion(pixels,width,height,channels,region);
    const directionRig = regionBounds ? await buildPixelRigFromBounds(pixels,width,height,channels,regionBounds,archetype,0.22,0.12) : null;
    directions.push(directionRig ?? Buffer.from(frontRig));
  }
  const spriteSheet = makeCharacterSpriteSheet(directions);
  await sharp(spriteSheet.data,{raw:{width:spriteSheet.width,height:spriteSheet.height,channels:4}})
    .webp({lossless:true,effort:6})
    .toFile(path.join(outputDir,id+'-production.webp'));
}

await mkdir(outputDir,{recursive:true});
await mkdir(legacyOutputDir,{recursive:true});
const buildFailures = [];
let builtCount = 0;
for(const source of [...sources,...legacySources]) {
  try {
    await buildOne(...source);
    builtCount += 1;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    buildFailures.push(message);
    console.error('NPC_SPRITE_BUILD_FAILURE', message);
  }
}
if(buildFailures.length) {
  throw new Error('NPC sprite build rejected '+buildFailures.length+' of '+(sources.length+legacySources.length)+' sheets after validating the full roster:\\n'+buildFailures.join('\\n'));
}
for(const file of legacySheets)await copyFile(path.join(legacySourceDir,file),path.join(legacyOutputDir,file));
console.log('Built '+builtCount+' transparent 16×32 indexed-palette NPC pixel sprites and copied '+legacySheets.length+' named JPEG references.');
