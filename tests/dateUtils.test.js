/**
 * dateUtils.test.js
 * Run with: node --test tests/
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { isToday, dayKey, lastNDays, filterLastNDays } from '../js/dateUtils.js';

describe('isToday', () => {
  test('returns true for a timestamp earlier the same day', () => {
    const now = new Date('2026-06-20T18:00:00');
    const earlierToday = new Date('2026-06-20T03:00:00').getTime();
    assert.equal(isToday(earlierToday, now), true);
  });

  test('returns false for yesterday', () => {
    const now = new Date('2026-06-20T18:00:00');
    const yesterday = new Date('2026-06-19T23:59:00').getTime();
    assert.equal(isToday(yesterday, now), false);
  });

  test('returns false for tomorrow', () => {
    const now = new Date('2026-06-20T18:00:00');
    const tomorrow = new Date('2026-06-21T00:01:00').getTime();
    assert.equal(isToday(tomorrow, now), false);
  });
});

describe('dayKey', () => {
  test('formats as YYYY-MM-DD with zero-padding', () => {
    const ts = new Date('2026-01-05T10:00:00').getTime();
    assert.equal(dayKey(ts), '2026-01-05');
  });

  test('two timestamps on the same calendar day produce the same key', () => {
    const morning = new Date('2026-06-20T01:00:00').getTime();
    const night = new Date('2026-06-20T23:00:00').getTime();
    assert.equal(dayKey(morning), dayKey(night));
  });
});

describe('lastNDays', () => {
  test('returns the requested number of days', () => {
    const now = new Date('2026-06-20T12:00:00');
    const days = lastNDays(7, now);
    assert.equal(days.length, 7);
  });

  test('last entry is today, first entry is N-1 days ago', () => {
    const now = new Date('2026-06-20T12:00:00');
    const days = lastNDays(7, now);
    assert.equal(dayKey(days[days.length - 1].getTime()), dayKey(now.getTime()));
    const expectedFirst = new Date(now);
    expectedFirst.setDate(expectedFirst.getDate() - 6);
    assert.equal(dayKey(days[0].getTime()), dayKey(expectedFirst.getTime()));
  });
});

describe('filterLastNDays', () => {
  test('excludes entries older than the window', () => {
    const now = new Date('2026-06-20T12:00:00');
    const tenDaysAgo = new Date('2026-06-10T12:00:00').getTime();
    const entries = [{ timestamp: tenDaysAgo, co2: 1 }];
    assert.equal(filterLastNDays(entries, 7, now).length, 0);
  });

  test('includes entries within the window', () => {
    const now = new Date('2026-06-20T12:00:00');
    const twoDaysAgo = new Date('2026-06-18T12:00:00').getTime();
    const entries = [{ timestamp: twoDaysAgo, co2: 1 }];
    assert.equal(filterLastNDays(entries, 7, now).length, 1);
  });

  test('includes an entry from earlier today', () => {
    const now = new Date('2026-06-20T18:00:00');
    const earlierToday = new Date('2026-06-20T03:00:00').getTime();
    const entries = [{ timestamp: earlierToday, co2: 1 }];
    assert.equal(filterLastNDays(entries, 7, now).length, 1);
  });
});
