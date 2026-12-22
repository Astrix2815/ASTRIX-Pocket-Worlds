import {
  getAiBackgroundDevice,
  runAiBackgroundMatting,
  type ModelLoadProgress
} from '../game/ai-background-removal';

interface RunRequest {
  type: 'run';
  id: number;
  blob: Blob;
  width: number;
  height: number;
}
interface ProgressMessage {
  type: 'progress';
  id: number;
  progress: ModelLoadProgress;
}
interface ResultMessage {
  type: 'result';
  id: number;
  mask: { width: number; height: number; channels: number; data: ArrayBuffer };
  device: 'webgpu' | 'wasm' | null;
}
interface ErrorMessage {
  type: 'error';
  id: number;
  message: string;
}
type WorkerMessage = ProgressMessage | ResultMessage | ErrorMessage;

interface WorkerScope {
  onmessage: ((event: MessageEvent<RunRequest>) => void) | null;
  postMessage(message: WorkerMessage, transfer?: Transferable[]): void;
}

const scope = self as unknown as WorkerScope;
let queue = Promise.resolve();

async function run(request: RunRequest): Promise<void> {
  if (!(request.blob instanceof Blob) ||
      !Number.isInteger(request.width) ||
      !Number.isInteger(request.height) ||
      request.width < 1 ||
      request.height < 1 ||
      request.width * request.height > 4_194_304) {
    throw new Error('AI background removal is limited to valid images up to 4 megapixels.');
  }

  const result = await runAiBackgroundMatting(
    request.blob,
    { target_sizes: [[request.height, request.width]] },
    (progress) => scope.postMessage({ type: 'progress', id: request.id, progress })
  );

  if (result.width < 1 || result.height < 1 || result.channels !== 4 ||
      result.data.length !== result.width * result.height * 4 ||
      result.width * result.height > 4_194_304) {
    throw new Error('The AI model returned an invalid transparency image.');
  }

  // Transformers.js background-removal returns an RGBA image; preserve only its
  // alpha channel as the soft foreground confidence mask for our compositor.
  const pixels = result.width * result.height;
  const alpha = new Uint8Array(pixels);
  for (let pixel = 0; pixel < pixels; pixel += 1) {
    alpha[pixel] = result.data[pixel * 4 + 3] ?? 0;
  }

  scope.postMessage({
    type: 'result',
    id: request.id,
    mask: {
      width: result.width,
      height: result.height,
      channels: 1,
      data: alpha.buffer
    },
    device: getAiBackgroundDevice()
  }, [alpha.buffer]);
}

scope.onmessage = (event) => {
  const request = event.data;
  if (!request || request.type !== 'run') return;
  queue = queue.then(async () => {
    try {
      await run(request);
    } catch (error) {
      scope.postMessage({
        type: 'error',
        id: request.id,
        message: error instanceof Error ? error.message : 'AI background removal failed.'
      });
    }
  });
};
