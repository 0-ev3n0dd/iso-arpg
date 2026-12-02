# Valhalla Rising: combat sandbox

An isometric action RPG combat prototype in the browser. Every skill is either a **setup** (it creates an opening) or a **finisher** (it cashes that opening in). There are no cooldowns and no stamina. Plain JavaScript and Canvas 2D, no build step.

**Play:** https://0-ev3n0dd.github.io/iso-arpg/

## How a fight works
1. **Create an opening** with 1, 2, 3 or a well-timed RMB parry.
2. While the foe is STUNNED, DOWN, LAUNCHED or BOUND, **cash it in** with 4 or F. The finisher changes to match the state, and it hits much harder on the right one.
3. Landing a Signature on an opening awakens **Valkyrie Aspect** for 10 seconds. Soul is built by fighting well, and the Ultimate spends a full Soul meter.

Spam the same setup twice in a row and they adapt to it. Mix your routes.

## Controls
| Key | Skill | Role |
|---|---|---|
| WASD / mouse | Move / aim | |
| LMB (hold) | Rune Slash, 3-hit chain. Juggles a launched foe. | Pressure |
| Space / Shift | Valhalla Step. I-frames, short recovery. | Defense |
| RMB | **Aegis Guard.** Parry a melee strike: stun, a little health, Soul. Miss and you are open. | Setup |
| 1 | **Berserker Charge.** Gap closer, knocks down, breaks a guard. | Setup |
| 2 | **Fenrir Whirlwind.** Steerable spin, last hit stuns a group. | Setup |
| 3 | **Valkyrie Rise.** Launches a foe into the air. | Setup |
| 4 | **Finisher** (free). Crush on DOWN/BOUND, Skyrend on LAUNCHED, Pierce on STUNNED. Weak if they are ready. | Finisher |
| F | **Thunderfall.** Leap to the cursor, lightning slam. Costs 50 Soul (free during Aspect). Devastating on an opening, and a correct hit awakens Aspect. | Signature |
| R | **Valhalla's Wrath.** Costs 100 Soul. Invulnerable, slow motion, huge bound blast. | Ultimate |
| M | Mute | |

Elites raise a **guard** that soaks normal hits; Charge (or a parry) breaks it. Hrimgar wears **ice armor** — crack it with different setups, then finish him in the window. Dodge his glowing tiles (parry will not stop those).

Hover a hotbar slot for a tooltip. Click a slot to use it.
