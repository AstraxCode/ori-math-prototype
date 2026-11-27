// Math Shrine 3-tier Probability, Permutation, and Combination question generator

export type ShrineTier = 1 | 2 | 3;
export type ShrineTopic = 'probability' | 'permutation' | 'combination';

export interface ShrineQuestion {
  tier: ShrineTier;
  topic: ShrineTopic;
  prompt: string;
  answer: string;
  choices: string[];
}

function randInt(min: number, max: number, rng: () => number): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}

function pickOne<T>(items: readonly T[], rng: () => number): T {
  return items[Math.floor(rng() * items.length)];
}

function shuffle<T>(items: T[], rng: () => number): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

export function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    [x, y] = [y, x % y];
  }
  return x;
}

export function simplifyFraction(num: number, den: number): [number, number] {
  const g = gcd(num, den);
  return [num / g, den / g];
}

export function formatFraction(num: number, den: number): string {
  const [n, d] = simplifyFraction(num, den);
  return `${n}/${d}`;
}

export function factorial(n: number): number {
  let res = 1;
  for (let i = 2; i <= n; i++) res *= i;
  return res;
}

export function permutation(n: number, r: number): number {
  let res = 1;
  for (let i = 0; i < r; i++) res *= n - i;
  return res;
}

export function combination(n: number, r: number): number {
  const k = Math.min(r, n - r);
  return Math.round(permutation(n, k) / factorial(k));
}

function buildProbabilityChoices(num: number, den: number, rng: () => number): { answer: string; choices: string[] } {
  const [sn, sd] = simplifyFraction(num, den);
  const answer = `${sn}/${sd}`;
  const distractors = new Set<string>();

  const candidates: Array<[number, number]> = [
    [sd - sn, sd], // complement (1 - p)
    [num + 1, den],
    [num - 1, den],
    [num, den + 1],
    [num, den - 1],
    [sn + 1, sd],
    [sn - 1, sd],
    [sn, sd + 1],
    [sn, sd - 1],
    [sn + 1, sd + 2],
    [1, sd + 1],
    [1, sd + 2],
    [2, sd + 3],
  ];

  for (const [cn, cd] of candidates) {
    if (cd <= 1 || cn <= 0 || cn >= cd) continue;
    const formatted = formatFraction(cn, cd);
    if (formatted !== answer) {
      distractors.add(formatted);
    }
    if (distractors.size >= 3) break;
  }

  let fallbackDen = sd + 1;
  while (distractors.size < 3) {
    for (let fn = 1; fn < fallbackDen && distractors.size < 3; fn++) {
      const formatted = formatFraction(fn, fallbackDen);
      if (formatted !== answer) {
        distractors.add(formatted);
      }
    }
    fallbackDen += 1;
  }

  const choices = shuffle([answer, ...Array.from(distractors).slice(0, 3)], rng);
  return { answer, choices };
}

function buildIntegerChoices(
  ans: number,
  extraCandidates: number[],
  rng: () => number
): { answer: string; choices: string[] } {
  const answer = String(ans);
  const distractors = new Set<string>();

  const candidates = [
    ...extraCandidates,
    ans + 1,
    ans - 1,
    ans + 2,
    ans - 2,
    ans + 4,
    Math.floor(ans / 2),
    ans * 2,
  ];

  for (const cand of candidates) {
    if (Number.isInteger(cand) && cand > 0 && cand !== ans) {
      distractors.add(String(cand));
    }
    if (distractors.size >= 3) break;
  }

  let offset = 1;
  while (distractors.size < 3) {
    if (ans + offset > 0 && ans + offset !== ans) distractors.add(String(ans + offset));
    if (distractors.size < 3 && ans - offset > 0 && ans - offset !== ans) distractors.add(String(ans - offset));
    offset += 1;
  }

  const choices = shuffle([answer, ...Array.from(distractors).slice(0, 3)], rng);
  return { answer, choices };
}

function generateProbability(tier: ShrineTier, rng: () => number): ShrineQuestion {
  if (tier === 1) {
    const variant = randInt(0, 2, rng);
    if (variant === 0) {
      // Single fair 6-sided die
      const cases = [
        { prompt: 'Roll a fair 6-sided die. What is P(number > 2)?', num: 4, den: 6 },
        { prompt: 'Roll a fair 6-sided die. What is P(number <= 2)?', num: 2, den: 6 },
        { prompt: 'Roll a fair 6-sided die. What is P(even number)?', num: 3, den: 6 },
        { prompt: 'Roll a fair 6-sided die. What is P(rolling a 6)?', num: 1, den: 6 },
        { prompt: 'Roll a fair 6-sided die. What is P(not rolling a 1)?', num: 5, den: 6 },
      ];
      const picked = pickOne(cases, rng);
      const { answer, choices } = buildProbabilityChoices(picked.num, picked.den, rng);
      return { tier, topic: 'probability', prompt: picked.prompt, answer, choices };
    }
    if (variant === 1) {
      // Fair coin
      const face = rng() < 0.5 ? 'Heads' : 'Tails';
      const { answer, choices } = buildProbabilityChoices(1, 2, rng);
      return {
        tier,
        topic: 'probability',
        prompt: `Flip a fair coin once. What is P(${face})?`,
        answer,
        choices,
      };
    }
    // Simple marble bag
    const red = randInt(1, 5, rng);
    const blue = randInt(1, 5, rng);
    const { answer, choices } = buildProbabilityChoices(red, red + blue, rng);
    return {
      tier,
      topic: 'probability',
      prompt: `A bag has ${red} red and ${blue} blue marbles. Draw 1 marble. What is P(red)?`,
      answer,
      choices,
    };
  }

  if (tier === 2) {
    const variant = randInt(0, 2, rng);
    if (variant === 0) {
      // 2 or 3 fair coins
      const cases = [
        { prompt: 'Flip 2 fair coins. What is P(at least 1 Head)?', num: 3, den: 4 },
        { prompt: 'Flip 2 fair coins. What is P(both Heads)?', num: 1, den: 4 },
        { prompt: 'Flip 3 fair coins. What is P(exactly 2 Heads)?', num: 3, den: 8 },
        { prompt: 'Flip 3 fair coins. What is P(at least 1 Tail)?', num: 7, den: 8 },
      ];
      const picked = pickOne(cases, rng);
      const { answer, choices } = buildProbabilityChoices(picked.num, picked.den, rng);
      return { tier, topic: 'probability', prompt: picked.prompt, answer, choices };
    }
    if (variant === 1) {
      // 2 fair 6-sided dice
      const cases = [
        { prompt: 'Roll 2 fair 6-sided dice. What is P(sum = 7)?', num: 6, den: 36 },
        { prompt: 'Roll 2 fair 6-sided dice. What is P(sum = 8)?', num: 5, den: 36 },
        { prompt: 'Roll 2 fair 6-sided dice. What is P(sum = 9)?', num: 4, den: 36 },
        { prompt: 'Roll 2 fair 6-sided dice. What is P(both show the same number)?', num: 6, den: 36 },
        { prompt: 'Roll 2 fair 6-sided dice. What is P(at least one 6)?', num: 11, den: 36 },
      ];
      const picked = pickOne(cases, rng);
      const { answer, choices } = buildProbabilityChoices(picked.num, picked.den, rng);
      return { tier, topic: 'probability', prompt: picked.prompt, answer, choices };
    }
    // 2 marbles without replacement
    const red = randInt(2, 4, rng);
    const blue = randInt(2, 4, rng);
    const total = red + blue;
    const { answer, choices } = buildProbabilityChoices(red * (red - 1), total * (total - 1), rng);
    return {
      tier,
      topic: 'probability',
      prompt: `A bag has ${red} red and ${blue} blue marbles. Draw 2 without replacement. What is P(both red)?`,
      answer,
      choices,
    };
  }

  // Tier 3: multi-event word problems
  const variant = randInt(0, 2, rng);
  if (variant === 0) {
    const red = randInt(2, 4, rng);
    const blue = randInt(2, 4, rng);
    const green = randInt(1, 2, rng);
    const total = red + blue + green;
    const num = 2 * red * blue;
    const den = total * (total - 1);
    const { answer, choices } = buildProbabilityChoices(num, den, rng);
    return {
      tier,
      topic: 'probability',
      prompt: `A pouch holds ${red} red, ${blue} blue, and ${green} green gems. Draw 2 without replacement. What is P(1 red and 1 blue)?`,
      answer,
      choices,
    };
  }
  if (variant === 1) {
    const red = randInt(2, 5, rng);
    const blue = randInt(2, 5, rng);
    const total = red + blue;
    const num = 2 * red * blue;
    const den = total * total;
    const { answer, choices } = buildProbabilityChoices(num, den, rng);
    return {
      tier,
      topic: 'probability',
      prompt: `A bag has ${red} red and ${blue} blue marbles. Draw 1, replace it, then draw 1 more. What is P(different colors)?`,
      answer,
      choices,
    };
  }
  const cases = [
    { prompt: 'Flip 4 fair coins. What is P(exactly 2 Heads)?', num: 6, den: 16 },
    { prompt: 'Roll 2 fair 6-sided dice. What is P(product is even)?', num: 27, den: 36 },
    { prompt: 'Flip 3 fair coins. What is P(at least 2 Heads)?', num: 4, den: 8 },
  ];
  const picked = pickOne(cases, rng);
  const { answer, choices } = buildProbabilityChoices(picked.num, picked.den, rng);
  return { tier, topic: 'probability', prompt: picked.prompt, answer, choices };
}

function generatePermutation(tier: ShrineTier, rng: () => number): ShrineQuestion {
  if (tier === 1) {
    if (rng() < 0.5) {
      const n = randInt(3, 4, rng);
      const ans = factorial(n);
      const { answer, choices } = buildIntegerChoices(
        ans,
        [permutation(n, 2), combination(n, 2), factorial(n - 1)],
        rng
      );
      return {
        tier,
        topic: 'permutation',
        prompt: `In how many ways can ${n} distinct spirits stand in a row?`,
        answer,
        choices,
      };
    }
    const n = randInt(3, 4, rng);
    const ans = permutation(n, 2);
    const { answer, choices } = buildIntegerChoices(
      ans,
      [combination(n, 2), n * n, factorial(n)],
      rng
    );
    return {
      tier,
      topic: 'permutation',
      prompt: `How many 2-rune ordered codes can be made from ${n} distinct runes without repeating?`,
      answer,
      choices,
    };
  }

  if (tier === 2) {
    const n = randInt(4, 6, rng);
    const r = randInt(2, 3, rng);
    const ans = permutation(n, r);
    const { answer, choices } = buildIntegerChoices(
      ans,
      [combination(n, r), permutation(n - 1, r), permutation(n, r - 1)],
      rng
    );
    return {
      tier,
      topic: 'permutation',
      prompt: `From ${n} runners, in how many ways can ${r} podium spots (1st${r === 2 ? ', 2nd' : ', 2nd, 3rd'}) be awarded?`,
      answer,
      choices,
    };
  }

  // Tier 3: arrangements with n <= 7
  if (rng() < 0.5) {
    const n = randInt(5, 7, rng);
    const r = randInt(3, 4, rng);
    const ans = permutation(n, r);
    const { answer, choices } = buildIntegerChoices(
      ans,
      [combination(n, r), permutation(n - 1, r), permutation(n, r - 1)],
      rng
    );
    return {
      tier,
      topic: 'permutation',
      prompt: `How many ordered ${r}-symbol passcodes can be formed from ${n} distinct symbols without repetition?`,
      answer,
      choices,
    };
  }
  const n = randInt(4, 6, rng);
  const ans = 2 * factorial(n - 1);
  const { answer, choices } = buildIntegerChoices(
    ans,
    [factorial(n - 1), factorial(n), 2 * factorial(n - 2)],
    rng
  );
  return {
    tier,
    topic: 'permutation',
    prompt: `${n} spirits sit in a row. In how many ways can they sit if 2 specific spirits must sit together?`,
    answer,
    choices,
  };
}

function generateCombination(tier: ShrineTier, rng: () => number): ShrineQuestion {
  if (tier === 1) {
    const n = randInt(3, 5, rng);
    const ans = combination(n, 2);
    const { answer, choices } = buildIntegerChoices(
      ans,
      [permutation(n, 2), combination(n + 1, 2), n * 2],
      rng
    );
    return {
      tier,
      topic: 'combination',
      prompt: `In how many ways can 2 charms be chosen from ${n} distinct charms?`,
      answer,
      choices,
    };
  }

  if (tier === 2) {
    const n = randInt(5, 7, rng);
    const r = randInt(2, 3, rng);
    const ans = combination(n, r);
    const { answer, choices } = buildIntegerChoices(
      ans,
      [permutation(n, r), combination(n - 1, r), combination(n, r - 1)],
      rng
    );
    return {
      tier,
      topic: 'combination',
      prompt: `In how many ways can a squad of ${r} be chosen from ${n} guardians?`,
      answer,
      choices,
    };
  }

  // Tier 3: group/team selections with n <= 8
  if (rng() < 0.5) {
    const n = randInt(6, 8, rng);
    const r = randInt(3, 4, rng);
    const ans = combination(n, r);
    const { answer, choices } = buildIntegerChoices(
      ans,
      [permutation(n, r), combination(n - 1, r), combination(n + 1, r)],
      rng
    );
    return {
      tier,
      topic: 'combination',
      prompt: `A council of ${r} is selected from ${n} elders. How many different councils are possible?`,
      answer,
      choices,
    };
  }
  const mages = randInt(3, 4, rng);
  const scouts = randInt(3, 4, rng);
  const ans = combination(mages, 2) * combination(scouts, 1);
  const { answer, choices } = buildIntegerChoices(
    ans,
    [
      combination(mages + scouts, 3),
      permutation(mages, 2) * scouts,
      combination(mages, 1) * combination(scouts, 2),
    ],
    rng
  );
  return {
    tier,
    topic: 'combination',
    prompt: `From ${mages} mages and ${scouts} scouts, how many 3-spirit teams have 2 mages and 1 scout?`,
    answer,
    choices,
  };
}

export function generateShrineQuestion(tier: ShrineTier, rng: () => number = Math.random): ShrineQuestion {
  const topics: readonly ShrineTopic[] = ['probability', 'permutation', 'combination'];
  const topic = pickOne(topics, rng);
  if (topic === 'probability') return generateProbability(tier, rng);
  if (topic === 'permutation') return generatePermutation(tier, rng);
  return generateCombination(tier, rng);
}
