import {
  loadAnimeSegmentationModel,
  type ModelLoadProgress,
  type ModelSegment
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

function chooseBestMask(segments: ModelSegment[]): ModelSegment['mask'] {
  const candidates = segments.filter((segment) =>
    segment.mask &&
    Number.isInteger(segment.mask.width) &&
    Number.isInteger(segment.mask.height) &&
    (segment.mask.channels === 1 || segment.mask.channels === 4) &&
    segment.mask.width > 0 &&
    segment.mask.height > 0 &&
    segment.mask.data.length === segment.mask.width * segment.mask.height * segment.mask.channels
  );
  if (!candidates.length) throw new Error('The AI model did not return a usable foreground mask.');
  return candidates.reduce((best, next) =>
    (next.score ?? 0) > (best.score ?? 0) ? next : best
  ).mask;
}

async function run(request: RunRequest): Promise<void> {
  if (!(request.blob instanceof Blob) ||
      !Number.isInteger(request.width) ||
      !Number.isInteger(request.height) ||
      request.width < 1 ||
      request.height < 1 ||
      request.width * request.height > 4_194_304) {
    throw new Error('AI background removal is limited to valid images up to 4 megapixels.');
  }

  const segmenter = await loadAnimeSegmentationModel((progress) => {
    scope.postMessage({ type: 'progress', id: request.id, progress });
  });
  const results = await segmenter(request.blob, {
    target_sizes: [[request.height, request.width]]
  });
  const mask = chooseBestMask(results);
  const data = new Uint8Array(mask.data);
  scope.postMessage({
    type: 'result',
    id: request.id,
    mask: {
      width: mask.width,
      height: mask.height,
      channels: mask.channels,
      data: data.buffer
    },
    device: typeof navigator !== 'undefined' && 'gpu' in navigator ? 'webgpu' : 'wasm'
  }, [data.buffer]);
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
