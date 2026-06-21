/**
 * api/insight.js
 * Vercel serverless function. Proxies a request to the Anthropic Messages
 * API so the API key never reaches the browser.
 *
 * Required environment variable (set in Vercel project settings, NOT in
 * this file and NOT committed to git): ANTHROPIC_API_KEY
 *
 * Security notes:
 * - Only POST is accepted.
 * - The request body is validated and size-limited before being forwarded —
 *   we build the prompt server-side from structured fields, rather than
 *   accepting an arbitrary "prompt" string from the client. This prevents
 *   the endpoint being used as an open proxy to send arbitrary prompts
 *   under our API key.
 * - The Anthropic API key is read only from process.env and is never
 *   included in the response sent back to the browser.
 */

const MODEL = 'claude-sonnet-4-6';
const MAX_ENTRIES = 200; // defensive cap so the request body can't be abused to balloon token usage

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed. Use POST.' });
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    // 503 (not 500) so the frontend can distinguish "not configured yet"
    // from a real server bug and fall back to the local insight engine
    // instead of showing an error message. See js/aiInsight.js (NotConfiguredError)
    // and js/app.js (handleGenerateInsight).
    return res.status(503).json({ error: 'AI advisor is not configured on this deployment.' });
  }

  const { entries } = req.body || {};

  if (!Array.isArray(entries) || entries.length === 0) {
    return res.status(400).json({ error: 'Request must include a non-empty "entries" array.' });
  }
  if (entries.length > MAX_ENTRIES) {
    return res.status(400).json({ error: `Too many entries (max ${MAX_ENTRIES}).` });
  }

  // Validate each entry's shape defensively before using it to build a prompt.
  const isValidEntry = (e) =>
    e &&
    typeof e.category === 'string' &&
    typeof e.detail === 'string' &&
    typeof e.qty === 'number' &&
    Number.isFinite(e.qty) &&
    typeof e.co2 === 'number' &&
    Number.isFinite(e.co2) &&
    typeof e.timestamp === 'number' &&
    Number.isFinite(e.timestamp);

  if (!entries.every(isValidEntry)) {
    return res.status(400).json({ error: 'One or more entries had an invalid shape.' });
  }

  const prompt = buildPrompt(entries);

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 1000,
        messages: [{ role: 'user', content: prompt }],
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error('Anthropic API error:', response.status, errText);
      return res.status(502).json({ error: 'AI advisor request failed upstream.' });
    }

    const data = await response.json();
    const textBlock = (data.content || []).find((b) => b.type === 'text');
    const rawText = (textBlock ? textBlock.text : '').replace(/```json|```/g, '').trim();

    let parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      console.error('Could not parse model output as JSON:', rawText);
      return res.status(502).json({ error: 'AI advisor returned an unexpected format.' });
    }

    if (!isValidInsightShape(parsed)) {
      return res.status(502).json({ error: 'AI advisor response had an unexpected shape.' });
    }

    return res.status(200).json(parsed);
  } catch (err) {
    console.error('Unexpected error calling Anthropic API:', err);
    return res.status(500).json({ error: 'Unexpected server error.' });
  }
}

function buildPrompt(entries) {
  const byDay = {};
  entries.forEach((e) => {
    const key = new Date(e.timestamp).toISOString().slice(0, 10);
    if (!byDay[key]) byDay[key] = [];
    byDay[key].push(`${e.detail} (${e.qty}) -> ${e.co2.toFixed(2)}kg`);
  });
  const dayLines = Object.keys(byDay)
    .sort()
    .map((day) => `${day}: ${byDay[day].join('; ')}`)
    .join('\n');

  const totalsByCategory = {};
  entries.forEach((e) => {
    totalsByCategory[e.category] = (totalsByCategory[e.category] || 0) + e.co2;
  });
  const weekTotal = entries.reduce((sum, e) => sum + e.co2, 0);

  return `You are a sharp, specific personal carbon advisor for someone in India tracking daily carbon footprint. You are NOT a generic eco-tips bot.

Here is their last 7 days of logged activity (category, detail, quantity, kg CO2e):
${dayLines}

Category totals for the week (kg CO2e): ${JSON.stringify(totalsByCategory)}
Week total: ${weekTotal.toFixed(1)} kg CO2e
Daily budget reference: 11.6 kg/day

Write a personalized insight in this exact JSON shape, and respond with ONLY raw JSON, no markdown fences, no preamble:
{
  "headline": "one punchy sentence naming the single biggest pattern you see, citing a real number from their data",
  "detail": "2-3 sentences explaining WHY this pattern matters and what specifically is driving it - reference actual entries/categories from their log, not generic advice",
  "action": "one concrete, specific, doable action for THIS person based on THEIR actual logged habits (not generic 'eat less meat' - be specific to what you see)",
  "estimated_savings_kg_per_week": <number, your best estimate of kg CO2e/week saved if they take the action>
}`;
}

function isValidInsightShape(obj) {
  return (
    obj &&
    typeof obj === 'object' &&
    typeof obj.headline === 'string' &&
    typeof obj.detail === 'string' &&
    typeof obj.action === 'string' &&
    typeof obj.estimated_savings_kg_per_week === 'number' &&
    Number.isFinite(obj.estimated_savings_kg_per_week)
  );
}
