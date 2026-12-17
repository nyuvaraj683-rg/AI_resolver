# PathFinder — Career Guidance & Job Recommendations

A local-first career exploration workspace built with React + Vite, IndexedDB persistence (`WebsiteLocalDatabase`), Web Crypto PBKDF2-SHA-256 authentication, and a Light / Dark / System theme engine.

## Deploy Directly to Vercel from GitHub

This repository is pre-configured via `vercel.json` at the project root so no manual build settings or root-directory overrides are required:

1. Push this repository to GitHub.
2. In Vercel, click **Add New → Project** and import your GitHub repository.
3. Keep the default **Root Directory** (`./`) and click **Deploy**.

`vercel.json` automatically configures:
- **Install Command:** `npm install`
- **Build Command:** `npm run build`
- **Output Directory:** `ai-career-guidance/frontend/dist`
- **SPA Rewrites:** Routes client paths (`/dashboard`, `/careers`, `/jobs`, `/resume`, `/assistant`, `/profile`, `/settings`, `/login`, `/register`) to `/index.html` without 404s.
- **Security & Cache Headers:** `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, and immutable caching for `/assets/*`.

No environment variables or external database services are required for Vercel deployment—accounts, profiles, preferences, and saved opportunities run locally in the visitor's browser via IndexedDB.

## Project Structure

- `vercel.json` — Root Vercel build, SPA rewrite, and header configuration
- `package.json` — npm workspace root (`build`, `dev`, `start`, `lint`)
- `ai-career-guidance/frontend/` — React + Vite application (`src/`, `public/`, `dist/`)
- `ai-career-guidance/backend/` — Optional Express host server for local full-stack/static serving on port `3000`

## Local Development

```bash
npm install
npm run dev
```

Or build only the static production bundle:

```bash
npm run build
```
