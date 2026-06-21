# Deployment (Vercel)

The app is a static frontend (`index.html` + `css/` + `js/`) plus one serverless function (`api/insight.js`) that proxies the AI insight request so the Anthropic API key stays server-side and is never shipped to the browser.

## Two ways to deploy — both fully free for Vercel hosting

| | AI insights powered by | Cost |
|---|---|---|
| **Option A: No API key** | `js/localInsight.js` — a rule-based engine that analyzes your real entries on-device | $0, no Anthropic account needed |
| **Option B: With API key** | Claude, via `api/insight.js` | Vercel hosting is still free; Anthropic API usage is billed pay-as-you-go (a few cents for typical demo usage) |

**You do not need an Anthropic API key to deploy this for free.** If `ANTHROPIC_API_KEY` isn't set, `api/insight.js` returns a 503 and the frontend automatically falls back to the local engine — the AI Insights tab still works end-to-end, it's just labeled "on-device analysis" instead of showing the Claude-generated note. Skip straight to step 3 below if you want the zero-cost path; you can add the key later without any code changes.

## Why a proxy is needed (if you do add a key)

The frontend cannot call `api.anthropic.com` directly with a hardcoded key — anyone could open dev tools, read the key out of the page source, and use it on your bill. `api/insight.js` solves this: the browser calls `/api/insight` (same origin, no key), the serverless function reads the real key from a server-side environment variable, calls Anthropic, validates the response, and returns just the insight JSON.

## One-time setup

### 1. Push the repo to GitHub
If you haven't already:
```bash
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/carbon-ledger.git
git push -u origin main
```

### 2. Get an Anthropic API key
Create one at [console.anthropic.com](https://console.anthropic.com) under **API Keys**. Keep it private — don't paste it into any file in this repo.

### 3. Import the repo into Vercel
1. Go to [vercel.com](https://vercel.com) → **Add New → Project**.
2. Import your GitHub repo.
3. Framework preset: choose **"Other"** (this is a static site + serverless functions, no framework build step needed). Leave the build command empty and output directory as the repo root.
4. **Environment variable is optional.** If you want the real Claude-powered insights (Option B above), add it now:
   - **Settings → Environment Variables**
   - Name: `ANTHROPIC_API_KEY`
   - Value: your real key
   - Environment: select all (Production, Preview, Development)

   If you're going with the free path (Option A), skip this — leave no environment variable set, and the app will automatically use the local insight engine instead.
5. Click **Deploy**.

Vercel will give you a live URL like `https://carbon-ledger-yourname.vercel.app`. The serverless function at `/api/insight` is deployed automatically — anything in the `api/` folder becomes a route with the same name.

## Local development with the function working

The static parts work with any static server, but to test the AI insight button locally (not just on Vercel), use the Vercel CLI, which runs your serverless functions locally too:

```bash
npm install -g vercel
cp .env.example .env.local
# edit .env.local and paste your real key
vercel dev
```

This serves the whole app (frontend + `/api/insight`) on `http://localhost:3000`, matching production behavior.

## Verifying it worked

1. Open the deployed URL.
2. Go to the **AI insights** tab.
3. Click **"Get my insight"**.
4. You should see a generated insight within a few seconds. If you instead see an error message, check:
   - Vercel dashboard → your project → **Deployments → [latest] → Functions → api/insight** → logs, for the actual error.
   - That `ANTHROPIC_API_KEY` is set for the environment you're testing (Production vs. Preview).

## Redeploying after changes

Any push to `main` triggers an automatic redeploy on Vercel. No extra steps needed.
