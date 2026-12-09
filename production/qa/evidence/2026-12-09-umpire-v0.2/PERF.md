# Performance — v0.2 (game-detail-bar rebuild), 2026-12-09

All numbers from headless Chromium in a cloud container with **SwiftShader (CPU software WebGL)**:
there is no GPU here, so frame times below say nothing about real hardware.

## Render counts (`window.__info()`, whole frame incl. shadow + post passes)

| Preset | View | Draw calls | Triangles | Points | Textures |
|---|---|---|---|---|---|
| high (1280×720) | title | 172 | 1,000,384 | 2,020 | 36 |
| high (1280×720) | home play | 126 | 1,001,668 | 2,020 | 39 |
| low (844×390) | title | 159 | 371,483 | 1,460 | 25 |
| low (844×390) | home play | 112 | 372,727 | 1,460 | 28 |

Most triangles are the instanced crowd (44 triangles a person, one draw call). The low preset thins the crowd,
drops the upper deck, bloom and half the shadow map, and caps the pixel ratio at 1.25.

## Frame time

- `phone_perf.mjs` (game-detail-bar), 844×390 @3x, CPU throttle 4×, home play, 40 frames:
  median 183.3 ms, p95 200 ms, worst 216.6 ms, 39 frames over 50 ms, 0 2D-canvas calls per frame.
- Unthrottled desktop size, SwiftShader: ~3.5 fps.

These are software-rasteriser numbers. **Not yet measured on a real phone** — that is the open item:
open the build on a mid-range phone (`?quality=low` forces the phone preset) and record median/worst frame.

## Screenshots (JPEG q85)

`desk-*` 1280×720, `phone-*` 844×390 landscape, `port-*` 390×844 portrait (touch emulation: key hints hidden). Per play type: `-decide` (judging
view at the decision moment), `-banner` (call banner, CSS animation paused for capture), `-replay` (evidence
replay at the decisive moment with overlay). Script: `shoot.cjs`. Console errors in both runs: 0.
