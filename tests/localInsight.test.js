/**
 * localInsight.test.js
 * Run with: node --test tests/
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { generateLocalInsight } from '../js/localInsight.js';

function makeEntry(category, detail, co2, daysAgo = 0) {
  return {
    category,
    detail,
    qty: 1,
    co2,
    timestamp: Date.now() - daysAgo * 86400000,
  };
}

describe('generateLocalInsight', () => {
  test('identifies commute as the dominant category when it has the highest total', () => {
    const entries = [
      makeEntry('commute', 'Car (petrol, alone)', 10),
      makeEntry('food', 'Veg meal (home cooked)', 1),
      makeEntry('energy', 'AC usage (1 hr, 1.5 ton)', 1),
    ];
    const insight = generateLocalInsight(entries);
    assert.match(insight.headline, /Commuting/);
  });

  test('identifies food as the dominant category when it has the highest total', () => {
    const entries = [
      makeEntry('commute', 'Bus', 0.5),
      makeEntry('food', 'Mutton/red meat meal', 6.5),
      makeEntry('food', 'Chicken meal', 2.9),
    ];
    const insight = generateLocalInsight(entries);
    assert.match(insight.headline, /Food/);
  });

  test('returns all required fields with correct types', () => {
    const entries = [makeEntry('commute', 'Car (petrol, alone)', 5)];
    const insight = generateLocalInsight(entries);
    assert.equal(typeof insight.headline, 'string');
    assert.equal(typeof insight.detail, 'string');
    assert.equal(typeof insight.action, 'string');
    assert.equal(typeof insight.estimated_savings_kg_per_week, 'number');
    assert.ok(Number.isFinite(insight.estimated_savings_kg_per_week));
  });

  test('marks the result with source: local so callers can distinguish it from AI output', () => {
    const entries = [makeEntry('commute', 'Car (petrol, alone)', 5)];
    const insight = generateLocalInsight(entries);
    assert.equal(insight.source, 'local');
  });

  test('estimated savings is non-negative and does not exceed the category total', () => {
    const entries = [makeEntry('energy', 'AC usage (per night, 8hrs)', 7.5)];
    const insight = generateLocalInsight(entries);
    assert.ok(insight.estimated_savings_kg_per_week >= 0);
    assert.ok(insight.estimated_savings_kg_per_week <= 7.5);
  });

  test('handles a single-category entry list without throwing', () => {
    const entries = [makeEntry('purchase', 'Electronics (large, e.g. phone)', 70)];
    const insight = generateLocalInsight(entries);
    assert.match(insight.headline, /Purchases/);
  });

  test('breaks ties deterministically using fixed category priority', () => {
    // commute and food tied at 5 each — commute should win by priority order
    const entries = [
      makeEntry('commute', 'Car (petrol, alone)', 5),
      makeEntry('food', 'Mutton/red meat meal', 5),
    ];
    const insight = generateLocalInsight(entries);
    assert.match(insight.headline, /Commuting/);
  });
});
