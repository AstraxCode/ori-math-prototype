// THROW-AWAY PROTOTYPE: Weapon, Skill, Shopkeeper, and White Tree gacha catalog

import type { PlayerProgress, SkillDef, SkillId, WeaponDef, WeaponId } from './types.ts';

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  spirit_edge: {
    id: 'spirit_edge',
    name: 'Spirit Edge',
    description: 'Fast 3-hit melee slash arc.',
    baseDamage: 18,
    cooldown: 0.24,
    color: '#7dd3fc',
  },
  spirit_arc: {
    id: 'spirit_arc',
    name: 'Spirit Arc',
    description: 'Ranged light bow firing piercing spirit arrows.',
    baseDamage: 16,
    cooldown: 0.34,
    color: '#a7f3d0',
  },
  spirit_smash: {
    id: 'spirit_smash',
    name: 'Spirit Smash',
    description: 'Heavy ground slam with wide shockwave.',
    baseDamage: 34,
    cooldown: 0.56,
    color: '#fde68a',
  },
};

export const SKILLS: Record<SkillId, SkillDef> = {
  light_burst: {
    id: 'light_burst',
    name: 'Light Burst',
    description: 'Explosive AoE spirit blast around you.',
    cooldown: 4.5,
    color: '#bae6fd',
  },
  regenerate: {
    id: 'regenerate',
    name: 'Regenerate',
    description: 'Channel spirit energy to restore HP.',
    cooldown: 7.0,
    color: '#86efac',
  },
  spirit_star: {
    id: 'spirit_star',
    name: 'Spirit Star',
    description: 'Throw a spinning boomerang star that returns.',
    cooldown: 4.0,
    color: '#f9a8d4',
  },
  dash_shockwave: {
    id: 'dash_shockwave',
    name: 'Dash Shockwave',
    description: 'Unleash a damaging pulse (also triggers on Dash).',
    cooldown: 3.5,
    color: '#c4b5fd',
  },
};

export const GACHA_COST = 120;
export const GACHA_DUPLICATE_REFUND = 20;

export type GachaItem =
  | { kind: 'weapon'; id: WeaponId; name: string }
  | { kind: 'skill'; id: SkillId; name: string };

export const GACHA_POOL: GachaItem[] = [
  { kind: 'weapon', id: 'spirit_edge', name: WEAPONS.spirit_edge.name },
  { kind: 'weapon', id: 'spirit_arc', name: WEAPONS.spirit_arc.name },
  { kind: 'weapon', id: 'spirit_smash', name: WEAPONS.spirit_smash.name },
  { kind: 'skill', id: 'light_burst', name: SKILLS.light_burst.name },
  { kind: 'skill', id: 'regenerate', name: SKILLS.regenerate.name },
  { kind: 'skill', id: 'spirit_star', name: SKILLS.spirit_star.name },
  { kind: 'skill', id: 'dash_shockwave', name: SKILLS.dash_shockwave.name },
];

export function createInitialProgress(): PlayerProgress {
  return {
    coins: 0,
    streak: 0,
    bestStreak: 0,
    maxHp: 100,
    hp: 100,
    attackBonus: 0,
    dashCooldown: 0.75,
    hpUpgradeCount: 0,
    atkUpgradeCount: 0,
    dashUpgradeCount: 0,
    equippedWeapon: 'spirit_edge',
    unlockedWeapons: ['spirit_edge'],
    equippedSkills: ['light_burst', null],
    unlockedSkills: ['light_burst'],
    skillLevels: {
      light_burst: 1,
      regenerate: 1,
      spirit_star: 1,
      dash_shockwave: 1,
    },
    stage1Cleared: false,
    stage2Cleared: false,
  };
}

export function getStatUpgradeCost(count: number): number {
  return Math.min(180, 45 + count * 30);
}

export function getSkillUpgradeCost(level: number): number {
  return Math.min(180, 60 + (level - 1) * 40);
}
