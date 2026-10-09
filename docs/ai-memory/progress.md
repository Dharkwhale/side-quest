# Progress

Newest first. One entry per milestone: what landed, decisions worth
remembering, and what's next.

## Milestone 1: Foundations (`feat/foundations`)

**Landed**
- Libraries: TanStack Query, Zustand, React Hook Form + Zod (+ resolvers),
  canvas-confetti. Vitest (jsdom, `@/` alias) with `npm test` / `npm run test:watch`.
- Node 22: `engines >=22`, `.nvmrc`, `@types/node@22`.
- Baloo 2 (500–800) via `next/font/google` as `--font-baloo`, with the
  prototype's fallback stack.
- `globals.css`: prototype player tokens with dark values; Tailwind
  utilities via `@theme inline` (`bg-card`, `text-ink`,
  `border-card-edge`, …); admin palette under `.admin-theme`; sky-gradient
  body with safe-area padding.
- `src/lib/tokens.ts`: `CATEGORIES`, `DECORATIONS`, `REGIONS`,
  `STOP_ICONS`, `APP_NAME`, `THEME_COLOR`.
- `src/lib/devtools.ts`: `devToolsEnabled`, tested.
- Placeholder routes: `/discover`, `/map`, `/create`, `/mine`, `/admin`,
  `/quests/[id]`, `/quests/[id]/edit`. `/` redirects (307) to `/discover`.
- `Providers` (QueryClient: staleTime 30 s, retry 1) in the root layout.
- Folder skeleton (`.gitkeep`), `.env.example`, CI on every PR into main.
- README rewritten for this project; starter SVGs removed. CLAUDE.md now
  allows edits under `docs/ai-memory/`.

**Decisions**
- `font-baloo` is a `@utility`, not a `@theme` key: next/font already owns
  `--font-baloo`, and reusing the name in `@theme` would make it
  reference itself. `--font-sans` points at it, so Baloo is the default.
- Cache Components is **off**. The scaffold shipped `cacheComponents` and
  `partialPrefetching` enabled; both were removed (the second requires the
  first). Data comes from a browser-side mock API through TanStack Query,
  so there's no server data to cache. Pages `await params` directly.
  Revisit in phase 2 only if server-rendered data needs caching.
- Dev tools: on only when `NEXT_PUBLIC_DEV_TOOLS === "true"`, and forced
  off when `NEXT_PUBLIC_VERCEL_ENV === "production"`. Never `NODE_ENV`.
- No `(player)` / `(fullscreen)` layouts yet; milestone 4 adds the
  player layout with the header and bottom nav.
- **Lockfile: regenerate with npm 10** (`npx npm@10 install`, run twice
  until stable), not the local npm 11. npm 11.6 drops optional platform
  bindings (rolldown, lightningcss), and a single fresh install
  mis-places `ajv@6` (optional `ajv@^8` peer from `@hookform/resolvers`),
  so `npm ci` fails. Check with `npm ci` before committing a lock change.

**Known gaps**
- `npm audit`: 5 high findings, all `braces` via `eslint-config-next`
  (dev-only lint tooling). The only offered fix downgrades to
  eslint-config-next 14, so it's left open.

**Next:** Milestone 2.
