import { describe, expect, it } from 'vitest';
import { validateIsNetAnimeSessionMetadata, type IsNetAnimeSessionMetadata } from '../src/core/isnet-anime-runtime-contract';

function session(inputType = 'float32', outputType = 'uint8'): IsNetAnimeSessionMetadata {
  return {
    inputNames: ['img'],
    outputNames: ['mask'],
    inputMetadata: [{ name: 'img', type: inputType, dimensions: [1, 3, 1024, 1024] }],
    outputMetadata: [{ name: 'mask', type: outputType, dimensions: [1, 1024, 1024] }]
  };
}

describe('IS-Net-Anime ONNX session contract', () => {
  it('accepts the pinned input and uint8 output contract', () => {
    expect(validateIsNetAnimeSessionMetadata(session())).toEqual({
      inputName: 'img', inputShape: [1, 3, 1024, 1024], inputType: 'float32',
      outputName: 'mask', outputShape: [1, 1024, 1024], outputType: 'uint8'
    });
  });

  it('accepts float32 output while reporting its actual runtime dtype', () => {
    expect(validateIsNetAnimeSessionMetadata(session('float32', 'float32')).outputType).toBe('float32');
  });

  it('rejects a wrong input name, dtype or shape', () => {
    const wrongName = session();
    wrongName.inputNames = ['input'];
    expect(() => validateIsNetAnimeSessionMetadata(wrongName)).toThrow('contract');
    expect(() => validateIsNetAnimeSessionMetadata(session('float16'))).toThrow('contract');
    const wrongShape = session();
    wrongShape.inputMetadata[0] = { ...wrongShape.inputMetadata[0]!, dimensions: [1, 3, 512, 512] };
    expect(() => validateIsNetAnimeSessionMetadata(wrongShape)).toThrow('contract');
  });

  it('rejects extra inputs or outputs rather than silently choosing one', () => {
    const extraInput = session();
    extraInput.inputNames = ['img', 'mask'];
    expect(() => validateIsNetAnimeSessionMetadata(extraInput)).toThrow('contract');
    const extraOutput = session();
    extraOutput.outputNames = ['mask', 'aux'];
    expect(() => validateIsNetAnimeSessionMetadata(extraOutput)).toThrow('contract');
  });

  it('rejects unsupported output dtype and wrong output shape', () => {
    expect(() => validateIsNetAnimeSessionMetadata(session('float32', 'float16'))).toThrow('contract');
    const wrongShape = session();
    wrongShape.outputMetadata[0] = { ...wrongShape.outputMetadata[0]!, dimensions: [1, 1, 1024, 1024] };
    expect(() => validateIsNetAnimeSessionMetadata(wrongShape)).toThrow('contract');
  });

  it('rejects missing tensor metadata', () => {
    const missing = session();
    missing.outputMetadata = [];
    expect(() => validateIsNetAnimeSessionMetadata(missing)).toThrow('contract');
  });
});