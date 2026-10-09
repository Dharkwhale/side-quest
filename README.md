# Side Quest

A mobile-first PWA where players browse, join and create real-world quests
across Lagos, shown as a Candy Crush-style winding map. "Side Quest" is a
working name. Read it from `APP_NAME` in `src/lib/tokens.ts`, never hardcode it.

This repo is the **frontend**, built against a mock API. The real backend
(Neon Postgres, Drizzle, Auth.js) comes in phase 2 behind the same interface.

- Product spec: [`docs/PRD.md`](docs/PRD.md)
- Visual reference: [`docs/prototype.html`](docs/prototype.html), open it in a browser
- Progress log: [`docs/ai-memory/progress.md`](docs/ai-memory/progress.md)

## Requirements

- Node.js 22 or newer (`.nvmrc` pins 22)
- **npm only.** Don't use pnpm or yarn, and don't commit another lockfile.

## Getting started

```sh
npm ci
cp .env.example .env.local
npm run dev
```

Open <http://localhost:3000>. It redirects to `/discover`.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server (Turbopack) |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npm run lint` | ESLint |
| `npm test` | Vitest, single run |
| `npm run test:watch` | Vitest in watch mode |

CI runs `npm ci`, lint, test and build on every pull request into `main`.

## Environment variables

Both are public (`NEXT_PUBLIC_`), so they end up in the browser bundle.
Never put a secret under that prefix.

| Variable | Values | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_API_MODE` | `mock` (now), `http` (phase 2) | Which API adapter the app uses |
| `NEXT_PUBLIC_DEV_TOOLS` | `true` / unset | Enables the dev menu and `/dev` pages |

### Mock API

While `NEXT_PUBLIC_API_MODE=mock`, data lives in the browser. Screens never
import mock data. They call TanStack Query hooks in `src/lib/queries`, which
call the API client in `src/lib/api`. Only `src/lib/api/mock` knows the mock
data, so switching to `http` replaces one adapter without changing screens.

### Dev tools

Dev-only features check `devToolsEnabled` from `src/lib/devtools.ts`, never
`NODE_ENV`, because Vercel previews build in production mode. It's on only
when `NEXT_PUBLIC_DEV_TOOLS` is `"true"`, and it's always off when
`NEXT_PUBLIC_VERCEL_ENV` is `"production"`. On Vercel, set
`NEXT_PUBLIC_DEV_TOOLS` for Preview and Development only, never Production.

## Project layout

```text
src/app/(player)/      discover, map, create, mine
src/app/(fullscreen)/  quests/[id], quests/[id]/edit (no bottom nav)
src/app/admin/         admin area, own layout and palette
src/components/        candy/, admin/, dev/
src/lib/               api/, queries/, stores/, tokens.ts, devtools.ts
```

## Updating the lockfile

Generate `package-lock.json` with npm 10, the version Node 22 ships and CI
uses: `npx npm@10 install`, run twice until it stops changing. Then confirm
with `npm ci`. npm 11 drops the per-platform binaries that Vitest needs on
Linux CI. The reasons are in `docs/ai-memory/progress.md`.

## Deploying

The plan (PRD, "Tech stack and architecture") is Vercel: a preview deploy
for every branch, and production on merge to `main`.
