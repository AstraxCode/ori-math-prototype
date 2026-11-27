// THROW-AWAY PROTOTYPE: 3D Granny Algebra entry point
// Validates real-time Algebra Lock + Granny AI Noise/Chase loop

import * as THREE from 'three';
import { PointerLockControls } from 'three/examples/jsm/controls/PointerLockControls.js';
import { generateAlgebraProblem, type AlgebraProblem } from './prototype/algebra';
import { soundEngine } from './prototype/audio';
import { GrannyAI } from './prototype/grannyAI';
import { buildLevel, type AABB, type Interactable } from './prototype/level';

// Scene & Renderer
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x060609);
scene.fog = new THREE.FogExp2(0x060609, 0.11);

const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.1, 50);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
document.body.appendChild(renderer.domElement);

// Player Flashlight
const flashlight = new THREE.SpotLight(0xfff4dd, 2.8, 16, Math.PI / 5, 0.45, 1.2);
flashlight.position.set(0, 0, 0);
flashlight.target.position.set(0, 0, -1);
camera.add(flashlight);
camera.add(flashlight.target);
scene.add(camera);

// Build Level & Granny
const level = buildLevel(scene);
const granny = new GrannyAI(level.grannyStart, scene);

// Controls
const controls = new PointerLockControls(camera, document.body);

// Game State
type GamePhase = 'start' | 'playing' | 'caught' | 'win';
let phase: GamePhase = 'start';
let hasMasterKey = false;
let lock1Solved = false;
let lock2Solved = false;
let activeLockTarget: 'cabinet' | 'exitDoor' | null = null;
let currentProblem: AlgebraProblem | null = null;
let lastNoiseLabel = 'None';
let noiseBannerTimeout: number | undefined;
let footstepTimer = 0;
let heartbeatTimer = 0;
let cabinetOpenProgress = 0;

// Input state
const keys: Record<string, boolean> = {};

// DOM Elements
const startScreen = document.getElementById('start-screen')!;
const caughtScreen = document.getElementById('caught-screen')!;
const winScreen = document.getElementById('win-screen')!;
const startBtn = document.getElementById('start-btn')!;
const restartCaughtBtn = document.getElementById('restart-caught-btn')!;
const restartWinBtn = document.getElementById('restart-win-btn')!;

const objectiveEl = document.getElementById('objective-text')!;
const interactPrompt = document.getElementById('interact-prompt')!;
const noiseBanner = document.getElementById('noise-banner')!;

const algebraHud = document.getElementById('algebra-hud')!;
const algebraTitle = document.getElementById('algebra-lock-title')!;
const algebraEquation = document.getElementById('algebra-equation')!;
const algebraFeedback = document.getElementById('algebra-feedback')!;
const choiceButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('.choice-btn'));

const stGranny = document.getElementById('st-granny')!;
const stDist = document.getElementById('st-dist')!;
const stKey = document.getElementById('st-key')!;
const stLock1 = document.getElementById('st-lock1')!;
const stLock2 = document.getElementById('st-lock2')!;
const stNoise = document.getElementById('st-noise')!;

function resetGame(): void {
  hasMasterKey = false;
  lock1Solved = false;
  lock2Solved = false;
  activeLockTarget = null;
  currentProblem = null;
  lastNoiseLabel = 'None';
  cabinetOpenProgress = 0;

  camera.position.copy(level.playerStart);
  camera.rotation.set(0, -Math.PI * 0.15, 0);
  granny.reset(level.grannyStart);

  level.cabinetDoor.rotation.y = 0;
  level.keyMesh.visible = true;
  level.exitDoorLight.color.setHex(0xff2222);

  algebraHud.style.display = 'none';
  noiseBanner.style.display = 'none';
  caughtScreen.style.display = 'none';
  winScreen.style.display = 'none';
  objectiveEl.textContent =
    'Objective: Sneak into the hallway, unlock the Cabinet (Algebra Lock 1) to get the Master Key.';

  phase = 'playing';
  soundEngine.unlock();
  controls.lock();
  updateStateMonitor(0);
}

startBtn.addEventListener('click', () => {
  startScreen.style.display = 'none';
  resetGame();
});
restartCaughtBtn.addEventListener('click', resetGame);
restartWinBtn.addEventListener('click', resetGame);

// Re-lock pointer if user clicks canvas during gameplay
renderer.domElement.addEventListener('click', () => {
  if (phase === 'playing' && !controls.isLocked) {
    soundEngine.unlock();
    controls.lock();
  }
});

// Algebra Lock Helpers
function openAlgebraLock(target: 'cabinet' | 'exitDoor'): void {
  activeLockTarget = target;
  const lockNum = target === 'cabinet' ? 1 : 2;
  currentProblem = generateAlgebraProblem(lockNum);

  algebraTitle.textContent =
    target === 'cabinet' ? 'ALGEBRA LOCK 1 — CABINET' : 'ALGEBRA LOCK 2 — EXIT DOOR';
  algebraEquation.textContent = currentProblem.equation;
  algebraFeedback.textContent = '';

  choiceButtons.forEach((btn, i) => {
    const labelSpan = btn.querySelector('span:last-child')!;
    labelSpan.textContent = `x = ${currentProblem!.choices[i]}`;
  });

  algebraHud.style.display = 'block';
  soundEngine.playCreak();
}

function closeAlgebraLock(): void {
  activeLockTarget = null;
  currentProblem = null;
  algebraHud.style.display = 'none';
}

function submitAlgebraChoice(choiceIdx: number): void {
  if (!activeLockTarget || !currentProblem || phase !== 'playing') return;
  const chosen = currentProblem.choices[choiceIdx];
  if (chosen === undefined) return;

  if (chosen === currentProblem.answer) {
    soundEngine.playUnlockChime();
    if (activeLockTarget === 'cabinet') {
      lock1Solved = true;
      hasMasterKey = true;
      level.keyMesh.visible = false;
      objectiveEl.textContent =
        'Objective: Master Key acquired! Reach the Exit Door at the far east end of the hallway.';
    } else if (activeLockTarget === 'exitDoor') {
      lock2Solved = true;
      level.exitDoorLight.color.setHex(0x22c55e);
      phase = 'win';
      controls.unlock();
      winScreen.style.display = 'flex';
    }
    closeAlgebraLock();
  } else {
    // Wrong answer -> Noise event!
    soundEngine.playNoiseAlert();
    granny.triggerNoise(camera.position);
    lastNoiseLabel = `(${camera.position.x.toFixed(1)}, ${camera.position.z.toFixed(1)})`;

    noiseBanner.style.display = 'block';
    window.clearTimeout(noiseBannerTimeout);
    noiseBannerTimeout = window.setTimeout(() => {
      noiseBanner.style.display = 'none';
    }, 2200);

    // Regenerate equation so player cannot brute-force 1-2-3-4
    const lockNum = activeLockTarget === 'cabinet' ? 1 : 2;
    currentProblem = generateAlgebraProblem(lockNum);
    algebraEquation.textContent = currentProblem.equation;
    choiceButtons.forEach((btn, i) => {
      btn.querySelector('span:last-child')!.textContent = `x = ${currentProblem!.choices[i]}`;
    });
    algebraFeedback.style.color = '#f87171';
    algebraFeedback.textContent = 'Wrong! Noise emitted — Granny heard you!';
  }
}

choiceButtons.forEach((btn) => {
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const idx = Number(btn.dataset.idx);
    submitAlgebraChoice(idx);
  });
});

// Keyboard Listeners
window.addEventListener('keydown', (e) => {
  keys[e.code] = true;

  if (phase !== 'playing') return;

  if (e.code === 'KeyE') {
    if (activeLockTarget) {
      closeAlgebraLock();
      return;
    }
    const target = findNearbyInteractable();
    if (!target) return;

    if (target.id === 'cabinet' && !lock1Solved) {
      openAlgebraLock('cabinet');
    } else if (target.id === 'exitDoor' && !lock2Solved) {
      if (!hasMasterKey) {
        soundEngine.playCreak();
        interactPrompt.textContent = 'Locked! You need the Master Key from the Cabinet first.';
      } else {
        openAlgebraLock('exitDoor');
      }
    }
  }

  if (activeLockTarget) {
    if (e.code === 'Digit1') submitAlgebraChoice(0);
    if (e.code === 'Digit2') submitAlgebraChoice(1);
    if (e.code === 'Digit3') submitAlgebraChoice(2);
    if (e.code === 'Digit4') submitAlgebraChoice(3);
  }
});

window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Collision & Interaction Helpers
function collidesWithLevel(x: number, z: number, radius = 0.36): boolean {
  for (const box of level.colliders as AABB[]) {
    const closestX = Math.max(box.minX, Math.min(x, box.maxX));
    const closestZ = Math.max(box.minZ, Math.min(z, box.maxZ));
    const dx = x - closestX;
    const dz = z - closestZ;
    if (dx * dx + dz * dz < radius * radius) {
      return true;
    }
  }
  return false;
}

function findNearbyInteractable(): Interactable | null {
  const camDir = new THREE.Vector3();
  camera.getWorldDirection(camDir);

  let best: Interactable | null = null;
  let bestDist = 2.9;

  for (const item of level.interactables) {
    const toItem = new THREE.Vector3().subVectors(item.position, camera.position);
    const dist = toItem.length();
    if (dist < bestDist) {
      toItem.normalize();
      if (camDir.dot(toItem) > 0.35) {
        best = item;
        bestDist = dist;
      }
    }
  }
  return best;
}

function updateStateMonitor(distToGranny: number): void {
  stGranny.textContent = granny.state;
  stGranny.className = `state-pill state-${granny.state}`;
  stDist.textContent = distToGranny.toFixed(1);
  stKey.textContent = hasMasterKey ? 'Yes' : 'No';
  stLock1.textContent = lock1Solved ? 'Unlocked' : 'Locked';
  stLock2.textContent = lock2Solved ? 'Unlocked' : 'Locked';
  stNoise.textContent = lastNoiseLabel;
}

// Main Loop
let prevTime = performance.now();

function animate(now: number): void {
  requestAnimationFrame(animate);
  const dt = Math.min((now - prevTime) / 1000, 0.05);
  prevTime = now;

  if (phase === 'playing') {
    // Player Movement (runs even while Algebra HUD is open!)
    const forward = new THREE.Vector3();
    camera.getWorldDirection(forward);
    forward.y = 0;
    forward.normalize();

    const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
    const move = new THREE.Vector3();

    if (keys['KeyW'] || keys['ArrowUp']) move.add(forward);
    if (keys['KeyS'] || keys['ArrowDown']) move.sub(forward);
    if (keys['KeyD'] || keys['ArrowRight']) move.add(right);
    if (keys['KeyA'] || keys['ArrowLeft']) move.sub(right);

    const speed = 4.35;
    if (move.lengthSq() > 0) {
      move.normalize().multiplyScalar(speed * dt);
      const nextX = camera.position.x + move.x;
      if (!collidesWithLevel(nextX, camera.position.z)) {
        camera.position.x = nextX;
      }
      const nextZ = camera.position.z + move.z;
      if (!collidesWithLevel(camera.position.x, nextZ)) {
        camera.position.z = nextZ;
      }

      footstepTimer -= dt;
      if (footstepTimer <= 0) {
        soundEngine.playFootstep();
        footstepTimer = 0.42;
      }
    }

    // Close Algebra Lock if player backs away
    if (activeLockTarget) {
      const targetObj = level.interactables.find((i) => i.id === activeLockTarget);
      if (targetObj && targetObj.position.distanceTo(camera.position) > 3.5) {
        closeAlgebraLock();
      }
    }

    // Interaction prompt
    const nearby = findNearbyInteractable();
    if (nearby && !activeLockTarget) {
      if (nearby.id === 'cabinet' && !lock1Solved) {
        interactPrompt.textContent = '[E] Solve Algebra Lock 1 (Cabinet)';
        interactPrompt.style.display = 'block';
      } else if (nearby.id === 'exitDoor' && !lock2Solved) {
        interactPrompt.textContent = hasMasterKey
          ? '[E] Solve Algebra Lock 2 (Exit Door)'
          : 'Exit Door Locked — Find Master Key in Hallway Cabinet';
        interactPrompt.style.display = 'block';
      } else {
        interactPrompt.style.display = 'none';
      }
    } else {
      interactPrompt.style.display = 'none';
    }

    // Cabinet door swing animation
    if (lock1Solved && cabinetOpenProgress < 1) {
      cabinetOpenProgress = Math.min(1, cabinetOpenProgress + dt * 2.5);
      level.cabinetDoor.rotation.y = -cabinetOpenProgress * (Math.PI * 0.65);
    }

    // Spin key mesh gently
    if (level.keyMesh.visible) {
      level.keyMesh.rotation.y += dt * 1.8;
    }

    // Update Granny AI
    granny.update(dt, camera.position, level.wallMeshes);

    const distToGranny = new THREE.Vector2(
      granny.mesh.position.x - camera.position.x,
      granny.mesh.position.z - camera.position.z
    ).length();

    // Heartbeat when Granny is close or chasing
    if (distToGranny < 9.5 || granny.state === 'Chase') {
      heartbeatTimer -= dt;
      if (heartbeatTimer <= 0) {
        const intensity = Math.max(0.15, 1 - distToGranny / 10);
        soundEngine.playHeartbeat(intensity);
        heartbeatTimer = Math.max(0.38, 1.05 - intensity * 0.65);
      }
    }

    if (granny.state === 'Catch') {
      phase = 'caught';
      closeAlgebraLock();
      controls.unlock();
      soundEngine.playJumpscare();
      caughtScreen.style.display = 'flex';
    }

    updateStateMonitor(distToGranny);
  }

  renderer.render(scene, camera);
}

requestAnimationFrame(animate);
