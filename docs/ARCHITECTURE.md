# Architecture

## Overview

The Carbon Ledger is a static, client-side web app with no build step and no backend. All state lives in the browser (`localStorage`); the only network call is a single request to the Anthropic Messages API to generate a personalized insight.

```
index.html
  ├─ css/styles.css            (all styling, no inline styles)
  └─ js/app.js                  (entry point — wires everything together)
       ├─ js/emissionFactors.js (pure data + calculation, no DOM/network)
       ├─ js/dateUtils.js       (pure date helpers, no DOM/network)
       ├─ js/storage.js         (localStorage read/write + validation)
       ├─ js/demoData.js        (seed data for first-run demo)
       ├─ js/ui.js              (all DOM rendering — safe, accessible)
       └─ js/aiInsight.js       (builds prompt, calls API, validates response)
```

## Design principles behind the split

**Pure logic is isolated from I/O.** `emissionFactors.js` and `dateUtils.js` have no dependency on `window`, `document`, `fetch`, or `localStorage`. This is why they can be unit tested directly under Node with zero mocking (see `tests/`).

**Every I/O boundary is wrapped and validated.**
- `storage.js` never trusts what comes back from `localStorage` — it's parsed and validated record-by-record (`isValidEntry`) before re-entering app state. A corrupted or tampered value in storage degrades to "treat as empty" rather than crashing the app or injecting bad data downstream.
- `aiInsight.js` never trusts the AI response as code or markup — it strips code-fence artifacts defensively, parses with `JSON.parse` (never `eval`), and validates the resulting object's shape (`isValidInsight`) before the UI is allowed to render it.

**Rendering never uses `innerHTML`.** `ui.js` builds every DOM node with `createElement`/`textContent`. Any string that originated from user input (a logged "detail") or from the AI response is inserted as text, never as markup — this removes the main XSS vector an app like this would otherwise have (a malicious AI response or a tampered-with localStorage entry could otherwise inject a `<script>` tag via `innerHTML`).

**State lives in one place.** `app.js` owns a single `state` object (`selectedCategory`, `entries`). All renders are derived from that state; there's no duplicate state hiding in the DOM.

## Data flow: adding an entry

1. User picks a category → `ui.renderCategoryGrid` calls back into `app.js`, which updates `state.selectedCategory` and re-renders the form.
2. User picks a detail + quantity → `ui.renderEstimatePreview` calls `emissionFactors.calculateEmission` to show a live estimate.
3. User clicks "Add" → `app.handleAddEntry` validates the quantity, calls `calculateEmission` again (defensively, not trusting the preview's cached value), pushes a new entry into `state.entries`, persists via `storage.saveEntries`, and re-renders all views.

## Data flow: generating an AI insight

1. User clicks "Get my insight" → `app.handleGenerateInsight` filters `state.entries` to the last 7 days (`dateUtils.filterLastNDays`).
2. `aiInsight.fetchInsight` sends those raw entries as JSON to our own `/api/insight` endpoint — a Vercel serverless function (`api/insight.js`), not Anthropic directly. The browser never holds or sends an API key.
3. `api/insight.js` validates the incoming entries' shape, rebuilds the prompt server-side, calls the Anthropic Messages API using a key read from a server-side environment variable, validates the model's response shape, and returns only the validated insight JSON.
4. Back in the browser, `aiInsight.fetchInsight` validates the response shape again (defense in depth) before returning it to `app.js`.
5. On success, `ui.renderInsightResult` renders the validated fields as text nodes. On any failure (network, malformed JSON, unexpected shape, missing server config), `ui.renderInsightError` shows a plain-language error — the user is never shown a raw stack trace or left with a stuck spinner.

See [`DEPLOYMENT.md`](DEPLOYMENT.md) for why this proxy exists and how to configure it.

## Why no framework / no build step

For a project this size, a framework's main benefit (component reuse, virtual DOM diffing) doesn't outweigh its cost here (build tooling, dependency surface, harder-to-audit bundle). Plain ES modules loaded via `<script type="module">` give us real module boundaries and tree-shakeable imports without any build step — `index.html` can be opened directly or served by any static file server, and there is no `npm install` required to run the app itself (only to run the test suite, and even that uses zero external dependencies — see `package.json`).
