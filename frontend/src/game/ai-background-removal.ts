export const ISNET_ANIME_MODEL_ID = 'BritishWerewolf/IS-Net-Anime';
export const ISNET_ANIME_MODEL_REVISION = '99b14ab0ce4311317febbfad1d2fc00da5ea6d90';
export const ISNET_ANIME_MODEL_DOWNLOAD_BYTES = 176_069_933;

export interface ModelLoadProgress {
  status?: string;
  file?: string;
  progress?: number;
  loaded?: number;
  total?: number;
}

export interface ModelSegment {
  label?: string;
  score?: number;
  mask: {
    data: Uint8Array | Uint8ClampedArray;
    width: number;
    height: number;
    channels: number;
  };
}

export type SegmentationPipeline = (
  image: Blob,
  options?: { target_sizes?: Array<[number, number]> }
) => Promise<ModelSegment[]>;

export type SegmentationProgressCallback = (progress: ModelLoadProgress) => void;

type PipelineFactory = (
  task: 'image-segmentation',
  model: string,
  options: {
    revision: string;
    dtype: 'fp32';
    device: 'webgpu' | 'wasm';
    progress_callback?: SegmentationProgressCallback;
  }
) => Promise<SegmentationPipeline>;

let pipelinePromise: Promise<SegmentationPipeline> | null = null;
let selectedDevice: 'webgpu' | 'wasm' | null = null;

/** Load the pinned anime segmentation model only after an explicit user action. */
export async function loadAnimeSegmentationModel(
  onProgress?: SegmentationProgressCallback
): Promise<SegmentationPipeline> {
  if (pipelinePromise) return pipelinePromise;
  const device: 'webgpu' | 'wasm' =
    typeof navigator !== 'undefined' && 'gpu' in navigator ? 'webgpu' : 'wasm';
  selectedDevice = device;
  pipelinePromise = (async () => {
    const transformers = await import('@huggingface/transformers');
    const createPipeline = transformers.pipeline as unknown as PipelineFactory;
    return createPipeline('image-segmentation', ISNET_ANIME_MODEL_ID, {
      revision: ISNET_ANIME_MODEL_REVISION,
      dtype: 'fp32',
      device,
      progress_callback: onProgress
    });
  })().catch((error: unknown) => {
    pipelinePromise = null;
    selectedDevice = null;
    throw error;
  });
  return pipelinePromise;
}

export function isAnimeSegmentationModelLoaded(): boolean {
  return pipelinePromise !== null;
}

export function getAnimeSegmentationDevice(): 'webgpu' | 'wasm' | null {
  return selectedDevice;
}

/** Test-only reset; production UI does not unload the cached model. */
export function resetAnimeSegmentationModelForTests(): void {
  pipelinePromise = null;
  selectedDevice = null;
}
