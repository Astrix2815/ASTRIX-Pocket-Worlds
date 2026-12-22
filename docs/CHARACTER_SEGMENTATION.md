# Character Studio — on-device segmentation preparation

## Why this slice exists

Character Studio has source-image inspection, manual erase/restore, connected-color Magic erase and conservative perimeter-color cleanup. Those tools help with flat backgrounds but cannot identify a character in a detailed illustration.

The segmentation mask core is model-agnostic and separate from inference. It adds no model weights, network requests, CDN imports, API keys or runtime dependencies.

## Mask contract and safety

A future segmentation adapter must return a grayscale foreground mask at a known width and height. Before compositing, it must report the exact unpadded content rectangle in model-output coordinates and map the mask back to the original image grid. `mapSegmentationMaskToSource` performs that crop and pixel-center-aligned bilinear resampling; it deliberately does not guess how a particular processor rounds or positions padding. The adapter must supply that geometry from the processor's actual preprocessing result. Transformers.js image-processor results expose `reshaped_input_sizes` in `[height, width]` order; use that returned value rather than recomputing rounded resize dimensions. Padding offsets must come from the processor's actual padding policy and be passed explicitly. The helper `contentRectFromProcessorMetadata` validates the single-image metadata and explicit offsets before any crop is attempted. The core:

- validates dimensions and caps processing at 4,194,304 pixels;
- crops only the processor-reported content rectangle, excluding padded model pixels;
- resamples grayscale confidence with bilinear, pixel-center-aligned interpolation onto the original source dimensions;
- rejects missing/out-of-bounds geometry rather than guessing letterboxing;
- maps low/high confidence to transparent/opaque with a smoothstep curve;
- preserves source alpha as an upper bound;
- never mutates the source image, source-alpha buffer or model mask;
- only feathers uncertain partial-alpha boundary pixels;
- leaves fully opaque pixels untouched, protecting thin hair, narrow lines and detached one-pixel ornaments;
- never grows alpha into fully transparent exterior pixels.

Feathering is intentionally conservative. It is not a substitute for high-quality alpha matting and may not remove color contamination already present in the source RGB pixels. The UI must present a separate preview; the user must be able to accept, reject or manually refine it before saving a derived PNG.

## Anime model candidate — pinned artifact

The first candidate worth prototyping is [BritishWerewolf/IS-Net-Anime](https://huggingface.co/BritishWerewolf/IS-Net-Anime), which publishes a Transformers.js example and an Apache-2.0 declaration. Pin revision `99b14ab0ce4311317febbfad1d2fc00da5ea6d90`; its `onnx/model.onnx` artifact is 176,069,933 bytes (about 176 MB) with SHA-256 `f15622d853e8260172812b657053460e20806f04b9e05147d49af7bed31a6e99`. The model config declares input `img` with shape `[1, 3, 1024, 1024]` and output `mask` with shape `[1, 1024, 1024]`. Its preprocessor config converts to RGB, normalizes, keeps aspect ratio, pads to 1024×1024 and resizes with longest edge 1024. The model card's example uses `AutoProcessor` and `AutoModel` and returns a 1024×1024 uint8 mask. **Compatibility audit result:** do not use that example with the currently verified stable Transformers.js releases: the model config declares `model_type: u2net`, while the published 3.8.1 and 4.3.2 sources checked for this project do not expose a U2Net model implementation/registry mapping. The model card snippet alone is not proof of runtime compatibility. See [the compatibility audit](./TRANSFORMERSJS_U2NET_COMPATIBILITY.md). The next safe route is a custom ONNX Runtime Web adapter with independently tested preprocessing and tensor I/O.

The upstream [SkyTNT AnimeSeg model](https://huggingface.co/skytnt/anime-seg) also declares Apache-2.0. The upstream `isnetis.onnx` file is 176 MB; at revision `5b98355d5813bf5ec3c557c67888340062b2a36f`, its SHA-256 is `4dfb6fba9aaf54623162c2d6c9a8f0ff2b22b9f4b0f55208141cbdd7fc4d4b1c`. The upstream ONNX artifact and the Transformers.js mirror are not assumed interchangeable: preprocessing, tensor names, output format and model revision must be checked independently.

Other candidates:
- ORMBG/RMBG is primarily human-photo matting, not the default for stylized game art; some weights have non-commercial restrictions.
- MediaPipe has browser segmentation options, but general person masks need testing on anime hair, accessories, effects and non-human characters.

## Verified tensor-packing slice

`prepareIsNetAnimeInput` now converts an already-resized, interleaved RGB byte buffer into the exact NCHW Float32 tensor layout expected by the pinned artifact: `[1, 3, 1024, 1024]`, input name `img`. It applies the pinned channel means `[0.485, 0.456, 0.406]`, standard deviations `[1, 1, 1]`, and byte rescaling by `1/255`. It returns the exact content rectangle used for later mask cropping.

This function intentionally does **not** resize the source pixels or decide where/how to pad. The pinned preprocessor config does not specify the interpolation algorithm, padding placement or padding fill value. Those must be verified against the actual processor implementation or an authoritative reference run before an adapter chooses them. The function therefore requires the caller to provide the resized RGB bytes, actual dimensions, explicit padding offset and explicit RGB fill. It validates the geometry, rejects working images above 4 megapixels, and never mutates the caller's buffer.

The new unit tests cover NCHW channel order, normalization, explicit padding values/offsets, boundary placement, immutable inputs and invalid/oversized buffers. This is a deterministic preprocessing primitive, not an ONNX runtime or a claim that inference works.

## ONNX session contract gate

The validateIsNetAnimeSessionMetadata helper is the runtime boundary check for a future ONNX Runtime Web Worker. It accepts only one input named img with type float32 and shape [1, 3, 1024, 1024], plus one output named mask with shape [1, 1024, 1024]. The output type is read from the loaded session and currently accepts only uint8 or float32; the pinned model config documents the output name and shape but does not declare the ONNX element type.

This gate rejects missing, dynamic, unexpected, or additional tensors before inference. It does not prove the downloaded ONNX bytes match the pinned artifact, execute inference, or establish that the output values have the expected range. Those checks still require inspecting and running the actual pinned model file in the browser runtime.
## Preprocessing parity audit — artifact and reference now pinned

Two processor descriptions exist for this model family and must not be mixed:

1. The pinned Hugging Face `preprocessor_config.json` specifies RGB conversion, byte rescaling, channel normalization with mean `[0.485, 0.456, 0.406]` and std `[1, 1, 1]`, longest-edge resize to 1024 while keeping aspect ratio, then padding to 1024×1024.
2. The pinned rembg reference (release `v2.0.94`) converts to RGB, resizes directly to 1024×1024 with Pillow LANCZOS (aspect ratio is not preserved), divides all RGB byte values by the image-wide maximum (guarded by `1e-6`), then applies the same channel mean/std. It selects channel zero from the raw ONNX output, min-max normalizes that map, converts it to 8-bit grayscale, and resizes the mask to the original image dimensions with Pillow LANCZOS.

**Artifact provenance has been strengthened:** the pinned Hugging Face ONNX artifact and the rembg model mirror at `fofr/comfyui` revision `b24971859a2d244d5f746ce707c3dfa4dd574108` both report SHA-256 `f15622d853e8260172812b657053460e20806f04b9e05147d49af7bed31a6e99` and size 176,069,933 bytes. This proves byte identity between those two hosted artifacts. The rembg implementation is pinned to release `v2.0.94`, not mutable `main`. A direct download/hash check of the original GitHub release URL remains a final provenance check; the mirror match is not misrepresented as a direct fetch of that URL.

For this byte-identical model artifact, rembg v2.0.94 is the concrete reference implementation available for input/output experiments. Do not combine the Hugging Face aspect-preserving resize/padding path with rembg's square resize/global-maximum normalization. The existing `prepareIsNetAnimeInput` helper is only the Hugging Face-config tensor-packing primitive. The new `prepareIsNetAnimeRembgInput` helper implements only rembg's post-resize global-maximum tensor conversion; neither helper performs image resizing or proves browser parity.

References:
- Pinned model preprocessor config: https://huggingface.co/BritishWerewolf/IS-Net-Anime/blob/99b14ab0ce4311317febbfad1d2fc00da5ea6d90/preprocessor_config.json
- Pinned model config: https://huggingface.co/BritishWerewolf/IS-Net-Anime/blob/99b14ab0ce4311317febbfad1d2fc00da5ea6d90/config.json
- Pinned model ONNX artifact and SHA-256: https://huggingface.co/BritishWerewolf/IS-Net-Anime/blob/99b14ab0ce4311317febbfad1d2fc00da5ea6d90/onnx/model.onnx
- Same-hash rembg model mirror: https://huggingface.co/fofr/comfyui/blob/b24971859a2d244d5f746ce707c3dfa4dd574108/rembg/isnet-anime.onnx
- Pinned rembg v2.0.94 preprocessing: https://github.com/danielgatis/rembg/blob/v2.0.94/rembg/sessions/base.py
- Pinned rembg v2.0.94 output handling: https://github.com/danielgatis/rembg/blob/v2.0.94/rembg/sessions/dis_anime.py

### Reproducible reference experiment

Use `scripts/isnet_anime_reference.py` with a small, licensed local fixture set. If `--model` is omitted (or points to a missing file), the script downloads the immutable Hugging Face revision, verifies its exact byte size and SHA-256 before accepting it, validates the raw ONNX input metadata, records raw output metadata, and writes the normalized input tensor, raw output tensor, final reference mask and a JSON manifest for each fixture. It never downloads fixture images and is not part of normal app startup or CI.

```bash
python -m pip install numpy Pillow onnxruntime
python scripts/isnet_anime_reference.py --output ./reference-output ./fixtures/portrait.png ./fixtures/landscape.png ./fixtures/square.png
```

The first run must establish the actual raw ONNX output name, rank, dtype and dimensions. rembg's `ort_outs[0][:, 0, :, :]` requires a four-dimensional raw output, while the Hugging Face model-card example reports a three-dimensional processed mask. Those are not the same tensor contract. Reconcile the measured raw ONNX metadata with `isnet-anime-runtime-contract.ts` before any browser adapter calls inference.

Then compare browser-side input tensors, raw outputs and final masks numerically against the generated references, with explicit tolerances. Include portrait, landscape and square illustrations, transparent images, near-black artwork, and high-contrast hair/accessories. Visual inspection is a separate quality check, not a substitute for numeric comparison.

Do not infer padding, mix the two resize/normalization paths, or treat the existing bilinear source mapper as pixel-identical to Pillow LANCZOS. Preserve the original source and keep AI disabled until raw metadata and browser parity tests pass.

## Browser runtime and delivery

[Transformers.js](https://github.com/huggingface/transformers.js) can execute ONNX models in the browser. The model must be lazy-loaded only after an explicit user action. Do not include 176 MB of weights in the normal app bundle.

Before enabling the feature:
- pin an immutable model revision and verify the exact ONNX SHA-256;
- show the approximate download size and obtain explicit consent;
- use a Worker where supported, with progress and cancellation;
- keep inference on-device and never upload source images or masks;
- provide WASM fallback when WebGPU is unavailable, and explain that it may be slower;
- test cache persistence and a clear-cache action;
- cap inference input dimensions and reject unsupported memory sizes;
- keep Brush, Magic erase and Auto edge erase available.



### Large-source image boundary

Character Studio currently accepts source images up to 16 megapixels, while the segmentation mask refinement and source-mapping primitives intentionally cap their working buffers at 4,194,304 pixels. The future inference adapter must not pass a larger source dimension into these helpers or silently resize and overwrite the original. Until a separately tested, bounded-memory full-resolution compositing path exists, AI cleanup must be limited to a working image of at most 4 megapixels and must preserve the original source; larger uploads remain usable with the existing manual cleanup tools.

## Acceptance benchmark

Evaluate at least 30 locally held images on desktop and a real mobile device: portraits, full-body art, creatures, textured/light/dark/gradient backgrounds, hair strands, ribbons, weapons, detached accessories and translucent effects. Record first-download bytes/time, cached load time, inference latency, peak memory, edge score, false removals and browser stability. Do not claim model quality until this benchmark is completed.

## Current scope

This change includes mask post-processing safety tests and a deterministic tensor-packing primitive. It does not resize source images, determine padding policy, load ONNX Runtime, run AI inference, download weights or claim that AI background removal is complete.
