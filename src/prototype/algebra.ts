// THROW-AWAY PROTOTYPE: Algebra Lock equation generator (ax + b = c)

export interface AlgebraProblem {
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

export function generateAlgebraProblem(lockNumber: 1 | 2 = 1): AlgebraProblem {
  const a =
    lockNumber === 1
      ? randNonZero(2, 6, [0, 1])
      : randNonZero(-6, 7, [-1, 0, 1]);
  const x = randNonZero(-8, 9, [0]);
  const b = randNonZero(-12, 12, [0]);
  const c = a * x + b;

  const bSign = b >= 0 ? '+' : '-';
  const equation = `${a}x ${bSign} ${Math.abs(b)} = ${c}`;

  const distractors = new Set<number>();
  const candidates = [
    -x,
    x + 1,
    x - 1,
    x + 2,
    x - 2,
    Math.round((c + b) / a),
    x + (a > 0 ? 3 : -3),
  ];

  for (const cand of candidates) {
    if (cand !== x && Number.isFinite(cand)) {
      distractors.add(cand);
    }
    if (distractors.size >= 3) break;
  }

  while (distractors.size < 3) {
    const offset = randNonZero(-5, 5, [0]);
    if (x + offset !== x) {
      distractors.add(x + offset);
    }
  }

  const choices = [x, ...Array.from(distractors).slice(0, 3)];
  for (let i = choices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [choices[i], choices[j]] = [choices[j], choices[i]];
  }

  return { equation, answer: x, choices };
}
