# Valhalla Rising: combat sandbox

An isometric action RPG combat prototype that runs in the browser. It has MMO-style action-bar combat and chibi Norse art. Plain JavaScript and Canvas 2D, no build step.

**Play:** https://0-ev3n0dd.github.io/iso-arpg/

## Controls
| Key | Action | Cooldown |
|---|---|---|
| WASD / mouse | Move / aim | |
| LMB (hold) | Rune Slash: 3-hit auto chain, 3rd hit knocks down, each hit builds a Rune | none |
| Space / Shift | Valhalla Step: dodge with i-frames | 25 stamina |
| 1 | Berserker Charge: gap closer, knockdown, super armor | 6s |
| 2 | Fenrir Whirlwind: 5-hit AoE spin, final stun, super armor | 9s |
| 3 | Valkyrie Rise: launcher (float), juggle with basics | 7s |
| 4 | Aegis of Odin: heal 15%, stun shockwave, 6s of super armor and -50% damage taken | 20s |
| F | **Signature: Thunderfall**: leap to the cursor with a lightning slam. Empowered at 5 Runes: bigger, bound + 2 aftershocks | 9s |
| R | **Ultimate: Valhalla's Wrath**: 5 lightning strikes then a huge bound blast, invulnerable | charges from damage dealt and taken |

Hover over a hotbar slot to see its tooltip. You can also click a slot to cast it.
