# Project Design Document (PDD) — 2D Ori Math

## 1. Overview & Vision
**2D Ori Math** (`ori.html`) is a 2D action-platformer prototype inspired by *Ori and the Will of the Wisps*, where solving timed probability, permutation, and combination streaks at the **Math Shrine** earns **Coins** for deterministic **Shopkeeper** upgrades and **White Tree** gacha pulls across two combat stages. All 2D visuals and Web Audio API sound effects are procedurally generated with zero external art or audio assets.

---

## 2. Tech Stack & Architecture
| Component | Implementation |
| :--- | :--- |
| **Entry Point** | `ori.html` → `src/ori-prototype/main.ts` |
| **Rendering** | HTML5 Canvas 2D (60 FPS fixed-timestep physics/collision loop) |
| **Audio** | Web Audio API (`src/ori-prototype/audio.ts`) |
| **Math Engine** | `src/ori-prototype/mathShrine.ts`, `src/ori-prototype/shrineFlow.ts` |
| **Catalog & Economy** | `src/ori-prototype/catalog.ts` |
| **Game Loop & Stages** | `src/ori-prototype/game.ts`, `src/ori-prototype/levels.ts` |
| **Tests** | `node --test src/ori-prototype/*.test.ts` |

---

## 3. World Structure & Core Loop
*Domain terms follow [docs/ori/GLOSSARY.md](./docs/ori/GLOSSARY.md).*

1. **Hub (Safe Sanctuary)**:
   - **Math Shrine**: Earn **Coins** via timed math streaks + Quick Time Event (QTE) redemption.
   - **Shopkeeper**: Spend **Coins** on deterministic stat and **Skill** upgrades.
   - **White Tree**: Spend **Coins** on randomized gacha pulls for **Weapons** and **Skills**.
   - **Stage Portals**: Enter **Stage 1** anytime; **Stage 2** unlocks after clearing Stage 1.
2. **Stage 1 (Traversal & Combat)**: Side-scrolling platformer with patrolling enemies, hovering ranged wisps, thorn hazards, and moving platforms leading to the exit gate.
3. **Stage 2 (Mini-Boss Arena)**: Enclosed arena featuring the 2-phase *Corruption Guardian* Mini-Boss. Defeating it completes the run.

---

## 4. Math Shrine & QTE System (`src/ori-prototype/mathShrine.ts`, `shrineFlow.ts`)
- **Topics**: Probability, Permutation, and Combination problems across 3 progressive tiers.
- **Timer**: `30s` per question.
- **Tier Payouts**: Tier 1 (`15 Coins`) → Tier 2 (`25 Coins`) → Tier 3 (`40 Coins`).
- **QTE Redemption**: Completing a 3-tier streak triggers a 3-step timing bar QTE (`Space` or Click in the green zone). Hitting all 3 steps awards 100% of pending **Coins**; missing awards `65%` (`QTE_MISS_PAYOUT_RATIO = 0.65`).

---

## 5. Movement & Combat Loadout (`src/ori-prototype/catalog.ts`)
- **Movement**: Run, Jump, Double Jump, Wall-Slide, Wall-Jump, and Dash (with invulnerability frames).
- **1 Weapon Slot**:
  - *Spirit Edge* (starter): Fast 3-hit melee slash arc (`18` base dmg, `0.24s` cd).
  - *Spirit Arc*: Piercing ranged spirit arrows (`16` base dmg, `0.34s` cd).
  - *Spirit Smash*: Heavy ground slam shockwave (`34` base dmg, `0.56s` cd).
- **2 Active Skill Slots** (`Q` and `R`):
  - *Light Burst* (starter): Explosive AoE blast (`4.5s` cd).
  - *Regenerate*: Restores HP (`7.0s` cd).
  - *Spirit Star*: Boomerang projectile (`4.0s` cd).
  - *Dash Shockwave*: Damaging pulse that also triggers on Dash (`3.5s` cd).

---

## 6. Economy: Shopkeeper vs. White Tree
- **Shopkeeper (Deterministic)**: Upgrade Max HP (`+20`), Attack Bonus (`+5`), Dash Cooldown (`-0.10s`, min `0.35s`), and unlocked **Skill** levels.
- **White Tree (Gacha)**: `120 Coins` per pull from the full **Weapon** & **Skill** pool; duplicate pulls refund `20 Coins`.

---

## 7. Key Project Files
- `package.json` — Scripts (`dev`, `dev:ori`, `build`, `preview`, `test`).
- `ori.html` — Game canvas, HUD, and modal UI.
- `src/ori-prototype/*` — Core game loop, levels, Math Shrine, catalog, audio, and unit tests.
- `ORI_PROTOTYPE_PLAN.md` — Original prototype design plan.
