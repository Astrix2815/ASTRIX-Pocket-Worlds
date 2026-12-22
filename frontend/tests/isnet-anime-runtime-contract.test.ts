import { describe, expect, it } from 'vitest';
import { validateIsNetAnimeSessionMetadata, type IsNetAnimeSessionMetadata } from '../src/core/isnet-anime-runtime-contract';

function session(inputType = 'float32', outputType = 'uint8'): IsNetAnimeSessionMetadata {
  return {
    inputNames: ['img'], outputNames: ['mask'],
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
    expect(() => validateIsNetAnimeSessionMetadata({ ...session(), inputNames: ['input'] })).toThrow('contract');
    expect(() => validateIsNetAnimeSessionMetadata(session('float16'))).toThrow('contract');
    const valid = session();
    const wrongShape = { ...valid, inputMetadata: [{ ...valid.inputMetadata[0]!, dimensions: [1, 3, 512, 512] }] };
    expect(() => validateIsNetAnimeSessionMetadata(wrongShape)).toThrow('contract');
  });
  it('rejects extra inputs or outputs rather than silently choosing one', () => {
    expect(() => validateIsNetAnimeSessionMetadata({ ...session(), inputNames: ['img', 'mask'] })).toThrow('contract');
    expect(() => validateIsNetAnimeSessionMetadata({ ...session(), outputNames: ['mask', 'aux'] })).toThrow('contract');
  });
  it('rejects unsupported output dtype and wrong output shape', () => {
    expect(() => validateIsNetAnimeSessionMetadata(session('float32', 'float16'))).toThrow('contract');
    const valid = session();
    const wrongShape = { ...valid, outputMetadata: [{ ...valid.outputMetadata[0]!, dimensions: [1, 1, 1024, 1024] }] };
    expect(() => validateIsNetAnimeSessionMetadata(wrongShape)).toThrow('contract');
  });
  it('rejects missing tensor metadata', () => {
    expect(() => validateIsNetAnimeSessionMetadata({ ...session(), outputMetadata: [] })).toThrow('contract');
  });
});