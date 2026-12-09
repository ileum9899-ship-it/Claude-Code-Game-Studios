# Three.js — Version Reference

| Field | Value |
|-------|-------|
| **Engine Version** | Three.js r187 (`three@0.187.0`, npm 2026-10-30) |
| **Build tool** | Vite 8.4.2 (npm 2026-12-08) |
| **Test runner** | Vitest 5.1.2 (npm 2026-11-25) |
| **Installed at pin time** | Same — pinned in `package.json`, installed by `npm install` |
| **Project Pinned** | 2026-12-09 |
| **LLM Knowledge Cutoff** | Mid 2025 (≈ r177) |

## Knowledge Gap Warning

r178–r187 and Vite 8 postdate the model's training. Three.js renames and removes
APIs between revisions with no semver. Before using anything beyond the core set
below, check the migration guide: https://github.com/mrdoob/three.js/wiki/Migration-Guide

## Core APIs this project relies on

- `WebGLRenderer`, `Scene`, `PerspectiveCamera`, `Mesh`, `MeshStandardMaterial`,
  `HemisphereLight`, `DirectionalLight`, `CanvasTexture`, `Clock`
- Addons via `three/addons/...` (e.g. `three/addons/loaders/GLTFLoader.js`)
- `renderer.outputColorSpace = SRGBColorSpace` (default since r152)

Verified by building and running the game headless in Chromium (see
`production/qa/evidence/`).
