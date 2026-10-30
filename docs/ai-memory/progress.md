# Progress

Newest first. One entry per milestone: what landed, decisions worth
remembering, and what's next.

## Admin sign-in (`feat/admin-sign-in`)

**Landed**
- `/admin/sign-in` — admin-palette email/password login (same Auth API).
  After login, `/me` must return `role: admin` or the form shows
  “This account isn’t an admin.”
- Console under `admin/(console)/` wrapped in `AdminAuthGate` (live role;
  mock role cookie still unlocks the shell when DEV_TOOLS is on).
- `proxy.ts` no longer redirects `/admin` via the mock cookie (that blocked
  real admins on Vercel). JWT role is enforced in the gate + admin API.

**Next**
- Optional: promote/invite admins in-app; seed your user as `admin` in the DB.

## Hybrid live API §7 — admin (on `main`)

**Landed**
- Live admin via `src/lib/api/http/admin.ts`: suggestions queue /
  approve / reject, stops list + upsert, quests list + hide, unverified
  check-ins + approve. Hybrid routes all of these when API_BASE is set.
- Reject labels ↔ wire codes (`not_public`, `already_a_stop`, …) in
  `rejectReasons.ts`; `/me` suggestion reject reasons decode the same way.
- Approve / reject / check-in-approve return slim API bodies; mappers
  synthesize enough for existing toasts / invalidateQueries.

**Needs**
- Signed-in user with live `role: admin` (mock role cookie won’t auth these).

**Next**
- Hybrid live API surface complete for Postman player + admin. Further
  endpoints only if the API gains them.

## Hybrid live API §6 — suggestions create (on `main`)

**Landed**
- Live `POST /api/v1/suggestions` via `createSuggestion` in
  `src/lib/api/http/suggestions.ts`. Hybrid routes create through live;
  list stays on live `GET /me` (Your suggestions).
- Live regions keep numeric `apiId` so the form's slug area id can resolve
  to wire `area_id`. Shared `mapApiSuggestion` for me + create responses.
- Server owns duplicate / pending-limit errors (no client-side live-stop
  pre-check).

**Out of scope**
- Admin queue / approve / reject (§7). Approving still won't put a stop
  on the live map until then.

**Next**
- §7 Admin when asked.

## Hybrid live API §5 — create / edit / delete (on `main`)


**Landed**
- Live `POST/PATCH/DELETE /api/v1/quests` via `toApiCreateQuestBody` /
  `toApiUpdateQuestBody`, `createQuest` / `updateQuest` / `deleteQuest` in
  `src/lib/api/http/quests.ts`. Hybrid client routes those through when
  `NEXT_PUBLIC_API_BASE_URL` is set.
- Create/update responses map as quest detail; delete expects 204.
- `photo` → wire `photography`; optional `based_on_quest_id` and per-stop
  tips only when non-empty.

**Decisions**
- Stops on create must be live stop UUIDs (empty local seed under live API).
- Edit still only while nobody else has joined (server enforces).

**Next**
- §6 Suggestions, then §7 Admin, when asked.

## Auth screens + live Auth API (`feat/auth`)


**Landed**
- Candy auth under `src/app/(auth)/`: sign-in (layout B), sign-up,
  verify code, magic link, forgot password, reset password. Light + dark
  via player tokens.
- Live Auth client (`src/lib/auth/api.ts`) against
  `NEXT_PUBLIC_API_BASE_URL` (Render). JWT in Zustand/`localStorage`,
  sent as `Authorization: Bearer`.
- Soft-gate on Join / leave / publish / suggest → `/sign-in?next=…`,
  then return to the same page for a second tap. Discover/quests stay
  browsable as a guest.
- Header **Sign in** / **Sign out**.
- **PRD delta (product):** email/password sign-up is allowed (verify
  code before session). Magic link + Google remain. Passwords are in
  scope contrary to the older “no passwords” PRD line — recorded here,
  `docs/PRD.md` not edited unless asked.

**Decisions**
- Quests/check-ins still use the mock adapter this milestone; Auth is
  the first live surface. Full HTTP adapters follow.
- Confirm password is client-only; API gets `name`, `email`, `password`.

**Next**
- Wire Quests / Me / etc. to HTTP with the same Bearer token.
- Confirm CORS / Google + magic-link redirect origins for localhost and
  production.

## Milestone 10: Quest history and Run it back (`feat/history`)

**Landed**
- **Past on My quests.** `src/lib/history.ts` splits `GET /api/me` on the
  client: a scheduled quest ends once its day is over; a self-paced one
  once `myCompletedAt` is set. Ended created/joined quests (invite-only
  included) move into "Past", newest first, with "✓ Completed" or
  "Not completed". Empty copy: "Quests you've finished will show up here."
  No new API surface — existing `createdQuests` / `joinedQuests` were enough.
- **Run it back.** On every Past card and on a past quest's footer. Prefills
  Create with live stops in order (tip + time), name, plan, type, budget,
  duration, visibility and max players; date and WhatsApp stay empty.
  Draft in progress → "Replace your current draft?" ("Keep my draft" /
  "Replace"). Archived stops are dropped; Create shows
  "N stop(s) … no longer available". Publish still needs ≥2 stops.
- **`basedOnQuestId`.** On the quest type, create schema/draft and mock.
  Set when the draft came from Run it back. Publishing always creates a
  new quest; the original is untouched. Quest page shows
  "Based on <title> by @handle" only when the original's creator is
  someone else (and the origin is still listed).
- **Seed.** `q-jollof` ("Sunday jollof tour", You, date passed, one stop
  archived) and `q-sunset` ("Lekki sunset loop", Bayo, You joined and
  completed). Storage key bumped to `sq-mockdb-v5`.
- **Create flow script.** `scripts/create-screenshots.mjs` covers Past,
  Run it back, the dropped-stop note, replace-draft, Based on credit, and
  that the original stays unchanged.
- No points are awarded for publishing a copy.

**Decisions**
- Ended state is derived on the client from `/api/me`, not a past-list
  endpoint — keeps the mock thin until the backend phase.
- "Based on" compares creator handles after fetching the origin by id;
  invite-only / unlisted origins stay out of the credit line via the
  adapter's listed-origin rule.

**Known gaps / next**
- Public "Recently completed" feed and "Do this quest" stay for the
  backend phase (PRD).

## Fix: Create quest tester feedback (`fix/create-feedback`)

**Landed**
- **Visibility.** Quests have `visibility: "public" | "invite_only"`
  (`QUEST_VISIBILITIES` in `types.ts`).
  - The adapter's `isListed()` keeps invite-only quests (and hidden ones)
    off `getQuests` and off a stop's quest list. `getQuest` and `joinQuest`
    work as before, so the link opens the quest and players can join.
  - Create and Edit have a "Who can see it" toggle (aria-pressed chips).
    Public is the default.
  - My quests cards and the quest page show "🔒 Invite only".
  - The creator's footer button reads "Share invite link", using the same
    `shareLink` (Web Share, or copy with a "Link copied" toast). Public
    quests keep "Invite friends".
  - `/admin/quests` has a read-only Visibility column.
- **Budget.** `budgetText` is now `budget`, using `QUEST_BUDGETS`: `free`,
  `under_5k`, `5k_15k`, `15k_30k`, `over_30k` and `flexible` (the default).
  The "Budget per person" select shows the full labels from
  `budgetLabel()` ("₦5,000–₦15,000"). Cards and the quest page's Budget
  box show the short ones from `budgetShortLabel()` ("₦5k–₦15k"). Both
  live in `format.ts`.
- **Max players** replaces "Spots", with the hint "How many people can join,
  including you". The quest page reads "3 of 6 players".
- **Date picker:** `min` is now `nextQuarterHour(now)`, so past days grey
  out. The schema's "That time has passed" check stays as the fallback.
- Seed: the new invite-only quest `q-squad` ("Birthday beach squad", by
  You, with nobody else on it, so Edit works on it). Every old budget text
  maps to the closest band. Storage key is now `sq-mockdb-v4`.
- The draft store parses `visibility` and `budget` with `.catch()`, so
  drafts saved before this change still load (as Public and Flexible).
- `create-screenshots.mjs` checks the new defaults and that the
  invite-only seed is off Discover but opens by link.
  `quest-screenshots.mjs` reads "players".

**Decisions**
- **The creator counts toward Max players.** `createQuest` auto-joins the
  creator as `joined`, and `joinQuest` treats the quest as full once
  `joinedCount >= cap`. So 2–30 means you plus 1–29 others, and the hint is
  accurate. The range didn't change. Self-paced quests have no cap.
- **Contract change** (owner-requested; the PRD still says `budget_text`
  and has no visibility). **The phase-2 server must add `quests.visibility`
  and replace `budget_text` with the `budget` enum.**
- Every Create field after Type now has its own full-width row, so
  "₦15,000–₦30,000" isn't clipped at 390 px.

**Known gaps**
- Invite-only only works if the link is hard to guess. Mock ids are
  sequential (`q-12`). Phase 2 needs unguessable quest ids or an invite
  token.
- There's no quest search yet. Once there is, it has to use `isListed`
  too.

## Milestone 8: Admin area (`feat/admin`)

**Landed**
- **Role gating.** `src/lib/auth/role.ts` holds `MOCK_ROLE_COOKIE` and
  `resolveRole(cookie, devTools = devToolsEnabled)`. While dev tools are off,
  everyone is a player. Every place that reads the role goes through it:
  - the adapter's `currentRole()`, which also sets `getMe().user.role` and
    so drives the header link
  - `proxy.ts`
  - `requireAdmin`
- **Two-layer protection.**
  - `src/proxy.ts` (`matcher: ["/admin/:path*"]`) sends non-admins to
    `/discover` with a 307.
  - `src/lib/auth/requireAdmin.ts` (`await cookies()`, then `redirect`) runs
    in `app/admin/layout.tsx`.
  - Both carry `// TODO: replace with the real session role check.`
- **Admin shell** (`components/admin/AdminShell`):
  - 1024 px and up: a 240 px plum sidebar with a pending-count badge on
    Review queue and "← Back to app" at the bottom.
  - Below that: a plum top bar with the page title and a ☰ drawer. The
    drawer closes on Esc, a scrim tap, ×, link clicks and any route change,
    and returns focus to ☰.
  - Content sits on `admin-bg`, max 1100 px wide.
- **Admin tokens** in `globals.css`:
  - `--color-admin-*` utilities, plus warn, subtle, on-primary and scrim
    colours
  - `rounded-admin(-sm)` (12 / 8 px)
  - `w-admin-sidebar`, `max-w-admin-content`, `w-admin-drawer`
  - `.admin-theme` (light only, in `@layer base`) and a flat plum focus
    ring
  - The palette variables sit on `:root`, so drawers portaled to `<body>`
    can read them. `body:has(.admin-theme)` drops the sky gradient.
- `ToastProvider` takes `tone="admin"`, a flat toast with no candy shadow.
  The admin layout nests one, so admin screens call the same `useToast()`.
- `src/lib/a11y/useFocusTrap.ts` was extracted from `Sheet`, with no change
  in behaviour. `Sheet`, `AdminDrawer` and the admin menu all use it.
- **`StopEditor`** in an `AdminDrawer` (full-screen on phones, 440 px on
  the right from lg up) handles approve, edit and new.
  - `stopForm.ts` is pure and tested. `parseMapsLink` reads `@lat,lng` and
    `?q=` / `&q=` / `query=` (URL-decoded and range-checked).
  - Coordinates are typed as text and required. The icon picker uses
    `aria-pressed`. A partner needs a perk.
- **The four admin screens:**
  - `/admin`: the review queue, with approve, reject and four reasons
  - `/admin/stops`: search, Edit, Archive/Restore, a Partner toggle with an
    inline perk form, and New stop
  - `/admin/quests`: a Hide toggle
  - `/admin/check-ins`: Approve

  Each has loading, error with Retry, empty and success states. Tables
  scroll sideways inside their card on phones.
- `PlayerHeader` shows "🛠 Admin" on its own line, for admins only.
- `scripts/admin-screenshots.mjs [baseUrl]` takes admin screenshots at 390
  and 1280 px and runs 17 flow checks. All pass on `next start`.
- 318 tests in total (61 new), including the devtools-off cases for the
  adapter, proxy, `requireAdmin` and the header.

**Decisions** (owner-approved in the plan)
- **Approve keeps the suggestion's area and category.** The PRD approve body
  is lat, lng, icon, name and tip only, so they show read-only. Fix them
  after approval through Stops → Edit.
- **Contract change:** `AdminSuggestionView.duplicateOf` gains `areaName`,
  for "already a stop in <area>". **The phase-2 server must send it.**
- `CHECK_IN_XP` moved to `schemas.ts`, so screens can show it. The adapter
  re-exports it.
- `approveCheckIn` already did verify, +20 XP and `completeIfDone` (since
  M2). M8 only added tests: a non-final approval doesn't complete the
  quest, and the creator gets +30 QP when another player finishes.
- Vitest sets `NEXT_PUBLIC_DEV_TOOLS=true`, so tests run like a dev build.
  Tests for the off case `vi.mock("@/lib/devtools")`.
- Admin cards are `relative`. Without it, `sr-only` table headers escaped
  the scrolling card and widened the page on phones.
- The prototype's admin stats tiles were left out; the milestone didn't
  ask for them.

**Gaps closed**
- The M2 gap "sq-mock-role works in any build". With dev tools off, a build
  ignores the cookie: a 307 to /discover on every /admin route, checked
  with curl on a `NEXT_PUBLIC_DEV_TOOLS=false` build.

**Known gaps**
- **An empty `NEXT_PUBLIC_DEV_TOOLS=` does not override `.env.local`**
  (Next treats it as unset). To test "off" locally, set it to `false` or
  remove it from `.env.local`. Vercel has no `.env.local`, so unset means
  off there.
- Stop edits don't record who made them: `Stop` has no `reviewed_by`.
  Suggestions do record it.
- The admin's role check is still the mock cookie. Phase 2 must check the
  session role in `proxy.ts`, in `requireAdmin` and on every admin API
  route.
- `npm audit`: unchanged from M1.

**Next:** Milestone 9.

## Milestone 7: Create quest and My quests (`feat/create`)

**Landed**
- `src/components/create/`:
  - `questForm.ts`, which is pure and tested:
    - `questFormSchema({ now, keepScheduledAt })`
    - `toQuestInput`, `routeInput`, `fromQuest`, `fromDraft`, `toDraft`
    - `canPublish` and `publishHint`, using the prototype's copy
    - `toLocalInput`
  - `QuestBuilder`: the three cards (Your route, Pick stops, Quest
    details). It owns a React Hook Form and takes the route as controlled
    props. Pick stops opens the M6 `SuggestSheet`. A saved stop that's gone
    from the map leaves the route.
  - `RouteCard` holds the MiniMap and the ordered list with ↑ / ×.
    `StopPicker` has search, region groups, a 2-column tile grid with
    `aria-pressed`, number badges, disabling at 6, and loading, error,
    empty and no-match states.
  - `CreateScreen` shows a skeleton until mounted, because the draft lives
    in localStorage. After that every form change writes the draft
    (`setFields`, new in `createDraft.ts`). Publish clears the draft, fires
    confetti, toasts "Quest published" and opens the quest.
  - `EditQuestScreen` covers loading, not-found, error, locked (not the
    creator, or someone has joined) and the form. It saves, or deletes
    behind a confirmation sheet, then lands on /mine.
- `QuestHero` shows an "✏️ Edit" link when `canEdit`.
- `/mine` is `src/components/mine/MyQuestsScreen`. It has "Created by you"
  and "Joined" with the prototype's empty states, loading and error with
  Retry. `QuestCard` takes `showProgress`: a "2/4 stops" pill, or
  "✓ Completed".
- `useCreateQuest` puts the new quest first in the cached `me`.
  `useDeleteQuest` removes the quest from cached lists and `me` at once.
- `src/components/candy/field.ts`: the `.field` / `.check` classes, now
  shared by SuggestSheet and the builder.
- New tokens: `text-candy-region`, `text-candy-mini`,
  `rounded-candy-tile`, and the `tile-picked` utility.
- New constants in `schemas.ts`: `QUEST_DESCRIPTION_MAX`,
  `QUEST_SHORT_TEXT_MAX`.
- `scripts/create-screenshots.mjs [baseUrl]` compares the prototype and the
  app for Create and Mine at 390 px, light and dark. It runs 20 flow
  checks:
  - the draft survives a reload
  - a 3-stop publish opens the quest
  - Discover's order matches the feed rule
  - the new quest is first in Created by you
  - Edit and Delete work
  - another player's quest is locked

  All 20 pass on `next start`.
- 252 tests in total (39 new).

**Decisions** (the owner approved the plan)
- **Edit can change the route as well as the details.** Kept stops keep
  their `estTimeText` and quest-specific tip. Their tip is sent only when it
  differs from the stop's own tip. New stops get "~1 hr".
- **Self-paced quests have no cap.** A scheduled quest needs a date and
  time plus 2–30 spots. The prototype's "Date to be set" can't be stored by
  the API (`scheduledAt: null` means self-paced).
- **"Not in the past" is checked against now** in the form. The adapter
  still allows anything from the start of today. On Edit, a time that has
  already passed but wasn't changed still saves.
- Blank plan, budget and duration get the prototype's `publish()` defaults
  ("A N-stop … quest across Lagos.", "Not set", "Flexible"), so cards
  never show empty pills. Edit shows these defaults as blank again, so the
  plan line follows a changed route.
- Progress pills count **verified** check-ins only (the M5 rule).
- The toast says "Quest published", as in the milestone. The prototype adds
  "It's live in Discover".
- The WhatsApp field isn't in the prototype. It's an optional `.field`
  under Budget and Duration, validated with `WHATSAPP_URL_PATTERN`.
- **Deviation from the prototype:** the Spots column is 88 px instead of
  half the width, because a picked date and time was clipped at 390 px.
- Tiles within a region follow the area order, as on the quest map. The
  prototype lists them in insertion order.
- New folders `components/create/` and `components/mine/`, added to the
  CLAUDE.md folder map.

**Known gaps**
- Edit is gated on the client only (`canEdit`). The adapter enforces the
  rule as well (FORBIDDEN / CONFLICT), and the phase-2 server must too.
- Delete has no undo.
- `npm audit`: unchanged from M1.

**Next:** Milestone 8.

## Milestone 6: Quest map and Suggest a stop (`feat/quest-map`)

**Landed**
- `src/lib/stores/createDraft.ts`: `useCreateDraft`, a Zustand store
  persisted under `sq-create-draft` (version 1). It holds `stopIds` (max 6),
  `title`, `description`, `category`, `scheduledAt` (a datetime-local
  string), `selfPaced`, `cap`, `budget`, `duration` and `whatsappUrl`.
  - `addStop` returns `"added" | "exists" | "full"`. The other actions are
    `removeStop`, `moveStopUp` and `reset`.
  - Milestone 7 builds Create on it.
- `/map`: the page renders the title, then `src/components/map/`:
  - `QuestMapScreen`: the subtitle with the stop count and "You discovered
    N", the promo card, a gold "Suggest a stop" button, Your suggestions,
    the WorldMap (with loading, error, empty and success states), and the
    floating + button.
  - `MySuggestions`: Waiting for review, "Approved, +50 QP" (green), or Not
    added with the reason (red).
  - `PlaceSheet` and its `stopCredit()`: "added by {APP_NAME}", "discovered
    by @handle" or "discovered by you". Then the tip, the partner perk, the
    quests using the stop as links (loading, error, empty), and "Use in a
    new quest" or "Already in your route, open Create".
  - `SuggestSheet`: React Hook Form with `createSuggestionSchema` (the same
    schema the adapter uses). It has a live 0/140 counter, and maps
    DUPLICATE and LIMIT_REACHED onto the form.
- `areaName(id)` in `tokens.ts`. `SUGGESTION_QP` and
  `MAX_PENDING_SUGGESTIONS` moved to `schemas.ts`; the adapter re-exports
  them.
- New tokens:
  - colours: `--field`, `--field-ink`, `--err`, `--status-ok` and
    `--status-no` (each with an `-ink`)
  - type: `text-candy-promo`, `text-candy-fab`, `text-candy-sugg`
  - radii: `rounded-candy-promo`, `rounded-candy-status`
  - `shadow-candy-fab`
- `scripts/map-screenshots.mjs [baseUrl]`: prototype vs app at 390 px,
  light and dark, plus 12 flow checks (17 after the seed update):
  - 27 nodes, 4 banners and the subtitle count
  - the + button clears the nav
  - "Use in a new quest" opens /create, and the draft survives a reload
  - the duplicate's inline error
  - a valid suggestion shows as Waiting and survives a reload

  All pass on `next start`.
- 209 tests in total (26 new); 213 after the seed update.

**Decisions** (owner-approved in the plan)
- **DUPLICATE messages are the UI copy.** They read "<name> is already on
  the map" and "<name> is already in the review queue". The form shows
  `error.message` under the name. **The phase-2 server must send the same
  messages.**
- LIMIT_REACHED shows a fixed form-level line: "You have 5 suggestions
  waiting. Try again after they're reviewed." Any other error says
  "Couldn't send your suggestion. Try again."
- **Suggestion names are 3–40 characters** in the shared schema (it was
  2–60).
- The area select starts on "Choose an area" and must be picked. The
  prototype pre-selects Ikorodu, which would send wrong data.
- **The draft is parsed with Zod on rehydrate.** localStorage is
  user-editable, so a bad blob gives the empty draft, and repeated stop ids
  are dropped.
- `getMe().suggestions` is newest first, so a new suggestion leads the
  card.
- "Use in a new quest" on a full route toasts "Your route already has 6
  stops" and still opens Create, as in the prototype.
- The suggest form's fields and checkbox stay light in dark mode
  (`color-scheme: light`), as the prototype's do.
- New folder `components/map/`, added to the CLAUDE.md folder map.

**Seed update (owner request, same branch)**
- **The mock db key is now `sq-mockdb-v3`.** `loadDb` deletes v1 and v2.
- You have two reviewed suggestions:
  - **Bogobiri House** (Ikoyi, art) was approved. It's a new live stop in
    no quest, with `discoveredBy` set to you, so the map reads "You
    discovered 1" and "found by you". Your 340 QP is now 290 starting plus
    a +50 `suggestion` ledger row.
  - **Tafawa Balewa Sq** was rejected as "Already a stop".
- **New Afrika Shrine is credited to @tunde**, through an approved
  `s-shrine` suggestion and a +50 QP row for him, so every `discoveredBy`
  has an approval and a ledger entry behind it.
- Seeded reviews have `reviewedBy: null`, because the seed has no admin
  account.
- Totals: 9 quests, **28 stops**, and 7 suggestions (4 pending). 213 tests;
  the map script now runs 17 checks.

**Known gaps**
- `/create` is still the placeholder, so "Use in a new quest" lands on it.
- The Dev pill overlaps the map's bottom-left corner (dev-only, as on
  Discover).
- `npm audit`: unchanged from M1.

**Next:** Milestone 7 (Create).

## Milestone 5: Quest detail and check-in (`feat/quest-detail`)

**Landed**
- `src/app/(fullscreen)/layout.tsx`: a flat `--sky2` backdrop (fixed) with
  a 440 px column, no header and no nav. `/quests/[id]` is a server page
  that only awaits `params` and renders `QuestDetailScreen`.
- `src/components/quest/`:
  - `QuestDetailScreen`: loading skeleton, not-found (with a Discover
    link), error with Retry, success. It owns the open sheet.
  - `QuestHero`: back button, category pill, badge, title, stats, date bar,
    faces, and "N/M stops checked in" plus the WhatsApp link once joined.
  - `QuestFooter`, with a pure `footerAction(quest)` that picks the label
    and note.
  - `StopSheet`: tip, partner perk, Directions, and the check-in states.
  - `TrophySheet`: an info mode, and a complete mode with the XP.
- `src/lib/geo/useCheckIn.ts`: a state machine (`idle`, `locating`,
  `saving`, `success`, `denied`, `failed` with timeout/unavailable,
  `error`). It exposes `start`, `retry`, `anyway` and `reset`; `reset`
  drops a GPS fix that lands after the sheet closes.
- `src/lib/share.ts` `shareLink()`: `navigator.share`, then the clipboard,
  then a "Couldn't copy" toast. A cancelled share does nothing.
- `CandyAnchor` (external link, new tab; `rel="noopener noreferrer"` can't
  be overridden), `formatQuestDay`, `FACE_COLOURS`, and new tokens: stat
  and hero type sizes, stat and hero radii, `shadow-candy-when`, perk
  colours, and the `overlay-up` slide.
- `useQuest` doesn't retry `ApiError`s, so a bad id shows not-found at
  once. `useCheckIn` (the mutation) patches `myCheckIns` and
  `myCompletedAt` into the detail cache on success.
- `scripts/quest-screenshots.mjs [baseUrl]`: prototype vs app at 390 px,
  light and dark, plus 15 flow checks in Chromium. The flows: fresh tab, bad
  id, join, GPS check-in, denied → anyway, unverified holding the trophy,
  completing, leaving, each surviving a reload. Passes on `next dev` and
  `next start`.
- 183 tests in total (39 new). The Playwright walk-through now has 18
  checks, adding the waitlist, the partner perk and Invite friends.

**Decisions**
- **Unverified check-ins look different** (owner review, 10 Oct 2026; this
  replaces the first version, where they got the green ✓). They get an
  amber ⏳ badge: the `pending` CandyNode variant, the `--pending` token,
  and RouteMap's `pendingStopIds`, with an aria-label ending ", waiting for
  admin". Only verified stops get the green ✓. "N/M stops checked in"
  counts verified stops only, then adds "· ⏳ K waiting for admin". The
  stop sheet says "⏳ Waiting for admin to confirm your check-in". The
  trophy waits for the server's `questCompleted`, and the footer note
  reads "Waiting for an admin to confirm N check-ins."
- **Seed covers every quest state** (owner request):
  - "Date night, sorted" is full at 4 of 4, so Join waitlist shows.
  - Tejuosho Market ("Free zobo with any meal") and Nike Art Gallery
    ("10% off prints") are partner stops.
  - New `q-mine`, "Mainland snack crawl", is by You: self-paced, no cap,
    3 existing stops, nobody else joined. It's for Invite friends now, and
    for Edit and Delete later. It isn't in `joinedQuests`, so the My
    quests badge stays 0.
  - The totals are now 9 quests and 27 stops (unchanged).
- **The mock db key is now `sq-mockdb-v2`.** Bump the suffix whenever the
  seed changes; `loadDb` deletes the old v1 copy, so phones reseed with no
  manual reset.
- **"Start quest" means self-paced** (`scheduledAt === null`, per the PRD),
  not the prototype's "uncapped". A full quest shows "Join waitlist"
  whether or not it's self-paced.
- **Waitlisted players get a ghost "Leave waitlist".** The prototype's
  "You get a spot if someone drops out" was dropped, because the MVP has no
  auto-promotion (PRD). The notes now say "Spots don't open up
  automatically yet" and, when full, "Join the waitlist to show you're
  keen."
- The uncapped count reads "N players joined". The prototype's "have done
  this" is wrong for joined players.
- Faces show each player's `avatarEmoji` on the prototype's colours, with
  the first name as sr-only text (PRD: avatar and first name only).
- Join and leave toast and fire confetti on tap. The hooks are optimistic
  and roll back with an error toast. Taps while a change is saving are
  ignored (`aria-disabled`), not greyed out.
- The success toast shows the API's `xpAwarded`: "+20 XP", or "+420 XP"
  on the stop that completes a level-4 quest.
- The stop sheet shows "Check-in opens on …" to everyone while a quest
  isn't live. Non-players on a live quest see "Join the quest to check in
  here."
- **The footer sits outside the sliding container.** A transformed parent
  would unpin a `position: fixed` child during the slide. One container
  wraps skeleton → content, so the slide plays once.
- The hero uses `leading-[normal]`: the prototype inherits Baloo's normal
  line height, and preflight's 1.5 made the stats and date bar a few px
  short.
- Back is `router.back()` when `history.length > 1`, else
  `/discover`.

**Known gaps**
- Not-found is client-rendered, so a bad id returns HTTP 200, not 404.
  This stays while data lives in the browser.
- The mock verifies any real coordinates. The Haversine/200 m/100 m rule
  is the phase-2 server's job (TODO in the adapter).
- Geolocation needs a secure context: on plain-http LAN testing, the
  browser denies it, which lands in the "denied" state. Test check-in on
  the Vercel preview (HTTPS).
- If you reload while a join is still in flight (the mock's simulated
  latency), the join is lost, exactly like an aborted request.
- `npm audit`: unchanged from M1.

**Next:** Milestone 6.

## Milestone 4: App shell and Discover (`feat/discover`)

**Landed**
- `src/app/(player)/layout.tsx`: `Clouds`, `PlayerHeader` and `BottomNav`
  (in `src/components/shell/`) around a 440 px column with 120 px bottom
  padding.
- `/discover`: `src/components/discover/` (`DiscoverFeed`, `FilterChips`,
  `QuestCard`, `QuestCardSkeleton`). The filter is `?category=` in the
  URL. Loading, error (with Retry), empty and success states.
- `DevMenu` (role cookie, "Clear all quests", mock reset; each reloads),
  mounted in the root layout through `DevMenuSlot`. `clearMockQuests()` in
  `mock/db.ts` deletes quests with their stops, players and check-ins;
  stops, users and points stay.
- `src/lib/levels.ts` (the level curve; the mock adapter re-exports
  `levelForXp`), `src/lib/format.ts` (`formatQuestDate`, `levelStars`,
  `formatNumber`), `CandyLink` (a next/link with the CandyButton look),
  `setMockRole()` in the mock adapter.
- New tokens in `globals.css`: card, nav and tab radii, card, nav, coins
  and avatar shadows, the title text shadow, the badge red, `xp-fill`,
  and `no-scrollbar`.
- `scripts/discover-screenshots.mjs [baseUrl]`: prototype vs app at
  390 px, light and dark. It also checks in Chromium: 8 quests, Beach
  filter, the filter surviving a reload and Back, no scrollbar, and the nav
  not covering the last card.
- 144 tests in total (27 new).

**Decisions**
- **The feed rules stay in the adapter.** The hidden filter, the
  before-today cutoff and the ordering all come from `getQuests`. The
  screen doesn't sort or filter.
- **Filter changes use `window.history.pushState`**, which the Next 16
  docs say syncs `useSearchParams` with no server round trip. Each filter
  gets its own Back entry. The feed sits in `<Suspense>`, because
  `useSearchParams` needs it on a static route. The fallback renders the
  same chips (none pressed, `inert`) and skeletons.
- An unknown `?category=` is treated as All (`parseCategory`, which uses
  `Object.hasOwn`, so `toString` doesn't match).
- **Bottom nav is links, not tabs:** `<nav aria-label="Main">` with
  `aria-current="page"`, unlike the prototype's `role="tablist"`
  (owner-approved).
- **My quests badge** counts `joinedQuests` with `myStatus === "joined"`
  only; waitlisted quests don't count (owner-approved).
- **Clouds are still**, exactly as in the prototype (owner decision,
  10 Oct 2026; the milestone's "drifting" was a slip).
- **Header XP line** has a 2 px gap: the level and the XP need 193 of
  196 px at 390 px wide. The prototype has no gap at all, which glues
  them ("level 71,280").
- **The dev menu loads with `next/dynamic` from a client slot.** Rendered
  straight from the server layout, its code landed in a shared chunk that
  every page loaded, even with dev tools off. Now its chunk is built but
  never requested when `devToolsEnabled` is false (checked in the built
  HTML).
- New folders `components/shell/` and `components/discover/`, added to the
  CLAUDE.md folder map (owner-approved).

**Known gaps**
- **No category is empty on seed data** (one quest each). To see empty
  states, use Dev → "Clear all quests"; "Reset mock data" restores them.
- The `sq-mock-role` cookie still works in any build. The dev menu only
  hides the UI. Still open from M2.
- The Dev pill sits over the bottom of the content, just above the nav.
  It's dev-only.
- `npm audit`: unchanged from M1.

**Next:** Milestone 5.

## Milestone 3: Candy components (`feat/candy-components`)

**Landed**
- `src/components/candy/`: `geometry.ts` (curves, `routeLayout`,
  `worldLayout`, `miniLayout`, `labelSide`, `pct`), `CandyRoad`,
  `CandyNode`, `NodeLabel`, `MapDeco`, `RouteMap`, `WorldMap`, `MiniMap`,
  `CandyButton`, `Chip`, `Sheet`, `Toast` (`ToastProvider` + `useToast`),
  `confetti()`, plus an `index.ts` barrel.
- `ToastProvider` is mounted in the root `Providers`.
- `/dev/candy` playground (`src/components/dev/CandyPlayground.tsx`), gated
  by `devToolsEnabled` with `notFound()`.
- `globals.css`: fixed candy colours (`--plum`, `--purple`, `--done`,
  `--scrim`, …), a candy type scale (`text-candy-*`), radii
  (`rounded-candy-*`), hard shadows (`shadow-candy-*`), keyframes (`bob`,
  `pop`, `sheet-up`), utilities `candy-node`, `candy-node-partner`,
  `route-map-bg`, `world-map-bg` and `tap-target`, and the prototype's
  global focus ring and button cursor.
- `CONFETTI_COLOURS` in `tokens.ts`.
- 31 new tests (geometry plus components), so 117 in total. The route's
  path, positions and label offsets were checked against the prototype's
  own `bigMap()` output for the food run.

**Decisions**
- Prop types are `Pick<>`s of `StopView` / `QuestStopView`, so screens
  pass API data straight in. Components never import mock data or hooks.
- Category colour reaches components as inline `--c` / `--d` vars
  (`categoryVars()`, `goldVars` in `candy/vars.ts`), as in the prototype.
- Map pieces are positioned with Tailwind translate utilities, which set
  the CSS `translate` property, so `bob` animates `translate`, not
  `transform`.
- **Start isn't a button.** It's `role="img"` with `aria-label="Start"`.
  Stops, the trophy and world-map stops are buttons whenever a click
  handler is passed.
- **Done stop** (not in the prototype): a green ✓ badge replaces the
  number, and the aria-label ends ", done".
- Small buttons and chips keep the prototype's size but get a 44 px hit
  area from the invisible `tap-target` `::after`.
- `Sheet` is a custom portal dialog, not `<dialog>`, so the focus trap,
  Esc and focus return are explicit and testable in jsdom.
- RouteMap takes `xpReward`; the screen works out level × 100.
- WorldMap renders nothing without stops; screens own the empty state.
- **Design-hook exceptions** (`.impeccable/config.json`): the pop
  easing `cubic-bezier(0.3, 1.6, 0.5, 1)` and the Sheet's white top border
  on its rounded top are allowed, because both copy the prototype exactly
  (looks: the prototype wins).

**Dark-mode review (follow-up on this branch)**
- An owner review reported missing category fills, missing map backgrounds
  and theme-coloured label text in dark mode. These **could not be
  reproduced**: Playwright at 390 px in Chromium, WebKit and Firefox, with
  `prefers-color-scheme: dark` emulated, renders every fill, background,
  white border and fixed plum or white text exactly as the prototype does.
  Chromium's forced auto-dark flag made no difference either. The suspected
  cause is the reviewer's browser repainting the page: Android auto-dark,
  Samsung Internet or Dark Reader. As hardening, `:root` now declares
  `color-scheme: light dark`, which tells browsers not to auto-darken.
- Real bug found and fixed: the idle toast (empty) peeked below the top
  edge. It is now `invisible` when hidden.
- `@playwright/test` added (owner-approved).
  `scripts/candy-screenshots.mjs [baseUrl] [chromium|webkit|firefox|forcedark]`
  writes to `docs/ai-memory/screenshots/`, which is git-ignored.

**Dev overlay "1 Issue" and self-reloads (investigated, not reproduced)**
- Watched `/dev/candy` on the owner's running `next dev` in headless
  Chromium, light and dark. Over 3 minutes idle there was 1 load event and
  no console errors or warnings, and the overlay showed no issues, even
  after clicking every node, the sheet, the toast, confetti and the chips.
  The "second navigation" after HMR connects is the App Router's
  `replaceState`, not a reload.
- Writing to `docs/ai-memory/screenshots/`, `.impeccable/hook.cache.json`,
  `progress.md` or `next-env.d.ts`, or running `next build`, makes the dev
  server send `building`/`built` but **does not reload** the page.
- Editing and reverting each of the 22 candy, dev, app and lib modules
  gives a hot update every time; no module forces a full reload.
- Next 16 full-reloads on an HMR update only after a crash reached the root
  error boundary, on a dev-server restart, or on `reloadPage`. Likely
  triggers during this milestone: `npm install` and `npm ci` (which emptied
  `node_modules`) run while the dev server was up. Next step: the exact
  overlay text and console line from the owner's browser.
- `next build` rewrites `next-env.d.ts` to `.next/types`; `next dev` puts
  back `.next/dev/types`. The file is git-ignored, and the flip is harmless.

**Known gaps**
- **Never run `npm ci` while `npm run dev` is running on Windows.** It
  deletes `node_modules` first, then fails with EPERM on the locked
  lightningcss binary, leaving a half-empty install. Stop the dev server
  first, or use `npm ci --dry-run` to check the lock. Recover with
  `npx npm@10 install`.
- No manual `[data-theme]` dark override yet; the theme follows the OS
  only (the prototype has both).
- Run Vitest from `C:\…`, not `c:\…`. With a lowercase drive letter,
  every suite fails with "Vitest failed to find the current suite" (vitest
  loads twice).
- `.env.local` sets `NEXT_PUBLIC_DEV_TOOLS=true`, so local builds include
  `/dev/candy`. Build with `NEXT_PUBLIC_DEV_TOOLS=false` to check the
  404.
- `npm audit`: unchanged from M1.

**Next:** Milestone 4.

## Milestone 2: Mock API (`feat/mock-api`)

**Landed**
- `src/lib/api/types.ts`: the contract (entities, views, request types,
  `ApiError` with the 8 PRD codes, `REJECT_REASONS`).
- `src/lib/api/schemas.ts`: a Zod schema per request body. Unknown keys
  are stripped, so clients can't set protected fields.
- `src/lib/api/client.ts`: the `ApiClient` interface and `getApiClient()`
  (`mock`/unset gives the mock, `http` throws for now).
- `src/lib/api/mock/`: `seed.ts` (prototype data, relative dates), `db.ts`
  (localStorage `sq-mockdb-v1`, `mutateDb`, `resetMockDb`) and `adapter.ts`
  (the PRD rules).
- `src/lib/queries/`: `queryKeys` plus hooks per resource. Join and leave
  are optimistic, roll back on error, and write the server's
  `QuestDetail` into the cache on success.
- `areaId(name)` in `tokens.ts`. Area ids are name slugs ("ebute-metta").
- 86 tests in total (at least one per adapter rule, plus seed, db, client
  and hook tests).

**Decisions**
- **`quest_stops.tip`** (nullable) was added beyond the PRD. Shared stops
  (Freedom Park, the Link Bridge) have different tips per quest. The
  phase-2 schema needs this column.
- **Join is an opt-in waitlist.** `joinQuest(id, { waitlist })`: a full
  quest without `waitlist: true` throws `QUEST_FULL`.
- **Completion needs a verified check-in at every stop.** Approving the
  last unverified check-in completes the quest, without the
  scheduled-day check. The creator gets +30 QP per other completer,
  capped at 10 per quest, from the PRD points table.
- **Creators can't leave** their own quest (`CONFLICT`); they delete it
  instead. Edit and delete are blocked once anyone else is joined *or
  waitlisted*.
- **Hidden quests** are `NOT_FOUND` for players and missing from the feed.
  Archived stops are missing from `getStops` and Create but stay on
  existing quests.
- **Feed order** is soonest first, then self-paced (newest first). A new
  quest is **not** pinned to the top of Discover (owner decision,
  9 Oct 2026). After publishing, the player lands on the quest page, and
  the quest shows first under "Created by you": `getMe().createdQuests` is
  newest first.
- **PRD updated on this branch** (a one-time exception to the docs rule,
  approved by the owner). Three edits:
  - Create quest: publish behaviour.
  - Data model: `quest_stops.tip`.
  - API surface: the join body and `QUEST_FULL`.
- The owner accepted all the decisions in this list on 9 Oct 2026.
- **Seed users.** "You" plus the 9 creators, the 4 suggesters (Tunde,
  Amaka, Kunle, Chuks) and 6 filler players. The fillers are needed
  because Golden hour walk has 14 players. You start with 1,280 XP and
  340 QP as ledger rows, which is **level 3** on the PRD curve, not the
  prototype's "level 7".
- **Shared stops** take their icon, category and tip from the first quest
  that uses them, as the prototype's BASE_PLACES does.
- Every read parses the stored JSON fresh, so callers never hold
  references into the db; there's no `structuredClone`. A write that
  throws saves nothing.
- New ids come from a counter in the db (`q-1`, `c-2`, …). This avoids
  `crypto.randomUUID`, which needs a secure context and fails on
  plain-http LAN phone testing.

**Known gaps**
- The `sq-mock-role` cookie works in any build. The PRD launch blocker
  needs it gated (or gone) before production. Handle it with `proxy.ts`
  or the dev menu.
- The mock adapter is bundled even when `NEXT_PUBLIC_API_MODE=http`.
  Switch to a dynamic import when the HTTP adapter lands.
- Stop coordinates are area centres (`// TODO: verify coordinates`).
- `npm audit`: unchanged from M1.

**Next:** Milestone 3.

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
