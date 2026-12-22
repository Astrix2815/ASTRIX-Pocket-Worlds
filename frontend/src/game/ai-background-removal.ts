export const AI_BACKGROUND_MODEL_ID = 'Xenova/modnet';
export const AI_BACKGROUND_MODEL_REVISION = '7aaa8a27c987ae9452a60443a7afeb6b2a52843a';
export const AI_BACKGROUND_MODEL_DOWNLOAD_BYTES = 25_888_640;

export interface ModelLoadProgress {
  status?: string;
  file?: string;
  progress?: number;
  loaded?: number;
  total?: number;
}

export interface BackgroundRemovalOutput {
  data: Uint8Array | Uint8ClampedArray;
  width: number;
  height: number;
  channels: number;
}

export type BackgroundRemovalPipeline = (
  image: Blob,
  options?: { target_sizes?: Array<[number, number]> }
) => Promise<BackgroundRemovalOutput | BackgroundRemovalOutput[]>;

export type SegmentationProgressCallback = (progress: ModelLoadProgress) => void;

type PipelineFactory = (
  task: 'background-removal',
  model: string,
  options: {
    revision: string;
    dtype: 'fp32';
    device?: 'webgpu';
    progress_callback?: SegmentationProgressCallback;
  }
) => Promise<BackgroundRemovalPipeline>;

let pipelinePromise: Promise<BackgroundRemovalPipeline> | null = null;
let selectedDevice: 'webgpu' | 'wasm' | null = null;

export function getAiBackgroundDevice(): 'webgpu' | 'wasm' | null {
  return selectedDevice;
}

/**
 * The presence of navigator.gpu is not proof that a usable GPU adapter exists.
 * Headless browsers and some devices expose the API but return null or reject
 * adapter requests. Probe first so those environments use the documented WASM
 * CPU path without initializing a broken WebGPU execution provider.
 */
export async function detectAiBackgroundDevice(
  gpu: { requestAdapter: () => Promise<unknown | null> } | undefined
): Promise<'webgpu' | 'wasm'> {
  if (!gpu || typeof gpu.requestAdapter !== 'function') return 'wasm';
  try {
    return (await gpu.requestAdapter()) ? 'webgpu' : 'wasm';
  } catch {
    return 'wasm';
  }
}

async function createBackgroundRemovalPipeline(
  device: 'webgpu' | null,
  onProgress?: SegmentationProgressCallback
): Promise<BackgroundRemovalPipeline> {
  const transformers = await import('@huggingface/transformers');
  const createPipeline = transformers.pipeline as unknown as PipelineFactory;
  return createPipeline('background-removal', AI_BACKGROUND_MODEL_ID, {
    revision: AI_BACKGROUND_MODEL_REVISION,
    dtype: 'fp32',
    ...(device === 'webgpu' ? { device } : {}),
    progress_callback: onProgress
  });
}

/**
 * Load the pinned MODNet portrait-matting model only after explicit user action.
 * Its model and ImageFeatureExtractor processor are registered by Transformers.js 3.8.1.
 */
export async function loadAiBackgroundModel(
  onProgress?: SegmentationProgressCallback
): Promise<BackgroundRemovalPipeline> {
  if (pipelinePromise) return pipelinePromise;

  const gpu = typeof navigator !== 'undefined'
    ? (navigator as Navigator & { gpu?: { requestAdapter: () => Promise<unknown | null> } }).gpu
    : undefined;
  const preferredDevice = await detectAiBackgroundDevice(gpu);
  selectedDevice = preferredDevice;

  pipelinePromise = (async () => {
    if (preferredDevice === 'webgpu') {
      try {
        return await createBackgroundRemovalPipeline('webgpu', onProgress);
      } catch {
        selectedDevice = 'wasm';
        onProgress?.({
          status: 'download',
          file: 'WebGPU could not initialize; switching to WASM CPU'
        });
      }
    }

    selectedDevice = 'wasm';
    return createBackgroundRemovalPipeline(null, onProgress);
  })().catch((error: unknown) => {
    pipelinePromise = null;
    selectedDevice = null;
    throw error;
  });

  return pipelinePromise;
}

async function runOneImage(
  pipeline: BackgroundRemovalPipeline,
  image: Blob,
  options: { target_sizes?: Array<[number, number]> }
): Promise<BackgroundRemovalOutput> {
  const output = await pipeline(image, options);
  const matte = Array.isArray(output) ? output[0] : output;
  if (!matte || !matte.data || !Number.isInteger(matte.width) ||
      !Number.isInteger(matte.height) || !Number.isInteger(matte.channels)) {
    throw new Error('The AI model returned an unsupported background-removal result.');
  }
  return matte;
}

/**
 * Run matting and retry on WASM if WebGPU initializes but fails during inference.
 * The Worker serializes calls, so replacing the cached pipeline is race-safe.
 */
export async function runAiBackgroundMatting(
  image: Blob,
  options: { target_sizes?: Array<[number, number]> },
  onProgress?: SegmentationProgressCallback
): Promise<BackgroundRemovalOutput> {
  const current = await loadAiBackgroundModel(onProgress);
  try {
    return await runOneImage(current, image, options);
  } catch (webgpuError) {
    if (selectedDevice !== 'webgpu') throw webgpuError;

    selectedDevice = 'wasm';
    onProgress?.({
      status: 'download',
      file: 'WebGPU inference failed; retrying with WASM CPU'
    });
    pipelinePromise = createBackgroundRemovalPipeline(null, onProgress).catch((error: unknown) => {
      pipelinePromise = null;
      selectedDevice = null;
      throw error;
    });

    const fallback = await pipelinePromise;
    try {
      return await runOneImage(fallback, image, options);
    } catch (wasmError) {
      pipelinePromise = null;
      selectedDevice = null;
      const reason = wasmError instanceof Error ? wasmError.message : 'Unknown WASM inference error.';
      throw new Error('AI inference failed on WebGPU and its WASM fallback: ' + reason);
    }
  }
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

/**
 * Stop an in-flight inference when the user closes or changes the image.
 * Terminating the dedicated Worker releases WebGPU/WASM memory and prevents
 * stale CPU work from delaying the next image. The browser HTTP cache keeps
 * model assets available for a later run.
 */
export function cancelAiBackgroundRemovalInWorker(): void {
  if (pending.size === 0) return;
  failAllWorkerRequests(new Error('AI background removal was cancelled.'));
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

/** Runs model inference away from the UI thread and reuses the model while the Worker remains alive. */
export function runAiBackgroundRemovalInWorker(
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
