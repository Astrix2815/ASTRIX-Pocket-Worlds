# Character Studio — on-device segmentation preparation

## Why this slice exists

Character Studio now has source-image inspection, manual erase/restore, connected-color Magic erase and conservative perimeter-color cleanup. Those tools are useful for flat backgrounds, but they cannot identify a character in a detailed illustration.

This change adds a model-agnostic mask refinement core. It is deliberately separate from inference: no model weights, network requests, CDN imports, API keys or new runtime dependencies are introduced.

## Mask contract

A future segmentation adapter must return a grayscale foreground mask with the same aspect ratio as the source image. The adapter passes that mask to `refineSegmentationMask`, which:

- validates dimensions and caps processing at 4 megapixels;
- maps low-confidence mask values to transparent and high-confidence values to opaque using a smoothstep transition;
- preserves the source image's existing alpha channel;
- optionally feathers only the mask boundary band (0–2 passes);
- never mutates the source image or model mask.

The UI must show the candidate result as a separate preview. The user must be able to accept, reject, or manually refine it before saving a derived transparent PNG.

## Model investigation

Candidate models are not interchangeable:

| Candidate | Fit for this game | Delivery risk |
| --- | --- | --- |
| [SkyTNT AnimeSeg](https://huggingface.co/skytnt/anime-seg) | Anime-specific segmentation; the model repository currently declares Apache-2.0. | Its ONNX file is 176 MB. Pin the exact revision and file hash; benchmark memory and mobile latency before offering download. |
| [BritishWerewolf IS-Net-Anime](https://huggingface.co/BritishWerewolf/IS-Net-Anime) | Anime-focused ONNX model with a documented Transformers.js image-segmentation example; repository declares Apache-2.0. | The listed model is also about 176 MB. Confirm the exact ONNX artifact, preprocessing and output-mask convention before integration. |
| [ORMBG / RMBG family](https://huggingface.co/onnx-community/ormbg-ONNX) | General human-photo matting; not the default choice for stylized game illustrations. | Some popular RMBG weights have non-commercial restrictions; never assume the code license covers the weights. |
| [MediaPipe Image Segmenter](https://ai.google.dev/edge/mediapipe/solutions/vision/image_segmenter) | Browser-oriented segmentation options exist, but general person masks may miss stylized character details. | Must test hair, ornaments, weapons, transparent effects and non-human characters. |

### Browser runtime

[Transformers.js](https://github.com/huggingface/transformers.js) runs ONNX models directly in the browser without an inference server. Its documented browser default is CPU/WASM; WebGPU is optional and remains experimental across browsers. Quantized model dtypes can reduce download and memory costs, but only if a compatible quantized build of the selected segmentation model actually exists. Do not assume that selecting `q4` or `q8` automatically converts arbitrary weights.

The next implementation step is a separate, opt-in inference spike using an exact pinned anime model artifact. Do not add model weights to the normal app bundle. Lazy-load only after the player presses an explicit AI action, execute in a Worker where supported, expose progress/cancel, and fall back to the existing manual tools when WebGPU is unavailable or memory is constrained.

## Acceptance benchmark before enabling AI

Test a representative local-only set of at least 30 images:

- anime portraits and full-body character illustrations;
- light, dark, textured and gradient backgrounds;
- hair strands, ribbons, weapons, detached accessories and translucent effects;
- non-human characters and creatures;
- low-resolution and high-resolution sources.

Record first-run download bytes, cached reload time, inference time, peak memory, mobile browser stability, edge quality and false removals. Compare WebGPU and WASM on actual mobile hardware. The feature stays experimental until it produces reviewable masks without destroying source pixels.

## Licensing and privacy gates

- Verify the exact model-weight license and redistribution terms at the pinned revision, not only the repository's source-code license.
- Keep inference in the browser; do not upload source images or masks.
- Make model download explicit and disclose its size before it begins.
- Cache model files only after user consent and provide a clear way to clear the cache.
- Never make a remote inference call or introduce a paid API as a hidden fallback.

## Current scope

This PR adds reusable alpha-mask post-processing and tests only. It does not claim to run AI segmentation, include model weights, or improve segmentation quality until a real model has been benchmarked.
