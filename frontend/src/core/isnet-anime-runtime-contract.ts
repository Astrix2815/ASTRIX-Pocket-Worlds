export const ISNET_ANIME_OUTPUT_NAME = 'mask';
export const ISNET_ANIME_OUTPUT_SHAPE = [1, 1024, 1024] as const;
export const ISNET_ANIME_OUTPUT_TYPES = ['uint8', 'float32'] as const;

export interface OnnxTensorMetadata {
  name: string;
  type: string;
  dimensions: readonly number[];
}

export interface IsNetAnimeSessionMetadata {
  inputNames: readonly string[];
  outputNames: readonly string[];
  inputMetadata: readonly OnnxTensorMetadata[];
  outputMetadata: readonly OnnxTensorMetadata[];
}

export interface IsNetAnimeRuntimeContract {
  inputName: 'img';
  inputShape: readonly [1, 3, 1024, 1024];
  inputType: 'float32';
  outputName: 'mask';
  outputShape: readonly [1, 1024, 1024];
  outputType: 'uint8' | 'float32';
}

/**
 * Rejects an ONNX session unless its public tensor metadata matches the pinned
 * IS-Net-Anime config. Output dtype is read from the session because the model
 * config documents the output name and shape, not its ONNX element type.
 */
export function validateIsNetAnimeSessionMetadata(
  metadata: IsNetAnimeSessionMetadata
): IsNetAnimeRuntimeContract {
  const input = metadata.inputMetadata.find((item) => item.name === 'img');
  const output = metadata.outputMetadata.find((item) => item.name === ISNET_ANIME_OUTPUT_NAME);

  const validInput =
    metadata.inputNames.length === 1 &&
    metadata.inputNames[0] === 'img' &&
    metadata.inputMetadata.length === 1 &&
    input?.type === 'float32' &&
    sameShape(input.dimensions, [1, 3, 1024, 1024]);

  const validOutput =
    metadata.outputNames.length === 1 &&
    metadata.outputNames[0] === ISNET_ANIME_OUTPUT_NAME &&
    metadata.outputMetadata.length === 1 &&
    output !== undefined &&
    (ISNET_ANIME_OUTPUT_TYPES as readonly string[]).includes(output.type) &&
    sameShape(output.dimensions, ISNET_ANIME_OUTPUT_SHAPE);

  if (!validInput || !validOutput) {
    throw new Error('IS-Net-Anime ONNX session metadata does not match the pinned model contract.');
  }

  return {
    inputName: 'img',
    inputShape: [1, 3, 1024, 1024],
    inputType: 'float32',
    outputName: 'mask',
    outputShape: [1, 1024, 1024],
    outputType: output.type as IsNetAnimeRuntimeContract['outputType']
  };
}

function sameShape(actual: readonly number[], expected: readonly number[]): boolean {
  return actual.length === expected.length &&
    expected.every((dimension, index) => actual[index] === dimension);
}