import {
  generateShrineQuestion,
  type ShrineQuestion,
  type ShrineTier,
} from './mathShrine.ts';

export const SHRINE_QUESTION_TIME_LIMIT = 30;

export const TIER_COIN_REWARDS: Record<ShrineTier, number> = {
  1: 15,
  2: 25,
  3: 40,
};

export const QTE_TOTAL_STEPS = 3;
export const QTE_MISS_PAYOUT_RATIO = 0.65;

const QTE_STEP_CONFIG: Record<1 | 2 | 3, { width: number; speed: number }> = {
  1: { width: 0.28, speed: 0.95 },
  2: { width: 0.22, speed: 1.2 },
  3: { width: 0.17, speed: 1.45 },
};

export interface QteState {
  step: 1 | 2 | 3;
  cursor: number;
  direction: 1 | -1;
  speed: number;
  zoneStart: number;
  zoneEnd: number;
  hits: number;
  status: 'active' | 'success' | 'failed';
}

export interface ShrineRunState {
  phase: 'question' | 'qte' | 'result';
  tier: ShrineTier;
  pendingCoins: number;
  timeLeft: number;
  question: ShrineQuestion;
  feedback: string;
  qte: QteState | null;
  lastPayout: number | null;
}

function makeQteStep(step: 1 | 2 | 3, cursor = 0, direction: 1 | -1 = 1, hits = 0, rng: () => number = Math.random): QteState {
  const { width, speed } = QTE_STEP_CONFIG[step];
  const minStart = 0.18;
  const maxStart = 0.82 - width;
  const zoneStart = minStart + rng() * Math.max(0, maxStart - minStart);
  return {
    step,
    cursor,
    direction,
    speed,
    zoneStart,
    zoneEnd: zoneStart + width,
    hits,
    status: 'active',
  };
}

export function createShrineRunState(rng: () => number = Math.random): ShrineRunState {
  return {
    phase: 'question',
    tier: 1,
    pendingCoins: 0,
    timeLeft: SHRINE_QUESTION_TIME_LIMIT,
    question: generateShrineQuestion(1, rng),
    feedback: 'Answer 3 tiers in a row (30s each), then redeem Coins via the QTE!',
    qte: null,
    lastPayout: null,
  };
}

function resetToTierOne(
  state: ShrineRunState,
  feedback: string,
  rng: () => number
): ShrineRunState {
  return {
    ...state,
    phase: 'question',
    tier: 1,
    pendingCoins: 0,
    timeLeft: SHRINE_QUESTION_TIME_LIMIT,
    question: generateShrineQuestion(1, rng),
    feedback,
  };
}

export function answerShrineQuestion(
  state: ShrineRunState,
  chosen: string,
  rng: () => number = Math.random
): { state: ShrineRunState; correct: boolean } {
  if (state.phase !== 'question') {
    return { state, correct: false };
  }

  if (chosen === state.question.answer) {
    const earned = TIER_COIN_REWARDS[state.tier];
    const nextPending = state.pendingCoins + earned;

    if (state.tier < 3) {
      const nextTier = (state.tier + 1) as ShrineTier;
      return {
        correct: true,
        state: {
          ...state,
          tier: nextTier,
          pendingCoins: nextPending,
          timeLeft: SHRINE_QUESTION_TIME_LIMIT,
          question: generateShrineQuestion(nextTier, rng),
          feedback: `Correct! +${earned} pending Coins (${nextPending} total). Advancing to Tier ${nextTier}!`,
        },
      };
    }

    return {
      correct: true,
      state: {
        ...state,
        pendingCoins: nextPending,
        phase: 'qte',
        qte: makeQteStep(1, 0, 1, 0, rng),
        feedback: `Tier 3 cleared! +${earned} pending (${nextPending} Coins). Hit 3 QTE zones for 100%!`,
      },
    };
  }

  return {
    correct: false,
    state: resetToTierOne(state, `Wrong (Answer: ${state.question.answer}). Streak reset to Tier 1!`, rng),
  };
}

export function tickShrineTimer(
  state: ShrineRunState,
  dtSeconds: number,
  rng: () => number = Math.random
): { state: ShrineRunState; timedOut: boolean } {
  if (state.phase !== 'question') {
    return { state, timedOut: false };
  }

  const nextTime = Math.max(0, state.timeLeft - dtSeconds);
  if (nextTime <= 0) {
    return {
      timedOut: true,
      state: resetToTierOne(state, 'Time up! Streak reset to Tier 1 and pending Coins cleared.', rng),
    };
  }

  return {
    timedOut: false,
    state: {
      ...state,
      timeLeft: nextTime,
    },
  };
}

export function tickQte(qte: QteState, dtSeconds: number): QteState {
  if (qte.status !== 'active') return qte;

  let cursor = qte.cursor + qte.direction * qte.speed * dtSeconds;
  let direction = qte.direction;

  if (cursor >= 1) {
    cursor = Math.max(0, 2 - cursor);
    direction = -1;
  } else if (cursor <= 0) {
    cursor = Math.min(1, -cursor);
    direction = 1;
  }

  return { ...qte, cursor, direction };
}

export function triggerQteHit(
  state: ShrineRunState,
  rng: () => number = Math.random
): { state: ShrineRunState; hit: boolean; finished: boolean; awardedCoins: number } {
  if (state.phase !== 'qte' || !state.qte || state.qte.status !== 'active') {
    return { state, hit: false, finished: false, awardedCoins: 0 };
  }

  const qte = state.qte;
  const isHit = qte.cursor >= qte.zoneStart && qte.cursor <= qte.zoneEnd;

  if (!isHit) {
    const awardedCoins = Math.round(state.pendingCoins * QTE_MISS_PAYOUT_RATIO);
    return {
      hit: false,
      finished: true,
      awardedCoins,
      state: {
        ...state,
        phase: 'result',
        pendingCoins: 0,
        lastPayout: awardedCoins,
        qte: { ...qte, status: 'failed' },
        feedback: `Missed QTE! Redeemed 65% = +${awardedCoins} Coins.`,
      },
    };
  }

  if (qte.step < QTE_TOTAL_STEPS) {
    const nextStep = (qte.step + 1) as 1 | 2 | 3;
    const nextQte = makeQteStep(nextStep, qte.cursor, qte.direction, qte.hits + 1, rng);
    return {
      hit: true,
      finished: false,
      awardedCoins: 0,
      state: {
        ...state,
        qte: nextQte,
        feedback: `Hit ${qte.step}/${QTE_TOTAL_STEPS}! Keep going!`,
      },
    };
  }

  const awardedCoins = state.pendingCoins;
  return {
    hit: true,
    finished: true,
    awardedCoins,
    state: {
      ...state,
      phase: 'result',
      pendingCoins: 0,
      lastPayout: awardedCoins,
      qte: { ...qte, hits: QTE_TOTAL_STEPS, status: 'success' },
      feedback: `Perfect QTE (3/3)! Redeemed 100% = +${awardedCoins} Coins!`,
    },
  };
}
