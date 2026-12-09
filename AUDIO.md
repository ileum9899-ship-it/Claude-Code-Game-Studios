# AUDIO.md — sound record

All runtime sounds are **CC0 1.0** (free for commercial use, no credit required), per the
`game-detail-bar` / `game-asset-pipeline` sound rules. Each sound's own Freesound page was re-checked
for CC0 at download time (`tools/asset-pipeline`, `freesound.org` API). Sources are the 128 kb/s HQ
previews (originals need an OAuth login).

**Processing** (`claude-game-skills/.../process_sfx.py`): leading silence below -50 dBFS trimmed
(not loops), cut to `max` with a fade-out, mono 44.1 kHz, peak-normalised, MP3 64 kb/s for effects,
96 kb/s for the music and ambience beds.

**Total:** 4,114,924 raw bytes -> 1,116,440 runtime bytes (72.9% smaller), 40 files.

**Replaced:** the first asset pull (2026-12-09) used CC-BY bat cracks, crowd cheers and one mitt pop.
CC-BY needs a credit line, which the sound rules forbid, so all of them were removed and replaced.

**Missing (honest gaps):**
- No CC0 umpire voice ("Strike!", "Out!", "Safe!") exists on Freesound. The call is shown as a
  broadcast banner instead. A real recording of the user's own voice would be the best fix.
- Pixabay, Mixkit and Kenney were not searched: this cloud environment's network blocks them.
- The organ riff is a single 12.5 s phrase, not a seamless loop; it plays once on the title screen and
  the ambience bed carries the rest.

| Runtime file | Used for | Site | Licence | Title | Author | ID | Raw bytes | Runtime bytes | Processing |
| --- | --- | --- | --- | --- | --- | ---: | ---: | ---: | --- |
| `audio/game/aah.mp3` | Close play reaction | Freesound | CC0 1.0 | [Crowd aah.wav](https://freesound.org/people/deleted_user_2104797/sounds/324896/) | deleted_user_2104797 | 324896 | 288,816 | 24,494 | max 3s, fade 1.0s, peak -4 dBFS |
| `audio/game/ambFenway.mp3` | Ballpark ambience bed | Freesound | CC0 1.0 | [Fenway Ambience 1.m4a](https://freesound.org/people/Douglas711/sounds/424295/) | Douglas711 | 424295 | 483,861 | 300,975 | max 25s, fade 0s, peak -8 dBFS, loop |
| `audio/game/ambTalk.mp3` | Ballpark ambience bed | Freesound | CC0 1.0 | [Crowd Talking Quietly Stadium.mp3](https://freesound.org/people/FunWithSound/sounds/381373/) | FunWithSound | 381373 | 253,692 | 130,448 | max 10.8s, fade 0s, peak -10 dBFS, loop |
| `audio/game/bat1.mp3` | Bat contact (4 variants) | Freesound | CC0 1.0 | [Bat Hit 5 FF099.aif](https://freesound.org/people/martinimeniscus/sounds/162866/) | martinimeniscus | 162866 | 17,712 | 5,686 | max 0.8s, fade 0.35s, peak -1 dBFS |
| `audio/game/bat2.mp3` | Bat contact (4 variants) | Freesound | CC0 1.0 | [Bat Hit 4 FF100.aif](https://freesound.org/people/martinimeniscus/sounds/162867/) | martinimeniscus | 162867 | 22,512 | 6,940 | max 0.8s, fade 0.35s, peak -1 dBFS |
| `audio/game/bat3.mp3` | Bat contact (4 variants) | Freesound | CC0 1.0 | [Bat_hit2](https://freesound.org/people/hashtagsmcgee/sounds/851452/) | hashtagsmcgee | 851452 | 13,536 | 5,686 | max 0.8s, fade 0.35s, peak -1 dBFS |
| `audio/game/bat4.mp3` | Bat contact (4 variants) | Freesound | CC0 1.0 | [Hit a ball](https://freesound.org/people/Breviceps/sounds/457039/) | Breviceps | 457039 | 7,515 | 2,133 | max 0.8s, fade 0.35s, peak -1 dBFS |
| `audio/game/boo1.mp3` | Wrong call (crowd boos the umpire) | Freesound | CC0 1.0 | [boo.wav](https://freesound.org/people/dr_skitz/sounds/353925/) | dr_skitz | 353925 | 95,136 | 24,494 | max 3s, fade 1.0s, peak -4 dBFS |
| `audio/game/boo2.mp3` | Wrong call (crowd boos the umpire) | Freesound | CC0 1.0 | [Boo 5 only a couple people.wav](https://freesound.org/people/jayfrosting/sounds/333393/) | jayfrosting | 333393 | 65,232 | 21,359 | max 2.6s, fade 0.8s, peak -4 dBFS |
| `audio/game/boo3.mp3` | Wrong call (crowd boos the umpire) | Freesound | CC0 1.0 | [Voice_Crowd_Small_Expression_Boo_Stereo](https://freesound.org/people/Nox_Sound/sounds/752707/) | Nox_Sound | 752707 | 53,160 | 17,598 | max 2.2s, fade 0.6s, peak -4 dBFS |
| `audio/game/cheerBig.mp3` | Correct call reaction (by weight) | Freesound | CC0 1.0 | [Crowd Cheer](https://freesound.org/people/FoolBoyMedia/sounds/397434/) | FoolBoyMedia | 397434 | 558,324 | 48,527 | max 6s, fade 1.6s, peak -3 dBFS |
| `audio/game/cheerMid.mp3` | Correct call reaction (by weight) | Freesound | CC0 1.0 | [Crowd Cheer 5](https://freesound.org/people/Krizin/sounds/651646/) | Krizin | 651646 | 162,000 | 40,586 | max 5s, fade 1.4s, peak -3 dBFS |
| `audio/game/cheerSmall.mp3` | Correct call reaction (by weight) | Freesound | CC0 1.0 | [Crowd Cheer 1](https://freesound.org/people/Krizin/sounds/651643/) | Krizin | 651643 | 93,312 | 28,465 | max 3.5s, fade 1.0s, peak -4 dBFS |
| `audio/game/correct.mp3` | Correct call ding | Freesound | CC0 1.0 | [Correct Answer Ding](https://freesound.org/people/Qvantor/sounds/878603/) | Qvantor | 878603 | 20,256 | 6,313 | max 0.8s, fade 0.25s, peak -4 dBFS |
| `audio/game/denied.mp3` | Disabled button / call too early | Freesound | CC0 1.0 | [UI_Cancel](https://freesound.org/people/unfa/sounds/565133/) | unfa | 565133 | 13,776 | 5,059 | max 0.6s, fade 0.15s, peak -5 dBFS |
| `audio/game/gasp.mp3` | Very close call | Freesound | CC0 1.0 | [small crowd gasp shock surprise](https://freesound.org/people/HowardV/sounds/264376/) | HowardV | 264376 | 195,696 | 20,524 | max 2.5s, fade 0.8s, peak -4 dBFS |
| `audio/game/mitt1.mp3` | Pitch caught (5 variants) | Freesound | CC0 1.0 | [Glove Catch 1 FF014.aif](https://freesound.org/people/martinimeniscus/sounds/164499/) | martinimeniscus | 164499 | 23,520 | 5,268 | max 0.6s, fade 0.25s, peak -1 dBFS |
| `audio/game/mitt2.mp3` | Pitch caught (5 variants) | Freesound | CC0 1.0 | [Glove Catch 11 FF004.aif](https://freesound.org/people/martinimeniscus/sounds/164534/) | martinimeniscus | 164534 | 25,248 | 5,268 | max 0.6s, fade 0.25s, peak -1 dBFS |
| `audio/game/mitt3.mp3` | Pitch caught (5 variants) | Freesound | CC0 1.0 | [Glove Catch 12 FF003.aif](https://freesound.org/people/martinimeniscus/sounds/164536/) | martinimeniscus | 164536 | 34,656 | 5,268 | max 0.6s, fade 0.25s, peak -1 dBFS |
| `audio/game/mitt4.mp3` | Pitch caught (5 variants) | Freesound | CC0 1.0 | [catching a baseball glove](https://freesound.org/people/Luisa_Sanchez/sounds/816984/) | Luisa_Sanchez | 816984 | 12,942 | 4,014 | max 0.6s, fade 0.25s, peak -1 dBFS |
| `audio/game/mitt5.mp3` | Pitch caught (5 variants) | Freesound | CC0 1.0 | [Glove Catch 8 FF007.aif](https://freesound.org/people/martinimeniscus/sounds/164532/) | martinimeniscus | 164532 | 30,240 | 5,268 | max 0.6s, fade 0.25s, peak -1 dBFS |
| `audio/game/ooh.mp3` | Close play reaction | Freesound | CC0 1.0 | [Crowd Oooh.wav](https://freesound.org/people/deleted_user_2104797/sounds/324890/) | deleted_user_2104797 | 324890 | 344,496 | 24,494 | max 3s, fade 1.0s, peak -4 dBFS |
| `audio/game/organ.mp3` | Title screen music | Freesound | CC0 1.0 | [baseball organ](https://freesound.org/people/treblebooster/sounds/151373/) | treblebooster | 151373 | 293,184 | 150,510 | max 12.5s, fade 1.5s, peak -4 dBFS |
| `audio/game/panelIn.mp3` | Panels open/close | Freesound | CC0 1.0 | [UI Panel Slide In](https://freesound.org/people/Qvantor/sounds/878250/) | Qvantor | 878250 | 10,416 | 2,969 | max 0.4s, fade 0.1s, peak -6 dBFS |
| `audio/game/panelOut.mp3` | Panels open/close | Freesound | CC0 1.0 | [UI Panel Slide Out](https://freesound.org/people/Qvantor/sounds/878251/) | Qvantor | 878251 | 8,592 | 2,760 | max 0.35s, fade 0.1s, peak -6 dBFS |
| `audio/game/record.mp3` | New best score | Freesound | CC0 1.0 | [Achievement Unlocked](https://freesound.org/people/Qvantor/sounds/878604/) | Qvantor | 878604 | 70,560 | 23,449 | max 3s, fade 0.6s, peak -4 dBFS |
| `audio/game/roar.mp3` | Home run call | Freesound | CC0 1.0 | [RoaringCrowd.wav](https://freesound.org/people/benfree/sounds/130568/) | benfree | 130568 | 360,081 | 56,468 | max 7s, fade 2.0s, peak -3 dBFS |
| `audio/game/run.mp3` | Runner approaching | Freesound | CC0 1.0 | [footsteps shoes dirt run.flac](https://freesound.org/people/kyles/sounds/637549/) | kyles | 637549 | 143,232 | 24,494 | max 3s, fade 0.5s, peak -7 dBFS |
| `audio/game/slide1.mp3` | Runner slide at home | Freesound | CC0 1.0 | [Boots Dirt Foot Slide  1_3](https://freesound.org/people/Joao_Janz/sounds/504282/) | Joao_Janz | 504282 | 34,248 | 9,448 | max 1.2s, fade 0.4s, peak -3 dBFS |
| `audio/game/slide2.mp3` | Runner slide at home | Freesound | CC0 1.0 | [Boots Dirt Foot Slide  1_4](https://freesound.org/people/Joao_Janz/sounds/504281/) | Joao_Janz | 504281 | 40,584 | 10,075 | max 1.2s, fade 0.4s, peak -3 dBFS |
| `audio/game/stageClear.mp3` | Game finished | Freesound | CC0 1.0 | [Stage Clear](https://freesound.org/people/Qvantor/sounds/878611/) | Qvantor | 878611 | 59,952 | 21,150 | max 2.6s, fade 0.5s, peak -4 dBFS |
| `audio/game/stars.mp3` | Grade reveal | Freesound | CC0 1.0 | [Three Stars Rating](https://freesound.org/people/Qvantor/sounds/878607/) | Qvantor | 878607 | 55,392 | 18,852 | max 2.4s, fade 0.4s, peak -4 dBFS |
| `audio/game/sting.mp3` | Big moment (home run call, streak 5) | Freesound | CC0 1.0 | [Baseball calvary sting long sustain.wav](https://freesound.org/people/vckhaze/sounds/380696/) | vckhaze | 380696 | 104,640 | 36,406 | max 4.6s, fade 1.0s, peak -3 dBFS |
| `audio/game/tick.mp3` | Timer warning + score count-up | Freesound | CC0 1.0 | [single-tick.wav](https://freesound.org/people/DeltaCode/sounds/668355/) | DeltaCode | 668355 | 3,840 | 1,088 | max 0.1s, fade 0.03s, peak -8 dBFS |
| `audio/game/toast.mp3` | First-time tip card | Freesound | CC0 1.0 | [UI Toast Notification](https://freesound.org/people/Qvantor/sounds/878254/) | Qvantor | 878254 | 17,472 | 5,686 | max 0.7s, fade 0.2s, peak -6 dBFS |
| `audio/game/uiClick.mp3` | Buttons | Freesound | CC0 1.0 | [SFX UI Button Click](https://freesound.org/people/suntemple/sounds/253168/) | suntemple | 253168 | 5,844 | 1,924 | max 0.25s, fade 0.08s, peak -5 dBFS |
| `audio/game/uiClick2.mp3` | Buttons | Freesound | CC0 1.0 | [UI Click Wooden](https://freesound.org/people/Qvantor/sounds/878238/) | Qvantor | 878238 | 7,488 | 2,342 | max 0.3s, fade 0.1s, peak -5 dBFS |
| `audio/game/uiHover.mp3` | Buttons | Freesound | CC0 1.0 | [Button hover.wav](https://freesound.org/people/Fachii/sounds/338229/) | Fachii | 338229 | 2,817 | 879 | max 0.15s, fade 0.05s, peak -8 dBFS |
| `audio/game/whoosh.mp3` | Banner swipe | Freesound | CC0 1.0 | [swoosh-2.mp3](https://freesound.org/people/lesaucisson/sounds/585256/) | lesaucisson | 585256 | 12,160 | 2,969 | max 0.45s, fade 0.15s, peak -5 dBFS |
| `audio/game/wrong.mp3` | Wrong call buzzer | Freesound | CC0 1.0 | [Buzzer sounds (Wrong answer / Error)](https://freesound.org/people/Breviceps/sounds/493163/) | Breviceps | 493163 | 68,784 | 6,104 | max 0.7s, fade 0.25s, peak -5 dBFS |

## Runtime mixing (src/game/audio.js)

- Web Audio, five buses into a soft limiter: `sfx`, `ui` and `crowd` follow the effects slider; `music` and
  `ambience` have their own sliders (settings on the title screen and in game).
- Each event picks one of its variants (mitt 5, bat 4, boo 3, slide 2, UI click 2) with ±0.3–1.5 semitone pitch
  jitter from a cosmetic RNG; same sound can't restart within 45 ms; 20-voice limit (oldest stops).
- Replays play the same events 4 semitones lower at 60% volume (slow-motion feel).
- Beds: `ambFenway` + `ambTalk` loop during play with a fade in; the ambience bus ducks under big crowd
  reactions; `organ` plays on the title screen. All audio suspends while the tab is hidden and starts on the
  first tap/key (silent unlock buffer for iOS).
- The crowd never reacts to the answer before the call (only a neutral "ooh" on close plays); cheers/boos
  follow the player's call: correct → cheerSmall/Mid (streak ≥3)/Big (close call) or roar + sting (home run);
  wrong → aah (close) or boo.
