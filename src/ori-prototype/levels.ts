// THROW-AWAY PROTOTYPE: Hub, Stage 1, and Stage 2 level layouts

import { Enemy, Hazard, Interactable, Platform, ZoneId } from './types';

export interface LevelData {
  id: ZoneId;
  name: string;
  width: number;
  height: number;
  spawnX: number;
  spawnY: number;
  platforms: Platform[];
  hazards: Hazard[];
  interactables: Interactable[];
  enemies: Enemy[];
  bgColorTop: string;
  bgColorBottom: string;
}

function makeMovingPlatform(
  x: number,
  y: number,
  w: number,
  h: number,
  axis: 'x' | 'y',
  range: number,
  speed: number,
  phase = 0
): Platform {
  return {
    x,
    y,
    w,
    h,
    moving: {
      axis,
      range,
      speed,
      originX: x,
      originY: y,
      phase,
      dx: 0,
      dy: 0,
    },
  };
}

export function buildLevel(zone: ZoneId, stage1Cleared: boolean): LevelData {
  if (zone === 'hub') {
    return {
      id: 'hub',
      name: 'Hub — Spirit Sanctuary',
      width: 1700,
      height: 720,
      spawnX: 200,
      spawnY: 500,
      bgColorTop: '#071422',
      bgColorBottom: '#0f293a',
      platforms: [
        // Main sanctuary floor
        { x: 0, y: 580, w: 1700, h: 140 },
        // Left wall & right wall
        { x: 0, y: 0, w: 32, h: 720 },
        { x: 1668, y: 0, w: 32, h: 720 },
        // Elevated practice ledges
        { x: 120, y: 450, w: 150, h: 20 },
        { x: 480, y: 430, w: 160, h: 20 },
        { x: 930, y: 420, w: 170, h: 20 },
        // Wall-jump pillar near portals
        { x: 1240, y: 310, w: 32, h: 270 },
        { x: 1120, y: 360, w: 120, h: 20 },
      ],
      hazards: [],
      interactables: [
        {
          id: 'shrine',
          kind: 'shrine',
          x: 330,
          y: 480,
          w: 76,
          h: 100,
          label: 'Math Shrine',
          sublabel: '[E] Solve math streaks for Coins',
          color: '#38bdf8',
        },
        {
          id: 'shopkeeper',
          kind: 'shopkeeper',
          x: 680,
          y: 496,
          w: 64,
          h: 84,
          label: 'Shopkeeper',
          sublabel: '[E] Upgrade Stats & Skills',
          color: '#fbbf24',
        },
        {
          id: 'white_tree',
          kind: 'white_tree',
          x: 840,
          y: 410,
          w: 96,
          h: 170,
          label: 'White Tree',
          sublabel: '[E] Gacha Pull (120 Coins)',
          color: '#f8fafc',
        },
        {
          id: 'portal_stage1',
          kind: 'portal_stage1',
          x: 1360,
          y: 470,
          w: 72,
          h: 110,
          label: 'Stage 1 Portal',
          sublabel: '[E] Enter Stage 1',
          color: '#34d399',
        },
        {
          id: 'portal_stage2',
          kind: 'portal_stage2',
          x: 1510,
          y: 470,
          w: 72,
          h: 110,
          label: 'Stage 2 Portal',
          sublabel: stage1Cleared ? '[E] Enter Mini-Boss' : 'Locked — Clear Stage 1',
          color: stage1Cleared ? '#c084fc' : '#64748b',
        },
      ],
      enemies: [],
    };
  }

  if (zone === 'stage1') {
    return {
      id: 'stage1',
      name: 'Stage 1 — Whispering Ruins',
      width: 3400,
      height: 760,
      spawnX: 110,
      spawnY: 500,
      bgColorTop: '#08181b',
      bgColorBottom: '#13312d',
      platforms: [
        // Boundaries
        { x: 0, y: 0, w: 32, h: 760 },
        { x: 3368, y: 0, w: 32, h: 760 },
        // Starting terrace
        { x: 0, y: 580, w: 540, h: 180 },
        // Elevated step + gap
        { x: 630, y: 520, w: 280, h: 24 },
        // Moving horizontal platform over thorn pit
        makeMovingPlatform(1020, 500, 140, 22, 'x', 130, 1.5, 0),
        // Midground plateau
        { x: 1320, y: 540, w: 540, h: 220 },
        { x: 1470, y: 410, w: 220, h: 22 },
        // Wall-jump shaft
        { x: 1980, y: 240, w: 34, h: 340 },
        { x: 2130, y: 200, w: 34, h: 380 },
        { x: 1860, y: 560, w: 120, h: 200 },
        // Upper bridge after wall-jump
        { x: 2130, y: 260, w: 280, h: 24 },
        // Moving vertical platform
        makeMovingPlatform(2500, 380, 130, 22, 'y', 110, 1.8, 1.2),
        // Final combat stretch
        { x: 2720, y: 520, w: 680, h: 240 },
        { x: 2880, y: 390, w: 180, h: 22 },
      ],
      hazards: [
        // Thorn pit under moving platform 1
        { x: 540, y: 710, w: 780, h: 50, damage: 22 },
        // Thorn strip on midground plateau
        { x: 1540, y: 522, w: 90, h: 18, damage: 15 },
        // Pit under vertical shaft / second moving platform
        { x: 1980, y: 710, w: 740, h: 50, damage: 22 },
      ],
      interactables: [
        {
          id: 'portal_hub_s1',
          kind: 'portal_hub',
          x: 42,
          y: 475,
          w: 62,
          h: 105,
          label: 'Return to Hub',
          sublabel: '[E] Back to Sanctuary',
          color: '#38bdf8',
        },
        {
          id: 'goal_gate',
          kind: 'goal_gate',
          x: 3250,
          y: 400,
          w: 82,
          h: 120,
          label: 'Stage 1 Goal Gate',
          sublabel: '[E] Clear Stage 1',
          color: '#34d399',
        },
      ],
      enemies: [
        {
          id: 'c1',
          kind: 'crawler',
          x: 740,
          y: 484,
          w: 36,
          h: 36,
          vx: 85,
          vy: 0,
          hp: 40,
          maxHp: 40,
          facing: 1,
          patrolMinX: 640,
          patrolMaxX: 870,
          shootTimer: 0,
          hurtFlash: 0,
        },
        {
          id: 'w1',
          kind: 'wisp',
          x: 1120,
          y: 340,
          w: 34,
          h: 34,
          vx: 50,
          vy: 0,
          hp: 34,
          maxHp: 34,
          facing: -1,
          patrolMinX: 1000,
          patrolMaxX: 1240,
          shootTimer: 1.5,
          hurtFlash: 0,
        },
        {
          id: 'c2',
          kind: 'crawler',
          x: 1700,
          y: 504,
          w: 36,
          h: 36,
          vx: -95,
          vy: 0,
          hp: 45,
          maxHp: 45,
          facing: -1,
          patrolMinX: 1645,
          patrolMaxX: 1820,
          shootTimer: 0,
          hurtFlash: 0,
        },
        {
          id: 'w2',
          kind: 'wisp',
          x: 2260,
          y: 160,
          w: 34,
          h: 34,
          vx: 65,
          vy: 0,
          hp: 38,
          maxHp: 38,
          facing: -1,
          patrolMinX: 2150,
          patrolMaxX: 2380,
          shootTimer: 1.2,
          hurtFlash: 0,
        },
        {
          id: 'c3',
          kind: 'crawler',
          x: 2920,
          y: 484,
          w: 38,
          h: 36,
          vx: 105,
          vy: 0,
          hp: 55,
          maxHp: 55,
          facing: 1,
          patrolMinX: 2740,
          patrolMaxX: 3180,
          shootTimer: 0,
          hurtFlash: 0,
        },
        {
          id: 'w3',
          kind: 'wisp',
          x: 2980,
          y: 290,
          w: 34,
          h: 34,
          vx: -70,
          vy: 0,
          hp: 42,
          maxHp: 42,
          facing: -1,
          patrolMinX: 2800,
          patrolMaxX: 3180,
          shootTimer: 1.0,
          hurtFlash: 0,
        },
      ],
    };
  }

  // Stage 2: Mini-Boss Arena
  return {
    id: 'stage2',
    name: 'Stage 2 — Corruption Sanctum',
    width: 1280,
    height: 720,
    spawnX: 140,
    spawnY: 500,
    bgColorTop: '#160921',
    bgColorBottom: '#2d1138',
    platforms: [
      { x: 0, y: 580, w: 1280, h: 140 },
      { x: 0, y: 0, w: 32, h: 720 },
      { x: 1248, y: 0, w: 32, h: 720 },
      // Arena dodging platforms
      { x: 160, y: 430, w: 190, h: 20 },
      { x: 545, y: 350, w: 190, h: 20 },
      { x: 930, y: 430, w: 190, h: 20 },
    ],
    hazards: [],
    interactables: [
      {
        id: 'portal_hub_s2',
        kind: 'portal_hub',
        x: 42,
        y: 475,
        w: 62,
        h: 105,
        label: 'Retreat to Hub',
        sublabel: '[E] Back to Sanctuary',
        color: '#38bdf8',
      },
    ],
    enemies: [
      {
        id: 'boss_guardian',
        kind: 'boss',
        x: 960,
        y: 484,
        w: 84,
        h: 96,
        vx: 0,
        vy: 0,
        hp: 320,
        maxHp: 320,
        facing: -1,
        patrolMinX: 60,
        patrolMaxX: 1140,
        shootTimer: 0,
        hurtFlash: 0,
        bossPhase: 1,
        bossState: 'idle',
        bossTimer: 1.2,
        orbTimer: 1.8,
      },
    ],
  };
}
