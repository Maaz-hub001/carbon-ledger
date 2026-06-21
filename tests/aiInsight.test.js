/**
 * aiInsight.test.js
 * Tests the parts of aiInsight.js that don't require a live network call:
 * prompt building, summarization, and response-shape validation.
 * Run with: node --test tests/
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { summarizeEntries, buildPrompt, isValidInsight } from '../js/aiInsight.js';

const sampleEntries = [
  { category: 'commute', detail: 'Car (petrol, alone)', qty: 14, co2: 2.38, timestamp: Date.now() },
  { category: 'food', detail: 'Chicken meal', qty: 1, co2: 2.9, timestamp: Date.now() },
];

describe('summarizeEntries', () => {
  test('produces totals by category', () => {
    const { totalsByCategory } = summarizeEntries(sampleEntries);
    assert.equal(totalsByCategory.commute, 2.38);
    assert.equal(totalsByCategory.food, 2.9);
    assert.equal(totalsByCategory.energy, 0);
    assert.equal(totalsByCategory.purchase, 0);
  });

  test('computes week total as sum of all entries', () => {
    const { weekTotal } = summarizeEntries(sampleEntries);
    assert.ok(Math.abs(weekTotal - 5.28) < 0.001);
  });

  test('handles an empty entry list without throwing', () => {
    const { weekTotal, dayLines } = summarizeEntries([]);
    assert.equal(weekTotal, 0);
    assert.equal(dayLines, '');
  });
});

describe('buildPrompt', () => {
  test('includes the week total in the prompt', () => {
    const prompt = buildPrompt(sampleEntries);
    assert.match(prompt, /Week total: 5\.3 kg CO2e/);
  });

  test('instructs the model to respond with raw JSON only', () => {
    const prompt = buildPrompt(sampleEntries);
    assert.match(prompt, /ONLY raw JSON/);
  });

  test('includes entry details from the log', () => {
    const prompt = buildPrompt(sampleEntries);
    assert.match(prompt, /Chicken meal/);
    assert.match(prompt, /Car \(petrol, alone\)/);
  });
});

describe('isValidInsight', () => {
  test('accepts a well-formed insight object', () => {
    const valid = {
      headline: 'Your commute dominates this week.',
      detail: 'Driving alone accounts for most of your footprint.',
      action: 'Carpool twice this week.',
      estimated_savings_kg_per_week: 4.5,
    };
    assert.equal(isValidInsight(valid), true);
  });

  test('rejects an object missing a required field', () => {
    const missingAction = {
      headline: 'Test',
      detail: 'Test detail',
      estimated_savings_kg_per_week: 1,
    };
    assert.equal(isValidInsight(missingAction), false);
  });

  test('rejects when estimated_savings_kg_per_week is not a number', () => {
    const badType = {
      headline: 'Test',
      detail: 'Test detail',
      action: 'Test action',
      estimated_savings_kg_per_week: '4.5kg',
    };
    assert.equal(isValidInsight(badType), false);
  });

  test('rejects null and non-object input', () => {
    assert.equal(isValidInsight(null), false);
    assert.equal(isValidInsight('a string'), false);
    assert.equal(isValidInsight(42), false);
  });

  test('rejects NaN savings value', () => {
    const nanCase = {
      headline: 'Test',
      detail: 'Test detail',
      action: 'Test action',
      estimated_savings_kg_per_week: NaN,
    };
    assert.equal(isValidInsight(nanCase), false);
  });
});
