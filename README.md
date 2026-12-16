# NotifyHub website

The landing page for [NotifyHub](https://github.com/imanali2237/notifyhub): what
it is, how it works, and a live demo that runs in the browser.

A static site built with [Astro](https://astro.build), plus one React component
for the interactive demo. No server, no database, no API keys.

## Run it locally

Needs Node.js 22.23.4 or newer.

```bash
npm install
npm run dev        # http://localhost:4321, reloads as you edit
npm run build      # type-check, then build into dist/
npm run preview    # serve the built site, exactly as Vercel will
```

## Deploy to Vercel

Live at **https://notifyhub-website.vercel.app**. Deploys are automatic
(`.github/workflows/deploy.yml`):

| When | What happens |
|---|---|
| Pull request | Type-check and build, then a **preview deployment**; its URL is posted on the PR |
| Push to `main` | Type-check and build, then **production** |
| Actions tab → "CI / Deploy" → Run workflow | Deploy `main` again by hand |

The workflow needs three repository secrets (Settings → Secrets and variables
→ Actions): `VERCEL_TOKEN` (from https://vercel.com/account/tokens),
`VERCEL_ORG_ID` and `VERCEL_PROJECT_ID` (both in `.vercel/project.json` after
`npx vercel link`).

`vercel.json` tells Vercel it's an Astro site (build with `npm run build`,
serve `dist/`). If you ever change the URL (e.g. a custom domain), update
`site` in `astro.config.mjs` so link previews use the right image.

Deploying by hand still works: `npx vercel@68.0.0 --prod`.

## What's where

| File | What it is |
|---|---|
| `src/pages/index.astro` | The page: puts the sections in order |
| `src/components/Hero.astro` | Headline, install command, demo video |
| `src/components/LiveDemo.tsx` | The interactive shop, bell, inbox, log and mailbox (simulated) |
| `src/components/HowItWorks.astro` | The flow diagram and the three ideas behind it |
| `src/components/CodeShowcase.astro` | Node and React code side by side |
| `src/components/Features.astro` | Feature cards and "small on purpose" |
| `src/components/GetStarted.astro` | Three steps to run it, and the final call to action |
| `src/links.ts` | Every link to GitHub, docs and npm, in one place |
| `src/styles/global.css` | Colours, type and spacing (dark and light themes) |
| `public/` | Demo video, video poster, social image and favicon |

The live demo is a simulation: nothing leaves the browser. Its routes,
status codes and steps match the real NotifyHub (`202` for a new trigger,
`200` + `"duplicate"` for a repeated idempotency key, failover from Brevo to
SMTP on a timeout).

## Notes

- **Astro telemetry:** the Astro CLI sends anonymous usage data while you
  develop. Turn it off with `npx astro telemetry disable`. The website itself
  has no tracking or analytics.
- **`npm audit`** reports 4 moderate issues in `css-what`, which Astro uses
  only at build time to optimise SVGs. It never runs in visitors' browsers.
  The fixed release (`css-what` 8.1.0) is from 2026-12-02. Update once it's
  two weeks old.
