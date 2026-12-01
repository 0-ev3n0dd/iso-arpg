# Valhalla Rising: combat sandbox

An isometric action RPG combat prototype that runs in the browser. It has MMO-style action-bar combat and chibi Norse art. Plain JavaScript and Canvas 2D, no build step.

**Play:** https://0-ev3n0dd.github.io/iso-arpg/

## No cooldowns: effort costs stamina
Every move can be used as often as you like. What limits you is how much effort it takes and how long it commits you.
- **Stamina:** 100 max. Moves costing 15 or more pause regen for 0.6s. Regen is 8/s while you're attacking (or for 1.2s after acting) and 34/s once you back off.
- **Winded:** if a move leaves you under 10 stamina, you're winded for 1.4s once it ends. You can't act, you move at half speed, you take +30% damage and you have no super armor.
- **Commitment:** bigger moves have longer animations. Dodge can only cut a move's recovery frames, not its wind-up or its hits.

## Controls
| Key | Action | Stamina | Commit |
|---|---|---|---|
| WASD / mouse | Move / aim | | |
| LMB (hold) | Rune Slash: 3-hit chain, 3rd hit knocks down, each hit builds a Rune | 3 / 3 / 5 | 0.36-0.5s |
| Space / Shift | Valhalla Step: dodge with i-frames | 18 | 0.36s |
| 1 | Berserker Charge: gap closer, knockdown, super armor | 24 | 0.78s |
| 2 | Fenrir Whirlwind: 5-hit AoE spin, final stun, super armor | 36 | 1.15s |
| 3 | Valkyrie Rise: launcher (float), juggle with basics | 18 | 0.62s |
| 4 | Aegis of Odin: stun shockwave + a 6s rune ward (absorbs 15 + 12 per Rune) and heals 4% HP per Rune. Consumes all Runes | 28 | 0.65s |
| F | **Signature: Thunderfall**: leap to the cursor with a lightning slam. Empowered at 5 Runes: bigger, bound + 2 aftershocks | 40 | 0.95-1.15s |
| R | **Ultimate: Valhalla's Wrath**: divine power, charged by damage dealt and taken. No stamina cost | charge | 1.45s |

Runes are the shared resource that keeps healing and empowerment honest. You earn them by landing basic attacks, then spend them on either the empowered Signature or the Aegis heal.

Hover over a hotbar slot to see its tooltip. You can also click a slot to use it.
