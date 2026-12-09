# Game Brief — 야구 심판 (working title: "Call It!")

> Design record for `modes.workflow: minimal`. One page; GDDs are not required at
> this tier. Every gameplay number lives in `src/data/tuning.json`.

## Pitch
Browser 3D game. You are the umpire. Short, real-looking plays happen in front of
you; when the play is over you have a few seconds to make the call. Right and
fast scores; wrong costs your streak. A replay with the evidence follows each call.

## Player fantasy
"Nobody gets it right in real time — except me." Close calls, crowd noise and the
instant replay that proves you right (or wrong).

## Core loop
1. A play runs (1–4 s), seen from the umpire's position for that call.
2. The call buttons light up; a timer runs (`decisionSeconds`).
3. Player calls with a button / number key.
4. Verdict, score, crowd reaction; replay available (R) with evidence overlay.
5. Next play. A game is `playsPerGame` plays, then a grade.

## Call types (all in the first build)
| Type | Calls offered | Truth rule (official rule, simplified) |
|---|---|---|
| Pitch | 스트라이크 / 볼 | Any part of the ball passes through the zone over the plate (plate width + ball radius; knee hollow to mid-torso) |
| Check swing | 스윙(스트라이크) / 노스윙(볼) | Pitch is outside the zone; swing if the bat passed `checkSwingThresholdDeg` |
| Play at home | 아웃 / 세이프 | Out if the tag lands before the runner touches the plate; a missed tag is safe |
| Fair / foul | 페어 / 파울 | Judged where the ball lands (fly beyond the base) or passes the base (grounder). Line is fair |
| Home run / foul | 홈런 / 파울 | Judged where the ball passes the fence; the foul pole is fair |
| Interference | 수비방해(타자 아웃) / 타격방해(타자 1루) / 정상 플레이 | Batter leaving the box into the catcher's throw = batter's interference; catcher's mitt touching the bat = catcher's interference |

## Scoring
`basePoints` per correct call + speed bonus (remaining decision time) + close-call
bonus; streak multiplier. Wrong or late call: 0 and the streak resets.

## Pillars
1. **The rules are real** — truth comes from the official rule, never from a coin flip.
2. **Close calls are the game** — margins are tuned so most plays are close.
3. **Always show the evidence** — every call is followed by a replay that explains it.

## Scope / not in v0.1
No full innings, count, base-running AI, multiplayer or career mode. Stadium is
built from low-poly primitives; downloaded `.glb` props replace the ball/mitt when
present in `assets/models/`.

## Engine
Three.js r187 + Vite 8 (web). Unreal was asked for but is not possible here: no
editor in the cloud container, and UE5 has no browser export.
