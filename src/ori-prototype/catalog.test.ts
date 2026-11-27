import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  GACHA_COST,
  getSkillUpgradeCost,
  getStatUpgradeCost,
} from './catalog.ts';

describe('Hub economy catalog', () => {
  it('sets White Tree gacha pull cost to 120 Coins', () => {
    assert.equal(GACHA_COST, 120);
  });

  it('scales Shopkeeper stat upgrade cost up to 180 Coins', () => {
    assert.equal(getStatUpgradeCost(0) > 0, true);
    assert.equal(getStatUpgradeCost(10), 180);
  });

  it('scales Shopkeeper skill upgrade cost up to 180 Coins', () => {
    assert.equal(getSkillUpgradeCost(1) > 0, true);
    assert.equal(getSkillUpgradeCost(10), 180);
  });
});
