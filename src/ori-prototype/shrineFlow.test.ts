import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  answerShrineQuestion,
  createShrineRunState,
  SHRINE_QUESTION_TIME_LIMIT,
  tickQte,
  tickShrineTimer,
  triggerQteHit,
} from './shrineFlow.ts';

describe('Math Shrine streak, timer, and QTE flow', () => {
  it('advances Tier 1 -> Tier 2 -> Tier 3 -> QTE with 15 + 25 + 40 = 80 pending Coins', () => {
    let state = createShrineRunState();
    assert.equal(state.phase, 'question');
    assert.equal(state.tier, 1);
    assert.equal(state.pendingCoins, 0);
    assert.equal(state.timeLeft, SHRINE_QUESTION_TIME_LIMIT);

    // Tier 1 correct -> +15, Tier 2
    state = answerShrineQuestion(state, state.question.answer).state;
    assert.equal(state.phase, 'question');
    assert.equal(state.tier, 2);
    assert.equal(state.pendingCoins, 15);
    assert.equal(state.timeLeft, 30);

    // Tier 2 correct -> +25, Tier 3
    state = answerShrineQuestion(state, state.question.answer).state;
    assert.equal(state.phase, 'question');
    assert.equal(state.tier, 3);
    assert.equal(state.pendingCoins, 40);
    assert.equal(state.timeLeft, 30);

    // Tier 3 correct -> +40 = 80, enters QTE
    state = answerShrineQuestion(state, state.question.answer).state;
    assert.equal(state.phase, 'qte');
    assert.equal(state.pendingCoins, 80);
    assert.ok(state.qte);
    assert.equal(state.qte.step, 1);
  });

  it('resets streak to Tier 1 and clears pending Coins on wrong answer', () => {
    let state = createShrineRunState();
    state = answerShrineQuestion(state, state.question.answer).state;
    assert.equal(state.tier, 2);
    assert.equal(state.pendingCoins, 15);

    const wrongChoice = state.question.choices.find((c) => c !== state.question.answer)!;
    const res = answerShrineQuestion(state, wrongChoice);
    assert.equal(res.correct, false);
    assert.equal(res.state.phase, 'question');
    assert.equal(res.state.tier, 1);
    assert.equal(res.state.pendingCoins, 0);
    assert.equal(res.state.timeLeft, 30);
  });

  it('resets streak to Tier 1 and clears pending Coins on 30s timeout', () => {
    let state = createShrineRunState();
    state = answerShrineQuestion(state, state.question.answer).state;
    assert.equal(state.tier, 2);
    assert.equal(state.pendingCoins, 15);

    const mid = tickShrineTimer(state, 12);
    assert.equal(mid.timedOut, false);
    assert.equal(mid.state.timeLeft, 18);

    const expired = tickShrineTimer(mid.state, 18);
    assert.equal(expired.timedOut, true);
    assert.equal(expired.state.phase, 'question');
    assert.equal(expired.state.tier, 1);
    assert.equal(expired.state.pendingCoins, 0);
    assert.equal(expired.state.timeLeft, 30);
  });

  it('awards 100% (80 Coins) when all 3 QTE hits land inside the target zone', () => {
    let state = createShrineRunState();
    state = answerShrineQuestion(state, state.question.answer).state;
    state = answerShrineQuestion(state, state.question.answer).state;
    state = answerShrineQuestion(state, state.question.answer).state;
    assert.equal(state.phase, 'qte');

    for (let step = 1; step <= 3; step++) {
      assert.ok(state.qte);
      const center = (state.qte.zoneStart + state.qte.zoneEnd) / 2;
      state = { ...state, qte: { ...state.qte, cursor: center } };
      const hitRes = triggerQteHit(state);
      assert.equal(hitRes.hit, true);
      state = hitRes.state;
      if (step < 3) {
        assert.equal(hitRes.finished, false);
        assert.equal(state.phase, 'qte');
        assert.equal(state.qte?.step, step + 1);
      } else {
        assert.equal(hitRes.finished, true);
        assert.equal(hitRes.awardedCoins, 80);
        assert.equal(state.phase, 'result');
        assert.equal(state.lastPayout, 80);
      }
    }
  });

  it('immediately ends QTE and awards 65% rounded (52 Coins) on any miss', () => {
    let state = createShrineRunState();
    state = answerShrineQuestion(state, state.question.answer).state;
    state = answerShrineQuestion(state, state.question.answer).state;
    state = answerShrineQuestion(state, state.question.answer).state;
    assert.ok(state.qte);

    // Hit step 1
    const center = (state.qte.zoneStart + state.qte.zoneEnd) / 2;
    state = { ...state, qte: { ...state.qte, cursor: center } };
    state = triggerQteHit(state).state;
    assert.equal(state.phase, 'qte');
    assert.equal(state.qte?.step, 2);

    // Miss step 2 (cursor outside zone)
    const outside = state.qte!.zoneStart > 0.1 ? 0.01 : 0.99;
    state = { ...state, qte: { ...state.qte!, cursor: outside } };
    const missRes = triggerQteHit(state);
    assert.equal(missRes.hit, false);
    assert.equal(missRes.finished, true);
    assert.equal(missRes.awardedCoins, 52);
    assert.equal(missRes.state.phase, 'result');
    assert.equal(missRes.state.lastPayout, 52);
    assert.equal(missRes.state.pendingCoins, 0);
  });

  it('bounces QTE cursor between 0 and 1 on tick', () => {
    let state = createShrineRunState();
    state = answerShrineQuestion(state, state.question.answer).state;
    state = answerShrineQuestion(state, state.question.answer).state;
    state = answerShrineQuestion(state, state.question.answer).state;
    assert.ok(state.qte);

    let qte = { ...state.qte, cursor: 0.9, direction: 1 as const, speed: 1.0 };
    qte = tickQte(qte, 0.25);
    assert.ok(qte.cursor >= 0 && qte.cursor <= 1);
    assert.equal(qte.direction, -1);
  });
});
