/**
 * demoData.js
 * Seed data shown on first run so History/Insights aren't empty before a
 * user has logged anything. Purely illustrative — not real user data.
 */

import { calculateEmission } from './emissionFactors.js';

/**
 * Generates ~2 weeks of plausible demo entries ending today.
 * @param {number} [now] - epoch ms, injectable for testing
 * @returns {Array<object>}
 */
export function generateDemoEntries(now = Date.now()) {
  const DAY_MS = 86400000;

  const raw = [
    { day: -6, category: 'commute', detail: 'Car (petrol, alone)', qty: 14 },
    { day: -6, category: 'food', detail: 'Chicken meal', qty: 1 },
    { day: -6, category: 'food', detail: 'Veg meal (home cooked)', qty: 2 },
    { day: -5, category: 'commute', detail: 'Metro / local train', qty: 18 },
    { day: -5, category: 'energy', detail: 'AC usage (per night, 8hrs)', qty: 1 },
    { day: -5, category: 'food', detail: 'Veg meal (home cooked)', qty: 3 },
    { day: -4, category: 'commute', detail: 'Car (petrol, alone)', qty: 22 },
    { day: -4, category: 'purchase', detail: 'Online shopping delivery (1 parcel)', qty: 2 },
    { day: -4, category: 'food', detail: 'Mutton/red meat meal', qty: 1 },
    { day: -3, category: 'commute', detail: 'Bus', qty: 12 },
    { day: -3, category: 'food', detail: 'Veg meal (home cooked)', qty: 3 },
    { day: -3, category: 'energy', detail: 'AC usage (per night, 8hrs)', qty: 1 },
    { day: -2, category: 'commute', detail: 'Car (petrol, alone)', qty: 16 },
    { day: -2, category: 'food', detail: 'Egg-based meal', qty: 1 },
    { day: -2, category: 'food', detail: 'Chicken meal', qty: 1 },
    { day: -1, category: 'commute', detail: 'Two-wheeler (petrol)', qty: 15 },
    { day: -1, category: 'food', detail: 'Veg meal (home cooked)', qty: 3 },
    { day: -1, category: 'energy', detail: 'AC usage (per night, 8hrs)', qty: 1 },
  ];

  return raw.map((item, index) => ({
    id: index + 1,
    category: item.category,
    detail: item.detail,
    qty: item.qty,
    co2: calculateEmission(item.category, item.detail, item.qty),
    timestamp: now + item.day * DAY_MS,
  }));
}
