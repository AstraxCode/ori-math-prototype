import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  generateShrineQuestion,
  type ShrineTier,
  type ShrineTopic,
} from './mathShrine.ts';

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    [x, y] = [y, x % y];
  }
  return x;
}

describe('Math Shrine question generator', () => {
  const tiers: ShrineTier[] = [1, 2, 3];

  for (const tier of tiers) {
    it(`generates valid Tier ${tier} questions with 4 distinct choices containing the answer`, () => {
      const seenTopics = new Set<ShrineTopic>();

      for (let i = 0; i < 60; i++) {
        const q = generateShrineQuestion(tier);
        assert.equal(q.tier, tier);
        assert.ok(q.prompt.length > 0);
        assert.equal(q.choices.length, 4);
        assert.equal(new Set(q.choices).size, 4, `Duplicate choices in: ${q.choices.join(', ')}`);
        assert.ok(q.choices.includes(q.answer), `Answer ${q.answer} missing from ${q.choices.join(', ')}`);
        seenTopics.add(q.topic);

        if (q.topic === 'probability') {
          for (const c of q.choices) {
            const match = /^(\d+)\/(\d+)$/.exec(c);
            assert.ok(match, `Expected simplified fraction, got "${c}"`);
            const num = Number(match[1]);
            const den = Number(match[2]);
            assert.ok(den > 1, `Denominator must be > 1, got "${c}"`);
            assert.ok(num > 0 && num < den, `Probability must be in (0, 1), got "${c}"`);
            assert.equal(gcd(num, den), 1, `Fraction "${c}" is not simplified`);
          }
        } else {
          for (const c of q.choices) {
            assert.match(c, /^[1-9]\d*$/, `Expected positive integer string, got "${c}"`);
          }
        }
      }

      assert.equal(seenTopics.size, 3, `Expected all 3 topics in Tier ${tier}`);
    });
  }
});
