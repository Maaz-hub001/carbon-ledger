/**
 * aiInsight.js
 * Builds the prompt summary and calls our own backend proxy (api/insight.js),
 * which holds the real Anthropic API key server-side and forwards the
 * request. The browser never sees or sends an API key.
 *
 * Security notes:
 * - User-controlled strings (entry.detail) are NOT interpolated directly
 *   into HTML anywhere downstream — rendering code (ui.js) always uses
 *   textContent, never innerHTML, for any AI- or user-derived string.
 * - The API response is treated as untrusted text: the backend already
 *   validates and re-serializes it, but this module validates the shape
 *   again on the client before it's used.
 */

import { CATEGORIES, DAILY_BUDGET_KG } from './emissionFactors.js';
import { dayKey } from './dateUtils.js';

const INSIGHT_ENDPOINT = '/api/insight';

/**
 * Builds a compact, structured summary of recent entries for the prompt.
 * @param {Array<object>} entries
 * @returns {{dayLines: string, totalsByCategory: object, weekTotal: number}}
 */
export function summarizeEntries(entries) {
  const byDay = {};
  entries.forEach((e) => {
    const key = dayKey(e.timestamp);
    if (!byDay[key]) byDay[key] = [];
    byDay[key].push(`${e.detail} (${e.qty}) -> ${e.co2.toFixed(2)}kg`);
  });

  const dayLines = Object.keys(byDay)
    .sort()
    .map((day) => `${day}: ${byDay[day].join('; ')}`)
    .join('\n');

  const totalsByCategory = {};
  Object.keys(CATEGORIES).forEach((c) => {
    totalsByCategory[c] = 0;
  });
  entries.forEach((e) => {
    totalsByCategory[e.category] = (totalsByCategory[e.category] || 0) + e.co2;
  });

  const weekTotal = entries.reduce((sum, e) => sum + e.co2, 0);

  return { dayLines, totalsByCategory, weekTotal };
}

/**
 * Builds the prompt string sent to the model.
 *
 * NOTE: this is kept for documentation and unit-testing purposes (it shows
 * exactly what gets sent to the model, and tests/aiInsight.test.js checks
 * it). The actual live call no longer sends this string from the browser —
 * fetchInsight() below sends raw entries to our own backend (api/insight.js),
 * which rebuilds an equivalent prompt server-side using the real API key.
 * This keeps the API key off the client while keeping prompt logic
 * inspectable and testable here.
 *
 * @param {Array<object>} entries
 * @returns {string}
 */
export function buildPrompt(entries) {
  const { dayLines, totalsByCategory, weekTotal } = summarizeEntries(entries);

  return `You are a sharp, specific personal carbon advisor for someone in India tracking daily carbon footprint. You are NOT a generic eco-tips bot.

Here is their last 7 days of logged activity (category, detail, quantity, kg CO2e):
${dayLines}

Category totals for the week (kg CO2e): ${JSON.stringify(totalsByCategory)}
Week total: ${weekTotal.toFixed(1)} kg CO2e
Daily budget reference: ${DAILY_BUDGET_KG} kg/day

Write a personalized insight in this exact JSON shape, and respond with ONLY raw JSON, no markdown fences, no preamble:
{
  "headline": "one punchy sentence naming the single biggest pattern you see, citing a real number from their data",
  "detail": "2-3 sentences explaining WHY this pattern matters and what specifically is driving it - reference actual entries/categories from their log, not generic advice",
  "action": "one concrete, specific, doable action for THIS person based on THEIR actual logged habits (not generic 'eat less meat' - be specific to what you see)",
  "estimated_savings_kg_per_week": <number, your best estimate of kg CO2e/week saved if they take the action>
}`;
}

/**
 * Validates the shape of a parsed insight object before it's trusted by the UI.
 * @param {*} obj
 * @returns {boolean}
 */
export function isValidInsight(obj) {
  if (typeof obj !== 'object' || obj === null) return false;
  return (
    typeof obj.headline === 'string' &&
    typeof obj.detail === 'string' &&
    typeof obj.action === 'string' &&
    typeof obj.estimated_savings_kg_per_week === 'number' &&
    Number.isFinite(obj.estimated_savings_kg_per_week)
  );
}

/**
 * Custom error type so calling code can distinguish failure modes
 * (network/proxy vs. malformed response) and show an appropriate message.
 */
export class InsightError extends Error {
  constructor(message, cause) {
    super(message);
    this.name = 'InsightError';
    this.cause = cause;
  }
}

/**
 * Thrown specifically when the backend reports that no API key is
 * configured. app.js treats this as expected (not a bug) and falls back
 * to the local rule-based insight engine instead of showing an error.
 */
export class NotConfiguredError extends InsightError {
  constructor(message) {
    super(message);
    this.name = 'NotConfiguredError';
  }
}

/**
 * Extracts a usable error message from a failed proxy response, falling
 * back to a generic message if the body isn't the expected JSON shape.
 * @param {Response} response
 * @returns {Promise<string>}
 */
async function extractErrorMessage(response) {
  try {
    const body = await response.json();
    if (body && typeof body.error === 'string') return body.error;
  } catch {
    // body wasn't JSON; fall through to generic message
  }
  return `Request failed with status ${response.status}.`;
}

/**
 * Calls our backend proxy (api/insight.js) with the given entries and
 * returns a validated insight object. The proxy holds the real Anthropic
 * API key server-side; this function never sends or sees that key.
 * Throws InsightError on any failure.
 *
 * @param {Array<object>} entries - entries from the last 7 days
 * @returns {Promise<{headline: string, detail: string, action: string, estimated_savings_kg_per_week: number}>}
 */
export async function fetchInsight(entries) {
  if (!Array.isArray(entries) || entries.length === 0) {
    throw new InsightError('No entries available to analyze.');
  }

  let response;
  try {
    response = await fetch(INSIGHT_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ entries }),
    });
  } catch (err) {
    throw new InsightError('Network request to AI advisor failed.', err);
  }

  if (!response.ok) {
    const message = await extractErrorMessage(response);
    if (response.status === 503) {
      throw new NotConfiguredError(message);
    }
    throw new InsightError(message);
  }

  let parsed;
  try {
    parsed = await response.json();
  } catch (err) {
    throw new InsightError('AI advisor response was not valid JSON.', err);
  }

  if (!isValidInsight(parsed)) {
    throw new InsightError('AI advisor response had an unexpected shape.');
  }

  return parsed;
}
