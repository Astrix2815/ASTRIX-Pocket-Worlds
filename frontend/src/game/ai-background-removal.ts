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

export function getAnimeSegmentationDevice(): 'webgpu' | 'wasm' | null {
  return selectedDevice;
}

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
    const options = {
      revision: ISNET_ANIME_MODEL_REVISION,
      dtype: 'fp32' as const,
      progress_callback: onProgress
    };
    if (device === 'webgpu') {
      try {
        return await createPipeline('image-segmentation', ISNET_ANIME_MODEL_ID, {
          ...options,
          device: 'webgpu'
        });
      } catch {
        // Some browsers expose WebGPU but cannot initialize this model's kernels.
        // Retry using the portable WASM backend without changing the source image.
        selectedDevice = 'wasm';
        onProgress?.({ status: 'download', file: 'WebGPU unavailable; switching to WASM CPU' });
      }
    }
    selectedDevice = 'wasm';
    return createPipeline('image-segmentation', ISNET_ANIME_MODEL_ID, {
      ...options,
      device: 'wasm'
    });
  })().catch((error: unknown) => {
    pipelinePromise = null;
    selectedDevice = null;
    throw error;
  });
  return pipelinePromise;
}

export interface AiSegmentationResult {
  mask: {
    width: number;
    height: number;
    channels: number;
    data: Uint8Array;
  };
  device: 'webgpu' | 'wasm' | null;
}

interface WorkerProgressMessage {
  type: 'progress';
  id: number;
  progress: ModelLoadProgress;
}
interface WorkerResultMessage {
  type: 'result';
  id: number;
  mask: { width: number; height: number; channels: number; data: ArrayBuffer };
  device: 'webgpu' | 'wasm' | null;
}
interface WorkerErrorMessage {
  type: 'error';
  id: number;
  message: string;
}
type WorkerResponse = WorkerProgressMessage | WorkerResultMessage | WorkerErrorMessage;

interface PendingRequest {
  resolve(result: AiSegmentationResult): void;
  reject(error: Error): void;
  onProgress?: SegmentationProgressCallback;
}

let worker: Worker | null = null;
let nextRequestId = 1;
const pending = new Map<number, PendingRequest>();

function failAllWorkerRequests(error: Error): void {
  for (const request of pending.values()) request.reject(error);
  pending.clear();
  worker?.terminate();
  worker = null;
}

function getWorker(): Worker {
  if (worker) return worker;
  const next = new Worker(new URL('../workers/ai-background-removal.worker.ts', import.meta.url), {
    type: 'module',
    name: 'astrix-character-segmentation'
  });
  next.onmessage = (event: MessageEvent<WorkerResponse>) => {
    const message = event.data;
    const request = pending.get(message.id);
    if (!request) return;
    if (message.type === 'progress') {
      request.onProgress?.(message.progress);
      return;
    }
    pending.delete(message.id);
    if (message.type === 'error') {
      request.reject(new Error(message.message));
      return;
    }
    request.resolve({
      mask: {
        width: message.mask.width,
        height: message.mask.height,
        channels: message.mask.channels,
        data: new Uint8Array(message.mask.data)
      },
      device: message.device
    });
  };
  next.onerror = (event) => {
    event.preventDefault();
    failAllWorkerRequests(new Error('The AI worker stopped unexpectedly. Close and reopen the image editor, then try again.'));
  };
  next.onmessageerror = () => {
    failAllWorkerRequests(new Error('The AI worker returned data the browser could not read.'));
  };
  worker = next;
  return next;
}

/** Runs inference away from the UI thread and keeps the loaded model worker alive for reuse. */
export function runAnimeSegmentationInWorker(
  blob: Blob,
  width: number,
  height: number,
  onProgress?: SegmentationProgressCallback
): Promise<AiSegmentationResult> {
  if (!(blob instanceof Blob) ||
      !Number.isInteger(width) ||
      !Number.isInteger(height) ||
      width < 1 ||
      height < 1 ||
      width * height > 4_194_304) {
    return Promise.reject(new Error('AI background removal is limited to valid images up to 4 megapixels.'));
  }
  const id = nextRequestId++;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject, onProgress });
    try {
      getWorker().postMessage({ type: 'run', id, blob, width, height });
    } catch (error) {
      pending.delete(id);
      reject(error instanceof Error ? error : new Error('Could not start the AI worker.'));
    }
  });
}
