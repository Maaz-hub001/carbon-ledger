# The Carbon Ledger 🌿

A daily carbon footprint tracker that treats your footprint like a personal account — log activities as you go, watch a running total fill up against a daily budget, and get an AI-generated insight that reads your *actual* week and tells you the one thing worth changing.

its also very useful for the people to lower thier carbon emissions.

Built for **Challenge 3: Design a solution that helps individuals understand, track, and reduce their carbon footprint through simple actions and personalized insights.**

![No build step](https://img.shields.io/badge/build-none%20required-brightgreen)
![Tests](https://img.shields.io/badge/tests-node%20--test-blue)
![Dependencies](https://img.shields.io/badge/dependencies-zero-success)

---

## Why this approach

Most carbon trackers fail for the same reasons: logging is tedious, advice is generic ("eat less meat," "drive less"), and a lone number on a dashboard doesn't explain *why* it's high. This project treats carbon like money — a ledger people already understand — and uses AI to read someone's **actual logged week**, not a category guess, before suggesting a specific change.

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for the technical design and [`docs/METHODOLOGY.md`](docs/METHODOLOGY.md) for how the emission-factor numbers were chosen and where their limits are.

## Features

- **Quick logging** across four categories (commute, food, home energy, purchases) with India-context activity presets and a live kg CO₂e estimate as you type.
- **A visible daily ledger** — running total, a fill-bar against a daily budget, and a same-day comparison vs. yesterday.
- **7-day history** with a bar chart and full entry log.
- **AI-personalized insight** — analyzes your real 7-day log and returns a specific pattern it noticed, why it's happening, and one concrete action sized to *your* habits, with an estimated weekly saving. Uses Claude via a serverless proxy when an `ANTHROPIC_API_KEY` is configured; **falls back automatically to a local, rule-based analysis of your own data when no key is set**, so the feature works fully on a free deployment with zero ongoing cost. The UI labels which mode produced a given insight — it never claims local analysis is the AI.
- **No backend required.** Entries persist in `localStorage`; the only network call is the insight request.

## Deployment

This is deployed on Vercel as a static site + one serverless function (`api/insight.js`) that proxies the AI insight request, keeping the Anthropic API key server-side. See [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) for the full setup (GitHub → Vercel import → environment variable → deploy).

## Getting started (local development)

### Run it locally

No build step required for the static parts:

```bash
python3 -m http.server 8000
# or: npx serve .
```

Open `http://localhost:8000`. Everything works except the **AI insights** tab — that calls `/api/insight`, a Vercel serverless function, which a plain static server can't run. To test that too, use the Vercel CLI instead (see [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md#local-development-with-the-function-working)):

```bash
npm install -g vercel
cp .env.example .env.local   # then paste your real Anthropic API key into .env.local
vercel dev
```

### Run the tests

The test suite uses Node's built-in test runner — no dependencies to install.

```bash
npm test
# or directly:
node --test tests/*.test.js
```

40 tests cover the calculation engine, date utilities, and AI response validation (see [Testing](#testing) below for what's intentionally *not* covered and why).

## Project structure

```
.
├── index.html              # semantic HTML shell
├── css/
│   └── styles.css          # all styling
├── js/
│   ├── app.js               # entry point — wires state + events
│   ├── emissionFactors.js    # pure calculation logic + reference data
│   ├── dateUtils.js          # pure date helpers
│   ├── storage.js            # localStorage wrapper with validation
│   ├── demoData.js           # first-run seed data
│   ├── ui.js                 # DOM rendering (textContent only, no innerHTML)
│   ├── aiInsight.js          # calls /api/insight, validates response shape
│   └── localInsight.js       # free, on-device fallback insight engine (no API key needed)
├── api/
│   └── insight.js            # Vercel serverless function — holds the real API key, proxies to Anthropic
├── tests/
│   ├── emissionFactors.test.js
│   ├── dateUtils.test.js
│   └── aiInsight.test.js
├── docs/
│   ├── ARCHITECTURE.md
│   ├── METHODOLOGY.md
│   └── DEPLOYMENT.md
├── .env.example                  # documents the required ANTHROPIC_API_KEY var
└── .github/workflows/test.yml   # CI: runs the test suite on every push/PR
```

## Security notes

- All dynamic content is rendered via `textContent`/`createElement`, never `innerHTML` — see `js/ui.js`. This removes the main XSS vector for an app that displays both user-entered strings and AI-generated text.
- Data read back from `localStorage` is validated record-by-record before re-entering app state (`js/storage.js`) — it is treated as untrusted input, not as a guaranteed-safe cache.
- The AI response is parsed with `JSON.parse` only (never `eval`) and validated against an expected shape before being trusted by the UI (`js/aiInsight.js`), and again server-side before being forwarded (`api/insight.js`).
- **The Anthropic API key never reaches the browser.** The frontend calls our own `/api/insight` serverless function (same origin, no key); that function reads the key from a server-side environment variable, calls Anthropic, and returns only the validated insight JSON. See `api/insight.js` and [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).
- `api/insight.js` rebuilds the prompt server-side from structured, validated entry data rather than accepting an arbitrary prompt string from the client — this prevents the endpoint being used as an open proxy to send arbitrary text under our API key. It also caps the number of entries accepted per request as a defensive limit against bill-running abuse.

## Accessibility notes

- Semantic landmarks (`<header>`, `<main>`, `<footer>`, `<nav>`), a skip-to-content link, and proper heading hierarchy.
- All interactive elements are real `<button>`/`<select>`/`<input>` elements with visible focus rings (`:focus-visible`), not `<div onclick>`.
- Tabs follow the ARIA tabs pattern (`role="tablist"`/`"tab"`/`"tabpanel"`, `aria-selected`).
- Dynamic regions (totals, lists, AI insight) use `aria-live="polite"` so screen-reader users hear updates.
- `prefers-reduced-motion` is respected — all transitions/animations are disabled for users who request it.
- Form inputs that are visually implied by icons still have real, associated `<label>` text (visually hidden, not removed from the accessibility tree).

## Testing

What's tested: pure calculation logic (`emissionFactors.js`), pure date logic (`dateUtils.js`), and the AI module's non-network logic — prompt construction and response-shape validation (`aiInsight.js`).

What's intentionally not unit-tested here: DOM rendering (`ui.js`) and the live network call in `aiInsight.fetchInsight`. Testing DOM rendering meaningfully requires a browser-like environment (jsdom or a real browser), and testing a live network call either requires mocking `fetch` or hitting a real API in CI — both are reasonable next steps but add dependencies/CI cost that didn't fit this project's "zero dependency" constraint. The functions most likely to contain real bugs (emission math, date-boundary handling, response validation) are exactly the ones covered.

## License

MIT — see [`LICENSE`](LICENSE).
