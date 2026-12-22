# Transformers.js compatibility audit — IS-Net-Anime

## Finding

Do **not** wire `BritishWerewolf/IS-Net-Anime` through the model card's `AutoProcessor` / `AutoModel` example using the currently verified stable Transformers.js packages.

The model revision pinned by Character Studio declares:

- `model_type: "u2net"`
- `architectures: ["U2NetModel"]`
- ONNX input name `img`, shape `[1, 3, 1024, 1024]`
- ONNX output name `mask`, shape `[1, 1024, 1024]`
- Processor class `U2NetProcessor` and image processor `U2NetImageProcessor`

Sources: [pinned model config](https://huggingface.co/BritishWerewolf/IS-Net-Anime/blob/99b14ab0ce4311317febbfad1d2fc00da5ea6d90/config.json), [pinned processor config](https://huggingface.co/BritishWerewolf/IS-Net-Anime/blob/99b14ab0ce4311317febbfad1d2fc00da5ea6d90/preprocessor_config.json), [model card example](https://huggingface.co/BritishWerewolf/IS-Net-Anime?library=transformers.js).

## Verified runtime mismatch

The official Transformers.js **3.8.1** release is commit [2ec882e](https://github.com/huggingface/transformers.js/releases/tag/3.8.1). Its published package metadata identifies version 3.8.1. The source at that exact release does not contain a U2Net model implementation/export in [`src/models.js`](https://github.com/huggingface/transformers.js/blob/2ec882e/src/models.js), nor a U2Net image processor export in [`src/models/image_processors.js`](https://github.com/huggingface/transformers.js/blob/2ec882e/src/models/image_processors.js).

The official Transformers.js **4.3.2** source was checked as well. In that release:

- `packages/transformers/src/models/models.js` has no U2Net model export.
- `packages/transformers/src/models/registry.js` has image-segmentation model mappings for DETR and CLIPSeg, but no `u2net` model-type mapping. Although `isnet` appears in a separate task-to-pipeline registration list, that is not a U2Net model implementation and does not make a config declaring `model_type: u2net` loadable.
- The model config says `u2net`, not `isnet`.

Sources: [Transformers.js 4.3.2 package](https://github.com/huggingface/transformers.js/blob/4.3.2/packages/transformers/package.json), [4.3.2 model registry](https://github.com/huggingface/transformers.js/blob/4.3.2/packages/transformers/src/models/registry.js), [4.3.2 model exports](https://github.com/huggingface/transformers.js/blob/4.3.2/packages/transformers/src/models/models.js).

Therefore, the model card's Transformers.js snippet is not sufficient evidence that `AutoModel.from_pretrained()` will work with a stable published package. Depending on the package version, model loading can fail with an unsupported model type before inference. Do not add a Transformers.js dependency or ship a Worker based on that unverified assumption.

## Safe implementation direction

Keep the pinned ONNX artifact as a candidate, but use a **custom ONNX Runtime Web adapter** unless a future official Transformers.js release adds and tests U2Net support.

That adapter must independently implement and test:

1. Exact RGB conversion and preprocessing from the pinned `preprocessor_config.json`: longest-edge resize to 1024, preserve aspect ratio, pad to 1024×1024, rescale and normalize with the declared mean/std.
2. Explicitly measured padding offsets and resized dimensions; never derive the crop rectangle by guessing.
3. ONNX session creation with input `img` and output `mask`; validate tensor names, dimensions, element types and output range at runtime.
4. A dedicated Worker, lazy model download after explicit consent, progress reporting, cancellation by terminating/discarding the worker, and a clear failure path.
5. Mapping the model mask back to source coordinates through the existing tested 4-megapixel mapping helper.
6. Preview-before-apply. The original image remains unchanged until the user accepts the result.
7. Desktop and real-device mobile benchmarks before enabling the feature by default.

The model is about 176 MB in FP32. The browser app must not download it at startup. No source image or mask should be uploaded to a server.

## What this audit does not claim

- No model weights were downloaded or run.
- No browser inference was performed.
- No image-quality or mobile-performance claim is made.
- This audit does not implement the custom ONNX Runtime adapter.

It prevents the next implementation step from depending on an API/model pairing that the official published source does not currently support.
