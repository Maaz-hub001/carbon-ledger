/**
 * emissionFactors.test.js
 * Run with: node --test tests/
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateEmission,
  isValidCategory,
  isValidDetail,
  sumEmissions,
  FACTORS,
} from '../js/emissionFactors.js';

describe('isValidCategory', () => {
  test('returns true for known categories', () => {
    assert.equal(isValidCategory('commute'), true);
    assert.equal(isValidCategory('food'), true);
  });

  test('returns false for unknown categories', () => {
    assert.equal(isValidCategory('teleportation'), false);
    assert.equal(isValidCategory(''), false);
  });
});

describe('isValidDetail', () => {
  test('returns true for a known detail within its category', () => {
    assert.equal(isValidDetail('commute', 'Bus'), true);
  });

  test('returns false when detail exists but under the wrong category', () => {
    assert.equal(isValidDetail('food', 'Bus'), false);
  });

  test('returns false for unknown category entirely', () => {
    assert.equal(isValidDetail('not-a-category', 'Bus'), false);
  });
});

describe('calculateEmission', () => {
  test('calculates correctly for a known category/detail/quantity', () => {
    const result = calculateEmission('commute', 'Bus', 10);
    assert.equal(result, 0.3); // 0.03 * 10
  });

  test('rounds to 2 decimal places', () => {
    const result = calculateEmission('commute', 'Two-wheeler (petrol)', 7);
    assert.equal(result, 0.35); // 0.05 * 7 = 0.35
  });

  test('returns 0 for zero quantity', () => {
    assert.equal(calculateEmission('commute', 'Bus', 0), 0);
  });

  test('returns 0 for a zero-factor activity (e.g. walking)', () => {
    assert.equal(calculateEmission('commute', 'Walking / cycling', 100), 0);
  });

  test('throws on unknown category', () => {
    assert.throws(() => calculateEmission('flying-car', 'Bus', 5), /Unknown category/);
  });

  test('throws on unknown detail for a valid category', () => {
    assert.throws(() => calculateEmission('commute', 'Teleporter', 5), /Unknown detail/);
  });

  test('throws on negative quantity', () => {
    assert.throws(() => calculateEmission('commute', 'Bus', -3), /non-negative/);
  });

  test('throws on non-numeric quantity', () => {
    assert.throws(() => calculateEmission('commute', 'Bus', 'lots'), /non-negative/);
  });

  test('throws on NaN quantity', () => {
    assert.throws(() => calculateEmission('commute', 'Bus', NaN), /non-negative/);
  });

  test('throws on Infinity quantity', () => {
    assert.throws(() => calculateEmission('commute', 'Bus', Infinity), /finite/);
  });
});

describe('sumEmissions', () => {
  test('sums an array of entries', () => {
    const entries = [{ co2: 1.5 }, { co2: 2.5 }, { co2: 0 }];
    assert.equal(sumEmissions(entries), 4);
  });

  test('returns 0 for an empty array', () => {
    assert.equal(sumEmissions([]), 0);
  });
});

describe('FACTORS data integrity', () => {
  test('every category has at least one detail option', () => {
    Object.entries(FACTORS).forEach(([category, details]) => {
      assert.ok(Object.keys(details).length > 0, `${category} should have options`);
    });
  });

  test('every factor is a non-negative finite number', () => {
    Object.values(FACTORS).forEach((details) => {
      Object.entries(details).forEach(([detail, factor]) => {
        assert.equal(typeof factor, 'number', `${detail} factor should be a number`);
        assert.ok(Number.isFinite(factor), `${detail} factor should be finite`);
        assert.ok(factor >= 0, `${detail} factor should be non-negative`);
      });
    });
  });
});
