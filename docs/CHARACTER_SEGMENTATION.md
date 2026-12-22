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
## Preprocessing parity audit — do not select a path by assumption

Two published descriptions of the IS-Net-Anime artifact currently disagree:

1. The pinned Hugging Face `preprocessor_config.json` specifies RGB conversion, byte rescaling, channel normalization with mean `[0.485, 0.456, 0.406]` and std `[1, 1, 1]`, longest-edge resize to 1024 while keeping aspect ratio, then padding to 1024×1024. It does not state the resize kernel, padding offsets, or padding fill.
2. The `rembg` implementation credited by the model card uses a different reference path for its `isnet-anime` session: convert to RGB, resize directly to 1024×1024 with Pillow LANCZOS (aspect ratio is not preserved), divide all RGB byte values by the image-wide maximum (guarded by `1e-6`), then apply the same per-channel mean/std normalization. It selects output channel zero, min-max normalizes that predicted map, converts it to 8-bit grayscale, and resizes the mask back to the original image size with Pillow LANCZOS.

These are not interchangeable preprocessing recipes. The existing `prepareIsNetAnimeInput` helper implements the documented Hugging Face byte-rescale + mean/std tensor packing **after** an upstream resize/pad decision. It does not implement the rembg global-maximum normalization or resize kernel. The helper is therefore a tested tensor-packing primitive, not yet a parity-verified implementation of the original rembg pipeline.

References:
- Pinned model preprocessor config: https://huggingface.co/BritishWerewolf/IS-Net-Anime/blob/99b14ab0ce4311317febbfad1d2fc00da5ea6d90/preprocessor_config.json
- Pinned model config and tensor names: https://huggingface.co/BritishWerewolf/IS-Net-Anime/blob/99b14ab0ce4311317febbfad1d2fc00da5ea6d90/config.json
- rembg base RGB resize/normalization implementation: https://github.com/danielgatis/rembg/blob/main/rembg/sessions/base.py
- rembg anime session input and mask post-processing: https://github.com/danielgatis/rembg/blob/main/rembg/sessions/dis_anime.py
- Model card: https://huggingface.co/BritishWerewolf/IS-Net-Anime/blob/99b14ab0ce4311317febbfad1d2fc00da5ea6d90/README.md

**Artifact-provenance limitation:** the model card's credit to rembg is not proof that the pinned Hugging Face `onnx/model.onnx` bytes are identical to rembg's separately hosted `isnet-anime.onnx` release asset. The rembg source inspected here calls its own release URL and validates an MD5; the Hugging Face file is pinned by a different repository revision and SHA-256. Until the two binaries are downloaded and compared (or their exporter lineage is independently verified), treat rembg as a *reference implementation candidate*, not as the confirmed preprocessing contract for this exact Hugging Face artifact. Also pin the rembg source to a commit/release before recording a reproducible parity result; a `main` URL is mutable.

### Required parity experiment

Before choosing either recipe, use the exact pinned ONNX bytes and a small, licensed local fixture set. For each fixture, capture the ONNX input tensor and raw output from a trusted reference run; compare browser-side tensor values, raw output dimensions/type/range, and final masks. Include portrait, landscape and square illustrations, transparent source images, near-black artwork, and high-contrast fine hair/accessories. The test must compare numeric tensors and mask pixels with explicit tolerances; visual inspection alone is insufficient. If the Hugging Face wrapper's `uint8` mask differs from raw rembg logits, document that post-processing boundary separately.

Do not change the resize, padding, normalization, output-channel selection, min-max normalization or mask interpolation based only on these descriptions. In particular, the current bilinear source-mapping helper is a general-purpose safe mapper; it is not proven pixel-identical to Pillow LANCZOS. Preserve the original source and keep AI disabled until parity tests pass.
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
