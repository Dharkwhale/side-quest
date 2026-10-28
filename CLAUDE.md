# Side Quest — frontend

## What this is

Side Quest is a mobile-first PWA where players browse, join and create
real-world quests across Lagos on a Candy Crush-style winding map.

This repo is **frontend only** for now, built against a mock API.

## Sources of truth

- `docs/PRD.md` — scope, screens, data model, API surface. Read the sections
  each milestone names before planning.
- `docs/prototype.html` — the visual reference. Match its layout, colours,
  spacing, shadows, fonts and animations exactly.
- When they disagree: **behaviour → the PRD wins. Looks → the prototype wins.**

## Stack

Ask before adding any library not listed here.

- Next.js 16 (App Router), React, TypeScript (strict)
- Tailwind CSS v4
- TanStack Query (server state), Zustand (local state)
- React Hook Form + Zod
- Serwist (PWA), canvas-confetti
- Vitest
- Node 22

**Package manager: npm only.** Never use pnpm or yarn, and never commit
another lockfile.

## Next.js 16 notes (newer than most training data)

- Route protection lives in `src/proxy.ts` exporting `proxy()`, not
  `middleware.ts`.
- `params` and `searchParams` are Promises in pages and layouts; await them.
  `cookies()` and `headers()` are async too.
- Turbopack is the default bundler.
- `next lint` no longer exists; the `lint` script runs ESLint directly.
- If unsure about an API, check the Next.js 16 docs (bundled at
  `node_modules/next/dist/docs/`) before writing code. Don't guess from
  Next.js 14/15 patterns.

## Folder layout

```text
src/
├── app/
│   ├── (player)/        discover, map, create, mine; its layout holds the
│   │                    header and bottom nav
│   ├── (fullscreen)/    quests/[id] and quests/[id]/edit; no bottom nav
│   ├── (auth)/          sign-in, sign-up, verify, magic, forgot, reset
│   ├── admin/           admin area with its own layout
│   └── dev/             dev-only playgrounds
├── components/
│   ├── candy/           CandyNode, CandyRoad, RouteMap, WorldMap, MiniMap,
│   │                    CandyButton, Chip, Sheet, Toast
│   ├── shell/           player frame: PlayerHeader, BottomNav, AuthHeaderActions
│   ├── auth/            SignIn, SignUp, Verify, Magic, Forgot, Reset screens
│   ├── discover/        Discover feed: DiscoverFeed, FilterChips,
│   │                    QuestCard, QuestCardSkeleton
│   ├── quest/           quest page: QuestDetailScreen, QuestHero,
│   │                    QuestFooter, StopSheet, TrophySheet
│   ├── map/             quest map: QuestMapScreen, MySuggestions,
│   │                    PlaceSheet, SuggestSheet
│   ├── create/          Create and Edit: CreateScreen, EditQuestScreen,
│   │                    QuestBuilder, RouteCard, StopPicker, questForm,
│   │                    runItBack, useRunItBack
│   ├── mine/            My quests: MyQuestsScreen
│   ├── admin/           admin-only UI: AdminShell, AdminDrawer, StopEditor,
│   │                    ReviewQueue, StopsScreen, QuestsScreen, CheckInsScreen
│   └── dev/             dev-only UI
├── lib/
│   ├── api/             types.ts, client.ts, mock/, http/ (later)
│   ├── queries/         TanStack Query hooks, one file per resource
│   ├── stores/          Zustand stores
│   ├── history.ts       Past vs upcoming split for My quests
│   ├── geo/             useCheckIn (GPS check-in)
│   ├── auth/            session, live Auth API, requireAuth, returnTo;
│   │                    role.ts, requireAdmin (admin gate)
│   ├── a11y/            useFocusTrap for sheets, drawers and menus
│   ├── share.ts         share sheet with copy-link fallback
│   ├── tokens.ts        category colours and design tokens
│   └── devtools.ts      devToolsEnabled flag
└── proxy.ts             route protection
```

## Session workflow

Every prompt I send is one milestone and names its branch.

1. **Plan first.** Wait for my approval before touching any file.
2. **Use the named branch.** Check it out if it already exists; otherwise
   create it locally from an up-to-date `main`. If `git status` is not
   clean, stop and tell me. Do not create a second branch for the same
   milestone.
3. **Stay in scope.** Work only on that milestone. List anything outside it
   at the end instead of doing it.
4. **Before finishing**, `npm run lint`, `npm run build` and `npm test` must
   all pass. Fix every failure; never skip or disable a check.
5. **Do not commit, push, open a PR, or merge.** I handle all GitHub
   (commits, push, PR, merge) myself. Leave the working tree ready for me.
6. **End with:** a summary of what changed, anything you skipped, and a
   numbered list of what I should check on my phone.

**Never commit to `main`. Never merge.**

## Code rules

### Data flow

- Screens never import mock data. They call hooks in `src/lib/queries`,
  which call the API client. Only `src/lib/api/mock` knows mock data.
- While `NEXT_PUBLIC_API_MODE` is `mock`, data lives in the browser, so
  data-driven screens are client components fetching through TanStack Query.
  Never call the API client from a server component; render a skeleton on
  the server instead.
- `src/lib/api/types.ts` mirrors the PRD data model and API surface.

### Dev tools

- Dev-only features (the `/dev` pages, the dev menu) check `devToolsEnabled`
  from `src/lib/devtools.ts`, never `NODE_ENV`, because Vercel previews build
  in production mode.

### Naming

- "Side Quest" is a working name. Always use `APP_NAME` from
  `src/lib/tokens.ts`; never hardcode the name in UI text, metadata or the
  manifest.

### Design and layout

- Player screens use the candy tokens. Admin screens use the admin palette
  from the PRD "Admin area" section. Never mix them.
- **Where this file conflicts with my global defaults, this file wins:**
  - Player screens are one centred 440 px column at every width, with no
    tablet layout.
  - Titles may use `clamp()` with the prototype's size as the maximum.
  - The admin area has its own desktop layout.
- Mobile first: design at 390 px wide, max content width 440 px.
- Respect safe-area insets.
- Tap targets at least 44 px.
- Form inputs at least 16 px font so iOS doesn't zoom.
- Honour `prefers-reduced-motion`.
- Player screens support light and dark; admin is light only.

### Accessibility

- Real buttons and links, labels on inputs, visible focus states,
  `aria-pressed` on toggles.

## Don't

- Don't build the real backend, auth or database yet.
- Don't add a map SDK. The map is our own SVG.
- Don't edit anything in `docs/` except `docs/ai-memory/`.
