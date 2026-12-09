# ART.md — Call It! visual direction and budgets

Rebuilt to the `game-detail-bar` skill (3D-scenes guide). Every visual is built in code from
primitives and canvas textures; there are **no downloaded models in the build yet** (see "Stand-ins").

## Direction

**Night game under the lights, TV-broadcast look.**

- **Sky and haze:** a cool blue-violet night sky with seeded stars, warm white light-tower banks, and blue haze (fog
  170–560 m) that pushes the stands back.
- **Field contrast:** saturated mown grass and clay are the brightest large surfaces. Players wear one red team
  (#8 catcher, #45 pitcher) against one white/navy team (#27 batter, #3 runner), so they read against both grass and
  clay.
- **UI:** broadcast graphics, with a navy scorebug, red brand tab and gold accents. The colours echo the scoreboard
  and LED ribbon in the park.

## Colour pipeline

`WebGLRenderer` renders through an `EffectComposer` with these passes:

1. `RenderPass` renders the scene in linear HDR.
2. `UnrealBloomPass` (512², strength 0.55, radius 0.55, threshold 0.9) runs on high quality only.
3. `OutputPass` applies ACES Filmic tone mapping at exposure 1.05 and converts to sRGB.
4. A grade `ShaderPass` applies saturation 1.12, contrast 1.06 and a vignette of 0.32.
5. `FXAAPass` anti-aliases the result.

Colour maps (canvas textures) are tagged `SRGBColorSpace`. The tower lamps are HDR (6× white), so they are the
only thing that blooms.

## Lighting (3D guide)

- **Key:** one shadowed `DirectionalLight` (3.1), standing in for the combined light-tower banks.
  - Its shadow camera is tight (±14 m) and is re-aimed at each play's focus.
  - Shadow map: 2048 on high, 1024 on low (`PCFShadowMap`; r187 removed `PCFSoftShadowMap`).
- **Fill and rim:**
  - Soft fill from a `HemisphereLight` (sky 0xb8c8ff / ground 0x2c4a2a, 1.15).
  - One shadowless rim light (0xc9d8ff, 1.1) for player silhouettes.
- **Small lights are faked:** emissive lamp discs plus additive glow sprites on 6 towers. The scoreboard and LED
  ribbon are unlit (`MeshBasicMaterial`).
- **Contact shadows:** every player has a blob shadow; the ball has a ground shadow that grows and fades with
  height. Only players, bat, ball and mitt cast real shadows.

## Scene contents

| Part | How it is built |
|---|---|
| **Field** | Mowing-stripe grass canvas texture, infield and clay arc, home circle, mound with rubber. Chalk lines, plate, batter's and catcher's boxes, bases (fully in fair territory). |
| **Fence** | 30 panels, with fictional ads every 5th: HOMEPLATE COLA, CALL IT!, DIAMOND DOGS, NIGHTLINE TV. Foul poles carry screens. |
| **Stands** | Custom seating-bowl geometry following the field shape, a scrolling LED ribbon fascia, an upper deck (high only) and a roof band. |
| **Crowd** | One `InstancedMesh` of merged torso, head and arms. Bob, jump and arms-up run in the vertex shader from a decaying `uExcite`; seeded shirt colours. |
| **Scoreboard** | Canvas texture redrawn on each call with score, play and ✓/✗ history. |
| **Players** | `Humanoid`: jointed primitives (hips, spine, neck, shoulder, elbow, hand, hip, knee, foot). Eased poses; two-bone IK puts the batter's hands on the bat and the catcher's glove hand on the mitt. |
| **Poses** | Bat stance plus swing turn, catcher crouch / stand / throw / tag, pitcher windup by phase (set, leg lift, stride, follow-through), run cycle, feet-first slide. |
| **Ball** | Sphere, additive glow sprite (fades out within 3 m of the camera), ground shadow, fading additive trail. |

## Effects (particles obey the world)

Two `Points` pools: soft alpha and additive. Particles have gravity, drag, ground bounce and come to rest. Size is in
world metres, scaled by viewport height and FOV.

| Event | Effect, scaled by weight |
|---|---|
| Mitt pop | Leather dust; count by pitch speed. Camera shake 0.18–0.43, FOV punch −0.6° to −1.6°. |
| Bat contact | Splinter sparks, shake. |
| Ball landing | Chalk puff if it hit the line, else dirt or grass, plus bouncing bits. |
| Slide | Long dirt plume plus clods. Footstep puffs while running. |
| Correct call (close) | Confetti, crowd jumps, FOV punch −3°. |
| Home run | Six firework shells over centre field, crowd at full excitement. |

## Camera

The camera is game-driven:

- **Easing:** it eases with `1 − exp(−k·dt)`.
- **Shake:** trauma shake, squared and decaying, with the biggest event winning. A settings slider scales it and
  "reduce motion" cuts it to 30%.
- **Zoom punch:** a spring FOV punch, which "reduce motion" disables.
- **Portrait framing:** views are authored for 16:9; narrower aspects widen the FOV in proportion
  (base 50 → 58 → 72).
- **Judging views:**
  - Pitch, check swing and catcher interference: the umpire's slot over the inside corner.
  - Batter interference: higher.
  - Home play: low beside the plate.
  - Fair/foul: down the line.
  - HR/foul: under the pole.
- **Replay views:**
  - Pitch: behind and to the first-base side, so the catcher does not block the zone.
  - Home play: low at the plate.
  - Fair/foul: above the landing spot.
  - HR/foul: beside the pole.
- **Evidence overlays:** zone box plus a crossing marker, landing ring, pole beam and throw lane.

## Quality presets

| | high (desktop) | low (touch devices, or chosen in settings) |
|---|---|---|
| Pixel ratio cap | 2 | 1.25 |
| Bloom | on | off |
| Shadow map | 2048 | 1024 |
| Crowd seat spacing | 0.62 m | 1.05 m |
| Upper deck | yes | no |
| Max particles | 700 (+420 additive) | 350 (+210 additive) |

Measured numbers are in `production/qa/evidence/2026-12-09-umpire-v0.2/PERF.md`.

## Stand-ins (not final art)

- **Players** are jointed primitives, not skinned models.
  - A CC0 rigged human (Quaternius "Animated Human", poly.pizza `c3Ibh9I3udk`) is listed in
    `assets/asset-manifest.json`. It could not be downloaded here: `static.poly.pizza` sits behind a Cloudflare
    challenge.
  - Run `python3 tools/asset-pipeline/asset_mcp.py fetch assets/asset-manifest.json` on a normal connection.
- **Stadium, mitt, bat and ball** are procedural.
  - No CC0 ballpark or mitt model was found.
  - The CC0 bat (CreativeTrio, `i2JCd3w8gh`) is in the manifest but not downloaded, for the same reason.
- **No painted key art or store capsules yet.**
- **No umpire voice:** no CC0 recording of a call exists. The call is shown as a banner instead (see AUDIO.md).
