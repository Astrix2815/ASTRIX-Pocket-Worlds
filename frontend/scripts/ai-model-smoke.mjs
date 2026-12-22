import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { env, pipeline, RawImage } from '@huggingface/transformers';

const MODEL_ID = 'Xenova/modnet';
const REVISION = '7aaa8a27c987ae9452a60443a7afeb6b2a52843a';
const WIDTH = 128;
const HEIGHT = 128;

// Keep the downloaded, immutable model in a cacheable CI directory.
env.cacheDir = resolve(process.cwd(), '.cache/huggingface');
env.useFSCache = true;
env.useBrowserCache = false;

function createPortraitFixture() {
  const data = new Uint8Array(WIDTH * HEIGHT * 3);
  const cx = WIDTH / 2;
  const headCy = 42;
  for (let y = 0; y < HEIGHT; y += 1) {
    for (let x = 0; x < WIDTH; x += 1) {
      const index = (y * WIDTH + x) * 3;
      const wave = Math.round(4 * Math.sin(x * 0.13) + 3 * Math.cos(y * 0.17));
      data[index] = 116 + wave;
      data[index + 1] = 158 + wave;
      data[index + 2] = 184 + wave;

      const head = ((x - cx) / 23) ** 2 + ((y - headCy) / 29) ** 2 <= 1;
      const shoulders = ((x - cx) / 46) ** 2 + ((y - 111) / 34) ** 2 <= 1 && y >= 82;
      if (head || shoulders) {
        const texture = ((x * 17 + y * 29) % 7) - 3;
        data[index] = head ? 205 + texture : 52 + texture;
        data[index + 1] = head ? 151 + texture : 94 + texture;
        data[index + 2] = head ? 120 + texture : 132 + texture;
      }
    }
  }
  return new RawImage(data, WIDTH, HEIGHT, 3);
}

console.log('Loading pinned MODNet with Transformers.js 3.8.1 Node CPU backend...');
const removeBackground = await pipeline('background-removal', MODEL_ID, {
  revision: REVISION,
  dtype: 'fp32',
  device: 'cpu'
});
const rawOutput = await removeBackground(createPortraitFixture());
const output = Array.isArray(rawOutput) ? rawOutput[0] : rawOutput;
assert.ok(output, 'background-removal pipeline must return one matte image');
assert.equal(output.width, WIDTH, 'matting output width must match the source image');
assert.equal(output.height, HEIGHT, 'matting output height must match the source image');
assert.equal(output.channels, 4, 'background-removal pipeline must return RGBA');
assert.equal(output.data.length, WIDTH * HEIGHT * 4, 'RGBA output buffer must have the expected size');

const alphaValues = new Set();
let opaquePixels = 0;
let transparentPixels = 0;
for (let pixel = 0; pixel < WIDTH * HEIGHT; pixel += 1) {
  const alpha = output.data[pixel * 4 + 3];
  alphaValues.add(alpha);
  if (alpha >= 220) opaquePixels += 1;
  if (alpha <= 24) transparentPixels += 1;
}
assert.ok(alphaValues.size > 1, 'model output must contain a non-uniform alpha matte');
assert.ok(opaquePixels > 0, 'matte must retain at least some foreground pixels');
assert.ok(transparentPixels > 0, 'matte must remove at least some background pixels');

console.log(JSON.stringify({
  model: MODEL_ID,
  revision: REVISION,
  runtime: 'Transformers.js 3.8.1',
  device: 'cpu',
  width: output.width,
  height: output.height,
  channels: output.channels,
  alphaLevels: alphaValues.size,
  opaquePixels,
  transparentPixels
}, null, 2));
