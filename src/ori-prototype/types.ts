// THROW-AWAY PROTOTYPE: 2D Ori Algebra domain types & state definitions

export type ZoneId = 'hub' | 'stage1' | 'stage2';

export type WeaponId = 'spirit_edge' | 'spirit_arc' | 'spirit_smash';

export type SkillId = 'light_burst' | 'regenerate' | 'spirit_star' | 'dash_shockwave';

export interface WeaponDef {
  id: WeaponId;
  name: string;
  description: string;
  baseDamage: number;
  cooldown: number;
  color: string;
}

export interface SkillDef {
  id: SkillId;
  name: string;
  description: string;
  cooldown: number;
  color: string;
}

export interface PlayerProgress {
  coins: number;
  streak: number;
  bestStreak: number;
  maxHp: number;
  hp: number;
  attackBonus: number;
  dashCooldown: number;
  hpUpgradeCount: number;
  atkUpgradeCount: number;
  dashUpgradeCount: number;
  equippedWeapon: WeaponId;
  unlockedWeapons: WeaponId[];
  equippedSkills: [SkillId | null, SkillId | null];
  unlockedSkills: SkillId[];
  skillLevels: Record<SkillId, number>;
  stage1Cleared: boolean;
  stage2Cleared: boolean;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Platform extends Rect {
  moving?: {
    axis: 'x' | 'y';
    range: number;
    speed: number;
    originX: number;
    originY: number;
    phase: number;
    dx: number;
    dy: number;
  };
}

export interface Hazard extends Rect {
  damage: number;
}

export type InteractableKind = 'shrine' | 'shopkeeper' | 'white_tree' | 'portal_stage1' | 'portal_stage2' | 'goal_gate' | 'portal_hub';

export interface Interactable {
  id: string;
  kind: InteractableKind;
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  sublabel: string;
  color: string;
}

export type EnemyKind = 'crawler' | 'wisp' | 'boss';

export interface Enemy {
  id: string;
  kind: EnemyKind;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  facing: 1 | -1;
  patrolMinX: number;
  patrolMaxX: number;
  shootTimer: number;
  hurtFlash: number;
  // Boss-specific state
  bossPhase?: 1 | 2;
  bossState?: 'idle' | 'telegraph_charge' | 'charging' | 'telegraph_slam' | 'slamming' | 'recover';
  bossTimer?: number;
  orbTimer?: number;
}

export interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  fromPlayer: boolean;
  color: string;
  life: number;
  maxLife: number;
  pierce?: boolean;
  boomerang?: boolean;
  hitIds?: Set<string>;
}

export interface HealWisp {
  x: number;
  y: number;
  vy: number;
  heal: number;
  life: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity?: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}
