# Prototype Plan: 2D Ori Algebra

A 2D action-platformer prototype inspired by *Ori and the Will of the Wisps*, where basic algebra grinding fuels skill upgrades and weapon/skill gacha progression across a two-stage run.

## 1. Tech Stack & Setup
- **Stack**: TypeScript + Vite + HTML5 Canvas 2D (60 FPS fixed-timestep physics/collision loop).
- **Visuals**: Stylized 2D procedural Canvas art (glowing spirit silhouettes, parallax backgrounds, particle trails, hit-stop/screen-shake feedback) — zero external asset friction.
- **Audio**: Web Audio API synthesized SFX (jump, dash, blade slash, gacha chime, coin earn, wrong-answer buzz).
- **Workspace Isolation**: Separate from the 3D Granny prototype; documented under `ORI_PROTOTYPE_PLAN.md` and [`docs/ori/GLOSSARY.md`](./docs/ori/GLOSSARY.md).

## 2. World Structure & Loop
1. **Hub (Safe Zone)**:
   - **Algebra Shrine**: Grind linear algebra questions to earn **Coins** (streak multiplier rewards consecutive correct answers).
   - **Shopkeeper**: Spend Coins on deterministic upgrades for unlocked **Skills** and base stats (Max HP, Attack Power, Dash Cooldown).
   - **White Tree** *(next to Shopkeeper)*: Spend Coins on randomized **Gacha Pulls** for **Weapons** and **Skills** (duplicate pulls convert into bonus Coins or upgrade shards).
   - **Stage Portals**: Enter **Stage 1** anytime; **Stage 2** unlocks upon clearing Stage 1.
2. **Stage 1 (Normal Stage)**:
   - Side-scrolling platformer path with normal enemies, hazards (thorns/spikes, collapsing/moving platforms), and a goal gate at the end.
3. **Stage 2 (Mini-Boss Stage)**:
   - Enclosed arena featuring a multi-phase **Mini-Boss** encounter. Defeating the Mini-Boss completes the prototype run.

## 3. Algebra Shrine System
- **Equation Generator**: Dynamically generates integer-solution linear equations across 3 tiers:
  - Tier 1: $x + b = c$ or $x - b = c$
  - Tier 2: $ax = c$
  - Tier 3: $ax + b = c$ ($a, b, c \in \mathbb{Z}$, integer $x$)
- **Input UI**: Overlay card with **4 multiple-choice buttons**:
  - **Keyboard**: Keys `1`, `2`, `3`, `4`
  - **Cursor**: Direct mouse click on any choice button
- **Rewards**: Base Coin payout per correct answer + streak bonus; wrong answer resets streak (no HP penalty in the Hub).

## 4. Ori-Inspired 2D Movement & Combat
- **Movement Kit**:
  - Run (A/D or Arrow keys)
  - Jump + Double Jump (Space / W / Up)
  - Dash (Shift / K) with brief invulnerability frames
  - Wall-Slide & Wall-Jump
- **Loadout**:
  - **1 Weapon Slot** (e.g., *Spirit Edge* melee combo, *Spirit Arc* ranged bow, *Spirit Hammer* heavy slam)
  - **2 Active Skill Slots** (e.g., *Light Burst* AoE, *Regenerate* heal, *Spirit Star* boomerang)
- **Stage 1 & 2 Flow**:
  - Enemies drop minor heal wisps; Coins come strictly from the **Algebra Shrine** (and optional duplicate gacha refunds) so algebra remains the core progression driver.

## 5. Shopkeeper vs. White Tree Economy
| Location | Currency | Function |
| :--- | :--- | :--- |
| **Algebra Shrine** | +Coins | 10 Coins per correct answer (+5 streak bonus, max +20 bonus) |
| **Shopkeeper** | Coins | Deterministic upgrades (30–80 Coins): level up owned Skills, boost Max HP / Damage |
| **White Tree** | Coins | Random Gacha pull (50 Coins/pull) for new Weapons & Skills (duplicates refund 20 Coins) |

## 6. Starter Loadout & White Tree Gacha Pool
- **Starter**: *Spirit Edge* (melee) + 1 starter Skill (*Light Burst*).
- **Weapons (3)**: *Spirit Edge* (fast melee combo), *Spirit Arc* (ranged light bow), *Spirit Smash* (heavy ground slam).
- **Skills (4)**: *Light Burst* (AoE blast), *Regenerate* (heal), *Spirit Star* (boomerang projectile), *Dash Shockwave* (damage on dash).

## 7. Stage Specifications
- **Stage 1 (Normal)**:
  - **Enemies**: Ground Crawler (patrols platforms, contact damage) + Flying Wisp (hovers and fires slow projectiles).
  - **Obstacles**: Thorn hazards (instant knockback + damage) and moving platforms over gaps.
  - **Goal**: Reach the end gate to unlock Stage 2.
- **Stage 2 (Mini-Boss)**:
  - **Boss**: 2-phase *Corruption Guardian* (Phase 1: dash charge + shockwave slam; Phase 2 at <= 50% HP: faster attacks + falling corruption orbs).
  - **Goal**: Defeat the Mini-Boss to win the prototype run.
