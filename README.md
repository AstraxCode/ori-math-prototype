# 2D Ori Math

A 2D action-platformer prototype built with **Vite + TypeScript** where solving probability, permutation, and combination streaks at the **Math Shrine** powers your upgrades and gacha pulls.

For full design details, see [PDD.md](./PDD.md) (English) or [PDD.id.md](./PDD.id.md) (Indonesian).

---

## How to Run on Localhost (npm)

### Prerequisites
- [Node.js](https://nodejs.org/) (v18+ recommended) and `npm`

### 1. Install Dependencies
```bash
npm install
```

### 2. Start the Localhost Dev Server
- **Launch 2D Ori Math directly:**
  ```bash
  npm run dev:ori
  ```
- **Or start Vite manually and open `/ori.html`:**
  ```bash
  npm run dev
  ```
  Then open `http://localhost:5173/ori.html` in your browser.

### Other Useful Commands
- `npm test` — Run unit tests (`src/ori-prototype/*.test.ts`)
- `npm run build` — Type-check with TypeScript and build production bundle into `dist/`
- `npm run preview` — Preview the production `dist/` build locally

---

## Guide to Play (`http://localhost:5173/ori.html`)

### Objective
1. In the **Hub**, visit the **Math Shrine** to solve a 3-tier timed math streak (probability, permutations, combinations) and complete the **Quick Time Event (QTE)** bar to earn **Coins**.
2. Spend Coins at the **Shopkeeper** (stat & skill upgrades) or the **White Tree** (120 Coins per gacha pull for new Weapons & Skills).
3. Enter **Stage 1** and reach the exit gate to unlock **Stage 2**.
4. Defeat the **Corruption Guardian** Mini-Boss in **Stage 2** to win.

### Controls
| Action | Input |
| :--- | :--- |
| Move Left / Right | `A` / `D` or `←` / `→` |
| Jump / Double Jump / Wall-Jump | `Space` or `W` or `↑` |
| Dash (with i-frames) | `Shift` or `K` |
| Primary Attack | `J`, `Z`, or Left Mouse Click |
| Active Skills (Slot 1 / Slot 2) | `Q` / `R` |
| Interact (Shrine, Shop, Tree, Portals) | `E` or `F` |
| Open Loadout | `Tab` |
| Math Shrine Answers | `1` `2` `3` `4` or Mouse Click |
| Math Shrine QTE Strike | `Space` or Mouse Click |
| Close Modal | `Esc` |
