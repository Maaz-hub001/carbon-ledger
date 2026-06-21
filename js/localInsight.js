/**
 * localInsight.js
 * A rule-based "insight engine" that runs entirely in the browser, with no
 * network call and no API key. It analyzes the person's actual 7-day
 * entries — same input the AI path would use — and produces a genuinely
 * personalized insight from real data, not a single static message shown
 * to everyone.
 *
 * This exists so the AI Insights feature works out of the box on a free
 * deployment with no Anthropic API key configured (see api/insight.js and
 * docs/DEPLOYMENT.md for the optional paid AI path). app.js decides which
 * engine to call; this module doesn't know or care which one is "real" —
 * it just does honest analysis of whatever entries it's given.
 */

import { CATEGORIES } from './emissionFactors.js';

// Per-category "what to highlight" copy and a same-category lower-impact
// alternative used to estimate realistic savings. Keeping this declarative
// (rather than a long if/else chain) makes it easy to extend per category.
const CATEGORY_NARRATIVES = {
  commute: {
    headline: (totals) =>
      `Commuting is your biggest source this week, at ${totals.commute.toFixed(1)} kg CO2e.`,
    detail:
      'Solo car trips carry a much higher per-km footprint than shared, public, or human-powered options — even a couple of swapped trips a week adds up over a month.',
    action:
      'Pick your two most frequent solo car/two-wheeler trips this week and swap them for bus, metro, or carpooling instead.',
    savingsFraction: 0.35, // assume ~35% of commute total could be saved by swapping the worst trips
  },
  food: {
    headline: (totals) =>
      `Food is your biggest source this week, at ${totals.food.toFixed(1)} kg CO2e.`,
    detail:
      'Meat-based meals — especially red meat — have a substantially higher footprint per meal than vegetarian or egg-based options. The gap is usually the single biggest lever in a food category.',
    action:
      'Swap your highest-impact meals this week (red meat or chicken) for a vegetarian or egg-based meal twice — same meals, lower footprint.',
    savingsFraction: 0.3,
  },
  energy: {
    headline: (totals) =>
      `Home energy use stands out this week, at ${totals.energy.toFixed(1)} kg CO2e.`,
    detail:
      'AC and water heater use are typically the largest home-energy contributors on a daily basis — small changes in duration or frequency move the needle more than most people expect.',
    action:
      'Try cutting one AC session per day by an hour, or shift laundry/water heater use to fewer, fuller loads this week.',
    savingsFraction: 0.25,
  },
  purchase: {
    headline: (totals) =>
      `Purchases are your biggest source this week, at ${totals.purchase.toFixed(1)} kg CO2e.`,
    detail:
      'Electronics and fast-fashion items carry a high embedded footprint from manufacturing, which is why even a couple of purchases can outweigh several days of commuting or food.',
    action:
      'Hold off on one planned non-essential purchase this week, or consolidate deliveries into fewer orders.',
    savingsFraction: 0.4,
  },
};

/**
 * Computes per-category totals for a set of entries.
 * @param {Array<object>} entries
 * @returns {Record<string, number>}
 */
function computeTotals(entries) {
  const totals = {};
  Object.keys(CATEGORIES).forEach((c) => {
    totals[c] = 0;
  });
  entries.forEach((e) => {
    totals[e.category] = (totals[e.category] || 0) + e.co2;
  });
  return totals;
}

/**
 * Finds the category with the highest total. Ties broken by a fixed
 * priority order (commute > food > energy > purchase) for determinism.
 * @param {Record<string, number>} totals
 * @returns {string}
 */
function dominantCategory(totals) {
  const priorityOrder = ['commute', 'food', 'energy', 'purchase'];
  return priorityOrder.reduce((best, key) =>
    totals[key] > totals[best] ? key : best
  , priorityOrder[0]);
}

/**
 * Generates a personalized insight from real entries using local rules —
 * no network call, no API key. Mirrors the shape returned by the AI path
 * (aiInsight.fetchInsight) so app.js and ui.js can treat them identically.
 *
 * @param {Array<object>} entries - entries from the last 7 days
 * @returns {{headline: string, detail: string, action: string, estimated_savings_kg_per_week: number, source: 'local'}}
 */
export function generateLocalInsight(entries) {
  const totals = computeTotals(entries);
  const topCategory = dominantCategory(totals);
  const narrative = CATEGORY_NARRATIVES[topCategory];

  const estimatedSavings = Math.round(totals[topCategory] * narrative.savingsFraction * 10) / 10;

  return {
    headline: narrative.headline(totals),
    detail: narrative.detail,
    action: narrative.action,
    estimated_savings_kg_per_week: estimatedSavings,
    source: 'local',
  };
}
