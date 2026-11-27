# Prototype Plan: 3D Granny Algebra

## 1. Tech Stack & Setup
- **Stack**: Vite + TypeScript + Three.js + PointerLockControls.
- **Audio**: Web Audio API (synthesized footsteps, creaks, heartbeat, Granny alert noise — zero external asset friction).
- **Renderer**: Low-poly stylized geometry, point lights, and ambient darkness to emulate the classic *Granny* horror atmosphere.

## 2. Level Layout
- **Bedroom**: Starting point with bed, dresser, and door leading to hallway.
- **Hallway**: L-shaped corridor connecting bedroom, locked cabinet, and locked exit door.
- **Patrol Nodes**: Waypoints Granny moves between when player is not detected.

## 3. Algebra Lock System
- **Generator**: Dynamically generates linear equations of type $ax + b = c$ ($a, b, c \in \mathbb{Z}$, integer solution for $x$).
- **HUD**: Non-blocking floating overlay during interaction. 4 choices mapped to keys `[1, 2, 3, 4]` or mouse clicks.
- **Real-Time Penalty**:
  - The game world runs in real-time while HUD is open.
  - Submitting a wrong answer triggers a **Noise** event (visual ping + audio alert), routing Granny directly to the player's coordinate.

## 4. Granny AI State Machine
- **Patrol**: Wanders slowly between waypoints.
- **Investigate**: Listens for **Noise**. When an Algebra Lock error occurs, Granny routes to the source coordinate.
- **Chase**: Direct line-of-sight chase at increased speed when player enters view frustum.
- **Catch**: If Granny reaches player coordinate $\rightarrow$ jumpscare screen + restart.

## 5. Win / Lose Progression
1. **Spawn**: Player wakes up in the bedroom.
2. **Retrieve Key**: Sneak to hallway cabinet $\rightarrow$ solve Algebra Lock 1 $\rightarrow$ collect **Master Key**.
3. **Escape**: Reach Exit Door $\rightarrow$ insert key + solve Algebra Lock 2 $\rightarrow$ Escape (Win screen).
4. **Game Over**: Granny catches player before escaping.
