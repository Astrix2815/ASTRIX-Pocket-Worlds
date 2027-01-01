import sharp from 'sharp';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';

const frontendRoot = process.cwd();
const publicRoot = path.join(frontendRoot, 'public');
const failures = [];
const warnings = [];

function fail(message) {
  failures.push(message);
  console.error('ART_ASSET_INVALID', message);
}

function warn(message) {
  warnings.push(message);
  console.warn('ART_ASSET_REVIEW', message);
}

async function readJson(file) {
  try {
    return JSON.parse(await readFile(path.join(frontendRoot, file), 'utf8'));
  } catch (error) {
    fail(file + ': ' + (error instanceof Error ? error.message : String(error)));
    return null;
  }
}

function resolvePublicAsset(urlPath, label) {
  if (typeof urlPath !== 'string' || !urlPath.startsWith('/images/')) {
    fail(label + ': expected an absolute /images/... public path');
    return null;
  }
  const resolved = path.resolve(publicRoot, urlPath.replace(/^\/+/, ''));
  const relative = path.relative(publicRoot, resolved);
  if (relative.startsWith('..') || path.isAbsolute(relative)) {
    fail(label + ': path escapes the public asset directory');
    return null;
  }
  return resolved;
}

async function inspectImage(file, label) {
  try {
    await stat(file);
    return await sharp(file, { failOn: 'error' }).metadata();
  } catch (error) {
    fail(label + ': missing or unreadable image (' + (error instanceof Error ? error.message : String(error)) + ')');
    return null;
  }
}

function unique(values) {
  return new Set(values).size === values.length;
}

function isSafeAssetId(value) {
  return typeof value === 'string' && /^[a-z0-9]+(?:[_-][a-z0-9]+)*$/.test(value);
}

const buildingManifest = await readJson('public/images/nexus-city/buildings/manifest.json');
const sourceManifest = await readJson('public/images/nexus-city/source-atlases/source-manifest.json');
const npcReport = await readJson('public/images/npc-character-sprites/npc-art-build-report.json');
const npcSourceManifest = await readJson('../images/npc-character-sheets/production-source-manifest.json');

if (buildingManifest) {
  const assets = buildingManifest.assets;
  if (!Array.isArray(assets) || assets.length !== 20) {
    fail('Building manifest must describe exactly 20 stable building assets.');
  } else {
    if (!unique(assets.map((asset) => asset.id))) fail('Building IDs must be unique.');
    const sourceAssets=assets.filter(asset=>asset.outputKind!=='phaser-graphics-code-blueprint');
    const sourceSlots=sourceAssets.map((asset)=>{
      const source=asset.source;
      if(!source||typeof source.file!=='string')return 'invalid:'+String(asset.id);
      return source.file+'#'+(source.layout==='2x2'
        ? 'quadrant:'+source.quadrant
        : 'cell:'+source.cellIndex);
    });
    if (!unique(sourceSlots)) {
      fail('Building source atlas cells or quadrants must be unique; duplicate cells cause visually repeated buildings.');
    }
    for (const asset of assets) {
      if (!isSafeAssetId(asset.id)) fail('Building ID must be a safe lowercase slug: ' + String(asset.id));
      const isRasterTexture = asset.outputKind === 'runtime-generated-canvas-texture';
      const isCodeBlueprint = asset.outputKind === 'phaser-graphics-code-blueprint';
      const isSourceCrop = asset.outputKind === 'phaser-runtime-source-crop';
      if (!asset.id || (!isRasterTexture && !isCodeBlueprint && !isSourceCrop) || (isRasterTexture && !asset.file)) {
        fail('Building ' + (asset.id || '<unknown>') + ' must declare a supported runtime raster, source-cropped or Phaser code-blueprint output kind.');
      }
      if (isCodeBlueprint) {
        if (asset.status !== 'runtime-code-drawn' || asset.renderer !== 'drawNexusBuilding' || asset.runtimeTextureKey !== null || asset.source !== null) {
          fail('Building ' + asset.id + ' must declare its code renderer and must not claim a runtime raster texture key.');
        }
        const blueprintSource = await readFile(path.join(frontendRoot, 'src/game/nexus-building-art.ts'), 'utf8').catch(() => '');
        if (!blueprintSource || !blueprintSource.includes("id: '" + asset.id + "'")) {
          fail('Building ' + asset.id + ' has no matching hand-authored NexusBuildingBlueprint.');
        }
        continue;
      }
      if (isSourceCrop) {
        if (asset.status !== 'runtime-source-cropped' || asset.renderer !== 'registerNexusCityArtTextures' || asset.runtimeTextureKey !== 'nexus-city-building-' + asset.id) {
          fail('Building ' + asset.id + ' must declare its stable source-cropped runtime texture key and loader.');
        }
        const spriteSource = await readFile(path.join(frontendRoot, 'src/game/nexus-building-sprites.ts'), 'utf8').catch(() => '');
        if (!spriteSource || !spriteSource.includes("id: '" + asset.id + "'") || !spriteSource.includes('function makeGridCrop') || !spriteSource.includes('registerNexusCityArtTextures')) {
          fail('Building ' + asset.id + ' has no matching stable source-cell crop and runtime texture loader.');
        }
      }
      const source = asset.source;
      if (!source || !source.file || !/^\d+x\d+$/.test(source.layout || '')) {
        fail('Building ' + asset.id + ' has no valid source atlas layout.');
        continue;
      }
      const [columns, rows] = source.layout.split('x').map(Number);
      if(source.background!==undefined&&!['paper','black','charcoal','transparent','checkerboard','magenta'].includes(source.background)){
        fail('Building ' + asset.id + ' has an unsupported source background-removal mode.');
      }
      if(source.background==='magenta'&&(source.layout!=='1x1'||source.cellIndex!==0)){
        fail('Building ' + asset.id + ' must use a dedicated 1×1 source image for magenta removal.');
      }
      if(source.layout==='2x2'){
        if(!Number.isInteger(source.quadrant)||source.quadrant<0||source.quadrant>=4||
           Object.prototype.hasOwnProperty.call(source,'cellIndex')){
          fail('Building ' + asset.id + ' must reference one 2×2 source quadrant, not a grid cell.');
        }
      }else{
        if(!Number.isInteger(source.cellIndex)||source.cellIndex<0||source.cellIndex>=columns*rows||
           Object.prototype.hasOwnProperty.call(source,'quadrant')){
          fail('Building ' + asset.id + ' references an invalid source atlas cell.');
        }
      }
      const sourceFile = resolvePublicAsset(source.file, 'Building source ' + asset.id);
      if (sourceFile) {
        const metadata = await inspectImage(sourceFile, 'Building source ' + asset.id);
        if (metadata && (!metadata.width || !metadata.height || metadata.width < columns || metadata.height < rows)) {
          fail('Building source ' + asset.id + ' is smaller than its declared atlas grid.');
        }
      }
    }
  }
}

if (sourceManifest) {
  const assets = sourceManifest.assets;
  if (!Array.isArray(assets) || assets.length < 1) {
    fail('Source-atlas manifest must contain at least one asset.');
  } else {
    if (!unique(assets.map((asset) => asset.id))) fail('Source-atlas IDs must be unique.');
    const runtimePaths = new Set();
    for (const asset of assets) {
      if (!isSafeAssetId(asset.id)) fail('Source-atlas ID must be a safe lowercase slug: ' + String(asset.id));
      const file = resolvePublicAsset(asset.path, 'Source atlas ' + (asset.id || '<unknown>'));
      if (!file) continue;
      await inspectImage(file, 'Source atlas ' + asset.id);
      if (asset.runtimeLoaded === true) runtimePaths.add(asset.path);
    }

    const runtimeSource = await readFile(path.join(frontendRoot, 'src/game/nexus-building-sprites.ts'), 'utf8').catch(() => '');
    if (!runtimeSource) fail('Could not read nexus-building-sprites.ts.');
    const declaredRuntimePaths = new Set(
      [...runtimeSource.matchAll(/file:\s*'([^']+)'/g)].map((match) => match[1])
    );
    for (const file of runtimePaths) {
      if (!declaredRuntimePaths.has(file)) {
        fail('Source manifest marks ' + file + ' as runtime-loaded, but the runtime atlas registry does not declare it.');
      }
    }
    for (const file of declaredRuntimePaths) {
      if (!assets.some((asset) => asset.path === file)) {
        fail('Runtime atlas registry references an untracked source: ' + file);
      }
    }
  }
}

if (npcSourceManifest) {
  const primary=Array.isArray(npcSourceManifest.confirmedMappings)?npcSourceManifest.confirmedMappings:[];
  const supplemental=Array.isArray(npcSourceManifest.supplementalMagnificMappings)?npcSourceManifest.supplementalMagnificMappings:[];
  const residents=[...primary,...supplemental];
  if(npcSourceManifest.sourceCount!==80||residents.length!==80){
    fail('NPC source manifest must resolve exactly 80 canonical residents across primary and supplemental mappings.');
  }
  if(!unique(residents.map(item=>item.id)))fail('NPC source manifest contains duplicate canonical resident IDs.');
  if(!unique(residents.map(item=>item.name)))fail('NPC source manifest contains duplicate resident names.');
  for(const resident of residents){
    if(!/^npc_[a-z0-9_]+$/.test(resident.id||''))fail('NPC source manifest contains an invalid stable resident ID.');
    if(resident.bodyArchetype!==undefined&&!['standard','petite','tall'].includes(resident.bodyArchetype))fail('NPC '+resident.id+' has an unsupported body archetype.');
    const sourcePath=path.resolve(frontendRoot,'..','images',resident.sourceFile||'');
    try{await stat(sourcePath);}catch{fail('NPC '+resident.id+' source sheet is missing: '+String(resident.sourceFile));}
  }
  const blocked=primary.filter(item=>item.status==='provisional-runtime-blocked'||item.runtimePreviewEligible===false);
  if(blocked.length)warn(blocked.length+' NPC source mappings remain blocked from preview pending exact-head frame/identity review: '+blocked.map(item=>item.id).join(', '));
  const pendingOwner=primary.filter(item=>item.visualQa?.ownerSignOff==='pending').length;
  if(pendingOwner)warn(pendingOwner+' NPC source mappings have source-to-roster QA recorded but still await owner visual sign-off.');
}

if (npcReport) {
  const characters = npcReport.characters;
  if (npcReport.schemaVersion !== 8 || npcReport.rigSize !== 128 || npcReport.frameCount !== 26 || npcReport.paletteColorCount !== 32) {
    fail('NPC build report does not match the 128px / 26-frame / 32-colour production contract.');
  }
  if (!Array.isArray(characters) || characters.length !== 80) {
    fail('NPC build report must contain exactly 80 generated character rigs.');
  } else {
    if (!unique(characters.map((character) => character.id))) fail('NPC generated character IDs must be unique.');
    for (const character of characters) {
      if (!isSafeAssetId(character.id)) {
        fail('NPC ID must be a safe lowercase slug: ' + String(character.id));
        continue;
      }
      if (character.frameCount !== 26 || character.runtimeEmotionFramesPopulated !== true || character.runtimeActionFramesPopulated !== true) {
        fail('NPC ' + character.id + ' has an incomplete runtime frame contract.');
      }
      const output = path.join(publicRoot, 'images/npc-character-sprites', character.id + '-production.webp');
      const metadata = await inspectImage(output, 'NPC ' + character.id);
      if (metadata && (metadata.format !== 'webp' || metadata.width !== 3328 || metadata.height !== 128 || metadata.hasAlpha !== true)) {
        fail('NPC ' + character.id + ' must be a transparent 3328×128 WebP atlas (26 × 128px frames).');
      }
    }
    const incomplete = Array.isArray(npcReport.incompleteCharacters) ? npcReport.incompleteCharacters : [];
    if (incomplete.length) {
      warn(incomplete.length + '/80 NPCs contain generated fallback emotion/action frames. They are runtime-safe but are not fully authored animation sets.');
    }
    const authoredExpressions = characters.reduce((total, character) => total + (character.expressionsFound || 0), 0);
    const authoredActions = characters.reduce((total, character) => total + (character.actionsFound || 0), 0);
    console.log('NPC_ART_SUMMARY ' + JSON.stringify({
      characters: characters.length,
      authoredExpressions,
      authoredActions,
      charactersWithFallbacks: incomplete.length
    }));
  }
}

if (failures.length) {
  console.error('ART_ASSET_VALIDATION_FAILED ' + failures.length + ' error(s), ' + warnings.length + ' review warning(s).');
  process.exitCode = 1;
} else {
  console.log('ART_ASSET_VALIDATION_PASSED with ' + warnings.length + ' review warning(s).');
}
