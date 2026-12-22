import { MAX_SEGMENTATION_MASK_PIXELS } from './segmentation-mask';
import type { SegmentationMaskContentRect } from './segmentation-mask-mapping';

export const ISNET_ANIME_MODEL_WIDTH = 1024;
export const ISNET_ANIME_MODEL_HEIGHT = 1024;
export const ISNET_ANIME_INPUT_NAME = 'img';

/** RGB channel statistics from the pinned model's preprocessor_config.json. */
export const ISNET_ANIME_IMAGE_MEAN = [0.485, 0.456, 0.406] as const;
export const ISNET_ANIME_IMAGE_STD = [1, 1, 1] as const;

export interface IsNetAnimePreprocessingInput {
  /** RGB bytes after a caller-selected resize; row-major, interleaved RGB. This helper does not verify the resize recipe. */
  resizedRgb: Uint8Array | Uint8ClampedArray;
  resizedWidth: number;
  resizedHeight: number;
  /** Exact location of resizedRgb inside the model canvas. Never inferred. */
  paddingOffset: { x: number; y: number };
  /** RGB fill applied before rescaling/normalization; caller must choose explicitly. */
  paddingRgb: readonly [number, number, number];
}

export interface IsNetAnimePreprocessingResult {
  /** Float32 NCHW tensor data for input name "img", shape [1, 3, 1024, 1024]. */
  pixelValues: Float32Array;
  contentRect: SegmentationMaskContentRect;
  width: 1024;
  height: 1024;
}

/**
 * Packs already-resized RGB bytes using the Hugging Face config's byte-rescale
 * and channel mean/std normalization into the pinned IS-Net-Anime NCHW shape.
 * This does not establish that the Hugging Face preprocessing recipe matches
 * the exact ONNX artifact or the rembg reference implementation.
 *
 * This deliberately does not resize pixels or choose padding placement/fill:
 * those are processor-adapter responsibilities and must be verified against
 * the pinned processor implementation. The caller supplies the actual resized
 * pixels, their exact dimensions, padding offsets and RGB padding color.
 *
 * Padding is applied in RGB byte space, then the whole tensor is rescaled by
 * 1/255 and normalized using mean [0.485, 0.456, 0.406], std [1, 1, 1].
 */
export function prepareIsNetAnimeInput(
  input: IsNetAnimePreprocessingInput
): IsNetAnimePreprocessingResult {
  const {
    resizedRgb, resizedWidth, resizedHeight, paddingOffset, paddingRgb
  } = input;
  const resizedPixels = resizedWidth * resizedHeight;
  const { x, y } = paddingOffset;

  if (
    !Number.isSafeInteger(resizedWidth) || !Number.isSafeInteger(resizedHeight) ||
    resizedWidth < 1 || resizedHeight < 1 ||
    !Number.isSafeInteger(resizedPixels) ||
    resizedPixels > MAX_SEGMENTATION_MASK_PIXELS ||
    resizedRgb.length !== resizedPixels * 3 ||
    !Number.isSafeInteger(x) || !Number.isSafeInteger(y) ||
    x < 0 || y < 0 ||
    x + resizedWidth > ISNET_ANIME_MODEL_WIDTH ||
    y + resizedHeight > ISNET_ANIME_MODEL_HEIGHT ||
    paddingRgb.length !== 3 ||
    paddingRgb.some((value) => !Number.isInteger(value) || value < 0 || value > 255)
  ) {
    throw new Error('IS-Net-Anime preprocessing dimensions, pixels or padding are invalid.');
  }

  const planeSize = ISNET_ANIME_MODEL_WIDTH * ISNET_ANIME_MODEL_HEIGHT;
  const pixelValues = new Float32Array(planeSize * 3);

  for (let channel = 0; channel < 3; channel += 1) {
    const normalizedPadding =
      (paddingRgb[channel]! / 255 - ISNET_ANIME_IMAGE_MEAN[channel]!) /
      ISNET_ANIME_IMAGE_STD[channel]!;
    pixelValues.fill(normalizedPadding, channel * planeSize, (channel + 1) * planeSize);
  }

  for (let sourceY = 0; sourceY < resizedHeight; sourceY += 1) {
    const targetRow = (y + sourceY) * ISNET_ANIME_MODEL_WIDTH + x;
    const sourceRow = sourceY * resizedWidth;
    for (let sourceX = 0; sourceX < resizedWidth; sourceX += 1) {
      const sourceIndex = (sourceRow + sourceX) * 3;
      const targetIndex = targetRow + sourceX;
      for (let channel = 0; channel < 3; channel += 1) {
        pixelValues[channel * planeSize + targetIndex] =
          (resizedRgb[sourceIndex + channel]! / 255 - ISNET_ANIME_IMAGE_MEAN[channel]!) /
          ISNET_ANIME_IMAGE_STD[channel]!;
      }
    }
  }

  return {
    pixelValues,
    contentRect: {
      x, y, width: resizedWidth, height: resizedHeight
    },
    width: ISNET_ANIME_MODEL_WIDTH,
    height: ISNET_ANIME_MODEL_HEIGHT
  };
}

export interface IsNetAnimeRembgInput {
  /** RGB bytes after Pillow-compatible LANCZOS resize to exactly 1024×1024. */
  resizedRgb: Uint8Array | Uint8ClampedArray;
}

/**
 * Reproduces rembg v2.0.94 BaseSession.normalize's tensor conversion stage
 * for the byte-identical IS-Net-Anime artifact. The caller must first convert
 * to RGB and resize directly to 1024×1024 with Pillow-compatible LANCZOS.
 *
 * rembg divides every channel by the single image-wide maximum byte value
 * (guarded by 1e-6), then applies mean [0.485, 0.456, 0.406] and std [1,1,1].
 * This is deliberately separate from the Hugging Face config's 1/255 path.
 */
export function prepareIsNetAnimeRembgInput(
  input: IsNetAnimeRembgInput
): Float32Array {
  const { resizedRgb } = input;
  const expectedBytes = ISNET_ANIME_MODEL_WIDTH * ISNET_ANIME_MODEL_HEIGHT * 3;
  if (resizedRgb.length !== expectedBytes) {
    throw new Error('IS-Net-Anime rembg input must be exactly 1024×1024 RGB bytes.');
  }

  let maximum = 0;
  for (let index = 0; index < resizedRgb.length; index += 1) {
    maximum = Math.max(maximum, resizedRgb[index]!);
  }
  const denominator = Math.max(maximum, 1e-6);
  const planeSize = ISNET_ANIME_MODEL_WIDTH * ISNET_ANIME_MODEL_HEIGHT;
  const pixelValues = new Float32Array(planeSize * 3);

  for (let channel = 0; channel < 3; channel += 1) {
    const mean = ISNET_ANIME_IMAGE_MEAN[channel]!;
    const planeOffset = channel * planeSize;
    for (let pixel = 0; pixel < planeSize; pixel += 1) {
      pixelValues[planeOffset + pixel] =
        (resizedRgb[pixel * 3 + channel]! / denominator) - mean;
    }
  }

  return pixelValues;
}

