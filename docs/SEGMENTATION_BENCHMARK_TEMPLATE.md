# Character segmentation benchmark sheet

Use this checklist before enabling an on-device model. Keep test images on the tester's device; record only non-identifying filenames or IDs and measurements.

| ID | Image class | Source size | Background | Fine details | WebGPU time | WASM time | Edge score (1–5) | False removal? | Mobile stable? | Notes |
| --- | --- | ---: | --- | --- | ---: | ---: | ---: | --- | --- | --- |
| A01 | Portrait | | Flat | Hair | | | | | | |
| A02 | Full body | | Gradient | Hair / accessories | | | | | | |
| A03 | Creature | | Textured | Horns / fur | | | | | | |
| A04 | Full body | | Dark | Weapon / ribbons | | | | | | |
| A05 | Portrait | | Light | Translucent effects | | | | | | |

Duplicate rows until at least 30 representative images have been evaluated.

## Run metadata

- Device and browser:
- OS version:
- Model repository and immutable revision:
- ONNX file SHA-256:
- Runtime version:
- Backend (WebGPU / WASM):
- Input resize policy:
- First download size and time:
- Cached model reload time:
- Peak memory (if measurable):
- Cancellation responsiveness:

## Scoring guide

- **5** — Clean silhouette; hair and small accessories preserved; no visible halo.
- **4** — Minor edge defects, easy to correct with the brush.
- **3** — Noticeable defects; requires several manual corrections.
- **2** — Important character details removed or background retained around the subject.
- **1** — Unusable result.

A single false removal of a key feature (face, hair mass, weapon, limb, costume ornament) should be recorded even when the average score is high.

## Release gate

Do not enable the model by default until:
- all 30 images have results on a representative desktop and a real mobile device;
- no crash, tab reload or unresponsive UI occurs;
- the source image remains recoverable after accept, reject, undo and reset;
- model download is explicit, size-disclosed and cache-clearable;
- the exact model and runtime licenses are checked at pinned revisions;
- manual Brush, Magic erase and Auto edge erase remain available as fallbacks.
