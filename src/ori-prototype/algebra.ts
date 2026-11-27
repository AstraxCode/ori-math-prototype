// THROW-AWAY PROTOTYPE: Algebra Shrine 3-tier linear equation generator

export type AlgebraTier = 1 | 2 | 3;

export interface AlgebraQuestion {
  tier: AlgebraTier;
  equation: string;
  answer: number;
  choices: number[];
}

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randNonZero(min: number, max: number, exclude: number[] = [0]): number {
  let n = 0;
  do {
    n = randInt(min, max);
  } while (exclude.includes(n));
  return n;
}

export function generateShrineQuestion(tier: AlgebraTier): AlgebraQuestion {
  let equation = '';
  let x = 0;

  if (tier === 1) {
    // Tier 1: x + b = c or x - b = c
    x = randInt(-12, 15);
    const b = randNonZero(-12, 12, [0]);
    const c = x + b;
    equation = b > 0 ? `x + ${b} = ${c}` : `x - ${Math.abs(b)} = ${c}`;
  } else if (tier === 2) {
    // Tier 2: ax = c
    const a = randNonZero(-8, 9, [-1, 0, 1]);
    x = randNonZero(-10, 10, [0]);
    const c = a * x;
    equation = `${a}x = ${c}`;
  } else {
    // Tier 3: ax + b = c
    const a = randNonZero(-6, 7, [-1, 0, 1]);
    x = randNonZero(-8, 9, [0]);
    const b = randNonZero(-12, 12, [0]);
    const c = a * x + b;
    equation = b > 0 ? `${a}x + ${b} = ${c}` : `${a}x - ${Math.abs(b)} = ${c}`;
  }

  const distractors = new Set<number>();
  const candidates = [-x, x + 1, x - 1, x + 2, x - 2, x + 3, x - 3];

  for (const cand of candidates) {
    if (cand !== x && Number.isFinite(cand)) {
      distractors.add(cand);
    }
    if (distractors.size >= 3) break;
  }

  while (distractors.size < 3) {
    const offset = randNonZero(-6, 6, [0]);
    if (x + offset !== x) {
      distractors.add(x + offset);
    }
  }

  const choices = [x, ...Array.from(distractors).slice(0, 3)];
  for (let i = choices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [choices[i], choices[j]] = [choices[j], choices[i]];
  }

  return { tier, equation, answer: x, choices };
}

export function computeCoinReward(currentStreakBeforeAnswer: number): {
  totalCoins: number;
  baseCoins: number;
  streakBonus: number;
  newStreak: number;
} {
  const newStreak = currentStreakBeforeAnswer + 1;
  const baseCoins = 10;
  const streakBonus = Math.min(20, (newStreak - 1) * 5);
  return {
    totalCoins: baseCoins + streakBonus,
    baseCoins,
    streakBonus,
    newStreak,
  };
}
