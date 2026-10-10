# Side Quest — MVP PRD

Last updated: 8 Oct 2026

## Overview

Side Quest is a free, installable web app where players browse, join and create real-world quests across Lagos, shown as a Candy Crush-style winding map. The MVP's job is to prove one thing with 20–30 friends over 4 weeks: people will plan and actually go on quests built from a curated set of stops. "Side Quest" is a working name; the final name is decided before any public launch.

The product has three objects. **Stops** are real places, controlled by the Side Quest team. **Quests** are routes of 2–6 stops, created by players. **Players** join quests, check in at stops and earn points. Players can suggest new stops, but only an admin can add them.

The build target is the v3 prototype (`docs/prototype.html`), matched screen for screen, with a real backend, real accounts and GPS check-in added.

**MVP succeeds if, by the end of the test:**

- At least 5 quests are created by testers, not by the admin
- At least 3 quests are actually played, meaning 2 or more players check in at 2 or more stops
- At least 10 stop suggestions are submitted
- At least 50% of testers open the app again in their second week

## Users and roles

There are two roles, stored as a `role` field on the user. The prototype's role toggle is not shipped; admin screens live at `/admin` and are blocked for players. Access, layout and look are set out in Admin area.

| Role | Who | Can do |
| --- | --- | --- |
| Player | Every signed-up tester | Browse and join quests, create quests from existing stops, suggest stops, check in, earn XP and QP |
| Admin | You, plus 1–2 trusted friends | Everything a player can, plus review suggestions, create and edit stops, mark stops as partners, hide quests |

## Scope

The MVP covers Lagos only, on the web, with no payments. Anything that does not help 30 friends plan and play quests is cut.

**In the MVP**

- Installable PWA: home-screen icon, opens full screen, works on Android Chrome and iOS Safari
- Sign-in with Google, or with an email magic link
- Discover feed with category filters and quest cards that show a mini map
- Quest detail page with the full winding route map, stop sheets, and join or leave
- GPS check-in at each stop, quest completion, and XP
- Quest map screen showing every live stop, grouped by region
- Suggest a stop, with QP awarded on approval and a "Discovered by" credit
- Create quest: pick 2–6 stops, add details, choose Public or Invite only, publish
- My quests: created, joined and past, with "Run it back" to reuse a past quest
- Recently completed: a public feed of quests finished in the last 3 weeks, with "Do this quest" to copy a route into Create
- Admin: review queue, stop editor, partner toggle, hide quest, approve check-ins
- An optional WhatsApp group link per quest, used for meetup coordination
- Seed data: the 27 stops from the prototype plus 15–30 more Lagos stops, all with verified coordinates. The prototype's 8 demo quests are for development only

**Not in the MVP**

- Payments, partner billing and perk redemption tracking
- Native iOS or Android apps
- Push notifications and in-app chat
- Photo uploads, reviews and ratings
- Ogun and Oyo regions; the regions table supports them, but no stops are seeded
- Map tiles or turn-by-turn directions; each stop gets a "Directions" link that opens Google Maps instead
- Private quests with invite lists, and private custom stops. Invite-only quests, opened by link, are in the MVP
- Leaderboards; this is the first post-MVP feature if testers ask for it
- Rewards for a creator when someone copies their quest

## Core user flows

There are two loops. The stop loop is gated by an admin. The quest loop is fully player-driven, but it can only use stops that are already live.

**Stop loop:** player suggests a stop → admin reviews (adds lat/lng and icon) → approved: the stop goes live, the suggester gets +50 QP and a "Discovered by" credit / rejected: the reason shows in the player's "Your suggestions".

**Quest loop:** pick 2–6 live stops → publish (creator auto-joins) → friends join (up to the cap, then waitlist) → GPS check-in at each stop → quest complete, XP earned.

## Feature requirements

Each screen below matches the v3 prototype. The acceptance criteria are what "done" means for that screen.

### Shell and navigation

- Bottom nav with four tabs: Discover, Quest map, Create, My quests. My quests shows a badge with the count of joined quests.
- The header shows the avatar, level, XP bar and QP balance on every player screen.
- Light and dark themes follow the device setting.
- The PWA manifest, icons and service worker are in place, so "Add to Home Screen" gives a full-screen app.

### Discover

- Shows all public, non-hidden quests, soonest scheduled first. Self-paced quests come after scheduled ones. Invite-only quests never appear here.
- Category chips filter the list: All, Food, Art & culture, Beach, Adventure, Photography, Budget, Date & friends, Random.
- Each card shows the title, category, level stars, a mini candy path with one node per stop plus a trophy, a list of areas, budget (short label, such as ₦5k–₦15k), duration, players as joined/cap, date or "Self-paced", and the creator.
- Quests scheduled before today drop off Discover but stay in My quests.
- An empty category shows a prompt to create a quest.
- Below the upcoming quests, a "Recently completed" section shows the public feed (see Quest history and Run it back).

### Quest detail

- Opens as a full-screen page with no bottom nav.
- Shows the title, creator, description, level, stop count, duration, budget, date, and the joined players' avatars (avatar and first name only).
- Shows the full winding map: Start, then numbered stop nodes, then a trophy. Nodes alternate left and right, with the label on the opposite side.
- Tapping a stop opens a sheet with its name, area, time, tip, a Directions link, and a Check in button for joined players while the quest is live. Before then it shows "Check-in opens on <date>".
- The footer button reads Join quest, Join waitlist (when full), Start quest (when self-paced), Leave quest, or Invite friends (for the creator).
- Joining shows confetti and places the player's avatar at Start. Joining is blocked when the quest is full; the waitlist is a flag only, with no auto-promotion in the MVP.
- Shows the WhatsApp group link once the player has joined, if the creator added one. The API only returns the link to joined players; hiding it in the UI is not enough.
- Invite-only quests show a "🔒 Invite only" tag. The creator gets a "Share invite link" button that opens the phone's share sheet, or copies the link with a "Link copied" toast.
- A quest copied from someone else's shows "Based on The Lagos food run by @chidera" (the original's title and creator). On a quest whose date has passed, the footer button becomes Run it back.

### Quest map

- One long candy path through every live stop, grouped under region banners. The region order is Mainland, Lagos Island, then Ikoyi, VI and the harbour, then Lekki and beyond.
- Partner stops get a gold ring and a 💎 tag. Stops that came from a player suggestion show "found by @handle".
- Tapping a stop shows its tip, its credit, the quests that use it, and a "Use in a new quest" button that adds it to the Create draft.
- A Suggest a stop button and a floating + button both open the suggestion form.
- A "Your suggestions" card lists the player's own suggestions with their status: waiting, approved (+50 QP), or not added (with the reason).

### Suggest a stop

- Fields: name, area (a dropdown grouped by region), type, why it's worth a stop (10–140 characters), and an "I've been here in person" checkbox.
- Rejects names that match a live stop or a pending suggestion (ignoring case, spaces and punctuation), and says which one.
- Players are limited to 5 pending suggestions at a time, to stop spam.

### Create quest

- Searchable stop picker grouped by region. Tapping a stop adds it to the route, and tapping again removes it. Maximum 6 stops.
- Route list with "move up" and "remove" controls, and a live mini map in the chosen category's colour.
- Details: name (required, 40 characters max), plan, type, visibility, date and time or self-paced, max players, budget per person, duration, and an optional WhatsApp link.
- Visibility is Public (shows on Discover) or Invite only (only people with the link can see it). Default Public.
- The date picker greys out past days, and a time in the past is rejected.
- Max players (2–30) includes the creator, who auto-joins. Self-paced quests have no limit.
- Budget per person is one of: Free, Under ₦5,000, ₦5,000–₦15,000, ₦15,000–₦30,000, Over ₦30,000, or Flexible (default). Cards and the quest page show short labels such as ₦5k–₦15k.
- Publish is disabled until there are at least 2 stops and a name. Level is the stop count, capped at 6.
- On publish, the creator auto-joins and the quest's detail page opens. If it's public, it appears in Discover in date order. It also appears first under "Created by you".
- The draft persists in local storage, so a refresh doesn't lose it.
- The creator can edit details and delete the quest until anyone else joins.
- Create can start prefilled from a past quest, through Run it back or Do this quest (see Quest history and Run it back).

### My quests

- Three sections: "Created by you", "Joined" and "Past", each with an empty state. Quests that have ended move to Past.
- Shows check-in progress per quest, for example 2/4 stops.

### Quest history and Run it back

Players can see what they've done and reuse a good quest in one tap. A fun day out is easy to repeat, and new players can copy routes that other people actually finished.

- **Past (My quests):** every quest you created or joined that has ended, newest first. A scheduled quest has ended once its date has passed; a self-paced quest once you have completed it. Each card shows the date, the stops, and "✓ Completed" or "Not completed". Invite-only quests are included.
- **Run it back:** a button on each Past card and on a past quest's page. It opens Create prefilled with the stops in order (each with its tip and time), plan, type, budget, duration, visibility and max players. The name is kept; the date and WhatsApp link are left empty. If a draft is already in progress, the player confirms before it is replaced.
- **Recently completed (public):** a section on Discover listing public, non-hidden quests where at least one player checked in at every stop, finished in the last 3 weeks, newest first. Each card shows the route, type, creator and how many people finished. It never shows who joined.
- **Do this quest:** the button on a Recently completed card. It fills Create the same way as Run it back.
- **Credit:** a quest copied from someone else's shows "Based on The Lagos food run by @chidera", stored as based_on_quest_id.
- **Rules:** invite-only and hidden quests never appear in the public feed. Archived stops are left out of a copy, with the note "1 stop is no longer available"; the usual 2-stop minimum still applies. Publishing always creates a new quest; the original never changes.
- **No points** are awarded for copying a quest in the MVP.
- **Build order:** Past and Run it back are frontend session 10, against the mock. Recently completed needs real data from many players, so it is built in the backend phase.

### Admin

- Review queue of pending suggestions, showing the suggester, the visited flag, the reason, and a duplicate warning when the name resembles a live stop.
- Approving one opens the stop editor prefilled with the suggestion. The admin must add a latitude and longitude (pasting a Google Maps link parses the coordinates), then picks the icon and saves. Saving creates the stop, credits the suggester, and awards 50 QP.
- Reject requires a reason: Already a stop, Not a public place, Not enough info, or Permanently closed.
- Stops list with create, edit and archive, plus a partner toggle with a perk text field. Archived stops are hidden from Create but stay in existing quests.
- Quests list with a hide toggle, for moderation.
- Check-ins list of unverified check-ins, with Approve.

## Admin area

The admin is a separate area at `/admin`, with its own access check, layout and look. Players get the candy game; admins get a calm work tool in the same brand.

### Access

- Only users with `role = admin` can open it. A `proxy.ts` file (Next.js 16's replacement for middleware) checks the session on every `/admin` route, and every admin API route checks the role again on the server.
- A player who opens `/admin` is redirected to Discover; a signed-out visitor is sent to sign-in. Neither sees any admin content.
- In the MVP, admins are set by hand in the database: you plus 1–2 co-admins. There is no in-app role management.
- Approvals, rejections and stop edits record who did them and when, using the `reviewed_by` and `reviewed_at` fields.

### Layout

- Its own shell: a left sidebar on desktop, and a top bar with a menu on mobile.
- Sidebar sections: Review queue (with a pending count), Stops, Quests, and Check-ins to approve.
- None of the player chrome: no bottom nav, XP bar, QP balance, confetti or candy backgrounds.
- A "Back to app" link returns to the player app. Admins get an "Admin" link in their player profile menu; players never see it.
- Desktop-first, but every screen must work on a phone, since reviews will often happen on the go.

### Look

The admin keeps Baloo 2 and rounded corners (8–12 px), so it is clearly the same brand. It drops the sky gradient, hard candy shadows and game decorations, and uses flat surfaces, 1 px borders and denser tables. Category colours appear only as small tags on stops and quests, never as UI chrome. The admin is light-only in the MVP.

**Admin palette (approved)**

| Use | Colour |
| --- | --- |
| Sidebar, primary buttons | #3B1F5C |
| Hover and active states | #2A1545 |
| Page background | #F6F4FA |
| Cards and tables | #FFFFFF, border #E3D5F5 |
| Text | #1E1530, muted #6E6385 |
| Approve button | #2F9E52 |
| Reject button | #D64545 |

Deep plum #3B1F5C is the brand's ink colour and no category uses it, so it never clashes with category tags. Approve and reject are darker than the Adventure and Food colours, so they don't read as category tags.

## Points, levels and check-in

There are two currencies. XP measures playing. QP (quest points) rewards growing the map. Both are written to a points ledger, never stored only as a running total, so any award can be audited or reversed.

| Event | Award | Rule |
| --- | --- | --- |
| Check in at a stop | 20 XP | Once per stop per quest |
| Complete a quest | Level × 100 XP | All stops checked in; scheduled quests must be finished on their scheduled day |
| Suggestion approved | 50 QP | Paid to the suggester when the admin saves the stop |
| Your quest completed by others | 30 QP | Per other player who completes it, capped at 10 a quest |

**Player level** comes from total XP on a simple curve: level n needs 250 × n × (n − 1) / 2 XP. That gives level 2 at 250 XP, level 3 at 750 XP and level 7 at 5,250 XP. It's easy to tune later.

**Check-in rules**

1. The player must have joined the quest, and the quest must be live (scheduled for today or self-paced).
2. The app reads browser geolocation, with high accuracy requested.
3. The server computes the Haversine distance to the stop, then discards the raw coordinates. Only the distance, accuracy and verified flag are stored. A check-in passes if the distance is 200 m or less and the reported accuracy is 100 m or better.
4. If GPS fails, the player can tap "Check in anyway". That records an unverified check-in, which earns no XP until an admin approves it on the admin Check-ins screen.
5. Stops can be checked in out of order. The map fills nodes as they are done.

QP has no spend in the MVP. The plan is for it to unlock perks at partner stops later.

## Design system

Copy the tokens straight from the prototype's CSS. The candy map is the brand, so the map components get the most care and everything around them stays quiet. These tokens are for the player app; the admin has its own palette, set out in Admin area.

**Type:** Baloo 2 (weights 500–800) from Google Fonts, with a rounded system fallback. Page titles are 40 px, weight 800, white, with a stacked purple text-shadow (#7A3FC0, #5B2A96).

**Base colours**

| Token | Light | Dark |
| --- | --- | --- |
| Sky top | #7ED6FF | #1B1240 |
| Sky bottom | #D8F4FF | #3A2373 |
| Ink | #3B1F5C | #F7F0FF |
| Card | #FFFFFF | #2A1B54 |
| Card edge (hard shadow) | #E3D5F5 | #4A3486 |
| Path fill / edge | #FFF1C9 / #E2AE3A | #FFE6A1 / #B98A20 |
| Gold (trophy, partner, QP) | #FFC93C / #C98A00 | same |

**Category colours (fill / shadow):** Food #FF6B5B / #C9412F, Art #9B5DE5 / #6B34B0, Beach #22B8EA / #0E86B0, Adventure #3BBF5A / #23873C, Photography #FF9F1C / #C46F00, Budget #E9A800 / #A87500, Date #FF5DA2 / #C42F72, Random #00BFA6 / #008573.

**Components to build first**

- `CandyNode`: a 56–66 px circle with a 4 px white border, a radial gloss highlight, an inset bottom shadow in the category's shadow colour, and a hard drop shadow. Variants: start, stop (numbered), trophy, partner (gold ring), done (check mark).
- `CandyRoad`: an SVG path with four strokes (shadow 36, edge 34, fill 26, white dashes 5) and cubic curves between nodes. One generator serves the quest route, the quest map screen and the mini map.
- `MiniMap`: a horizontal 320×74 version for cards and the Create preview.
- `CandyButton`: pill-shaped, with an inset bottom shadow, that presses down 3 px on tap.
- `Sheet`: a bottom sheet with a scrim, used for stop details, suggestions and check-in.

**Rules:** use hard offset shadows rather than soft blur, at most one confetti moment per action, honour `prefers-reduced-motion`, and keep all tap targets 44 px or larger.

## Data model

There are ten app tables, plus the tables the Auth.js Drizzle adapter creates for accounts, sessions and verification tokens. Quests point to stops through `quest_stops`, so stop edits flow into every quest that uses them. XP and QP balances are sums over `points_ledger`, cached on `users` for fast headers.

| Table | Key columns | Notes |
| --- | --- | --- |
| users | id, email (unique), name, handle (unique), avatar_emoji, role (player/admin), xp_total, qp_total, created_at | Totals are cached from the ledger |
| regions | id, name, icon, sort_order, city | Seeded with the 4 Lagos regions |
| areas | id, name, region_id, sort_order | Seeded from the prototype's area list |
| stops | id, name, area_id, category, icon, tip, lat, lng, status (live/archived), discovered_by (user_id, nullable), is_partner, partner_perk, created_at | Unique index on lower(name) + area_id |
| stop_suggestions | id, user_id, name, area_id, category, reason, has_visited, status (pending/approved/rejected), reject_reason, stop_id (after approval), reviewed_by, reviewed_at | At most 5 pending per user |
| quests | id (random UUID), creator_id, title, description, category, level, visibility (public/invite_only), scheduled_at (nullable means self-paced), cap (nullable; includes the creator), budget (free/under_5k/5k_15k/15k_30k/over_30k/flexible), duration_text, whatsapp_url, based_on_quest_id (nullable), hidden, created_at | Level is set at publish. The id is never sequential, because invite-only links rely on it being unguessable |
| quest_stops | quest_id, stop_id, position, est_time_text, tip (nullable; overrides the stop's tip for this quest) | Primary key on (quest_id, position) |
| quest_players | quest_id, user_id, status (joined/waitlist/left), joined_at, completed_at | Unique on (quest_id, user_id) |
| check_ins | id, quest_id, stop_id, user_id, accuracy_m, distance_m, verified, approved_by (nullable), created_at | Unique on (quest_id, stop_id, user_id) |
| points_ledger | id, user_id, kind (xp/qp), amount, reason, ref_type, ref_id, created_at | Append-only |

The last table, `points_ledger`, is the audit trail. Never update a balance without writing a ledger row in the same transaction.

## Tech stack and architecture

Ship one Next.js app on Vercel, backed by Neon Postgres. That is one deploy and one database, with no separate backend. It costs nothing at friends-test scale.

**Architecture:** the player's phone (installable PWA, browser GPS) talks only to the Next.js app on Vercel. Next.js pages call the API route handlers, which do validation, role checks and points transactions against Neon Postgres. PostHog and Google Maps directions links are called from the browser; Google sign-in (Auth.js) and Resend emails are called from the server.

### Frontend

| Layer | Choice | Why |
| --- | --- | --- |
| Framework | Next.js 16 (App Router), React, TypeScript | Pages and API in one repo and one deploy |
| Styling | Tailwind CSS v4, with the prototype tokens as CSS variables | The candy look stays consistent; light and dark themes for free |
| Font | Baloo 2 via `next/font` | Self-hosted, with no layout shift |
| Candy map | Custom SVG React components: `CandyNode`, `CandyRoad`, `MiniMap` | It's the brand; no map SDK and no API cost |
| Server state | TanStack Query | Caching and optimistic join or leave |
| Local state | Zustand, with the Create draft persisted to localStorage | A draft survives a refresh |
| Forms | React Hook Form plus Zod | Same schemas as the API |
| Motion | CSS transitions plus canvas-confetti | Light, and respects reduced motion |
| PWA | Serwist service worker, web manifest | Install to home screen, offline app shell |
| Location | Browser Geolocation API | GPS check-in, nothing to install |
| Analytics | PostHog JS | The 10 events in Analytics |

### Backend

| Layer | Choice | Why |
| --- | --- | --- |
| Runtime | Next.js route handlers on the Node.js runtime, on Vercel | No separate server to deploy |
| Database | Neon Postgres | Free tier; branch databases for preview deploys |
| ORM and migrations | Drizzle ORM and drizzle-kit | Typed queries, SQL-first migrations |
| Auth | Auth.js v5: Google provider, email magic link through Resend, Drizzle adapter | No passwords; role carried on the session |
| Validation | Zod, shared with the frontend | One schema per endpoint |
| Geo maths | Haversine distance in TypeScript | Enough for 60 stops; PostGIS can come later |
| Email | Resend | Magic links |
| Errors | Sentry | Crash and API error alerts |
| Tests | Vitest for check-in and points logic; Playwright smoke test for create, join and check-in | Protects the parts that award points |
| Hosting and CI | Vercel preview deploy per branch; merge to main deploys to production | Your current workflow |

Runtime is Node.js 22 LTS, the package manager is npm, and the default branch is `main`. The frontend is built first against a mock API with the same interface as the real one (see the frontend build guide), so the backend replaces one adapter without screens changing.

## API surface

The API is Next.js route handlers under `/api`. Every request is authenticated by session cookie, every body is validated with Zod, and admin routes check `role = admin` on the server, never only in the UI. Errors return `{ error: { code, message } }` with one of these codes: `NOT_FOUND`, `FORBIDDEN`, `VALIDATION`, `QUEST_FULL`, `NOT_LIVE`, `DUPLICATE`, `LIMIT_REACHED`, `CONFLICT`.

| Method and path | Who | Does |
| --- | --- | --- |
| GET /api/quests?category= | Player | Discover feed: public, non-hidden, upcoming quests only, with stops, player count and my status |
| GET /api/quests/:id | Player | Quest detail, route, players and my check-ins. Includes `whatsapp_url` only for joined players. Works for invite-only quests, by id |
| GET /api/quests/recent | Player | Recently completed public quests from the last 21 days: route, creator and finisher count. Never invite-only or hidden quests |
| POST /api/quests | Player | Publish a quest (2–6 stop ids, details including visibility and budget, optional based_on_quest_id) |
| PATCH / DELETE /api/quests/:id | Creator | Edit or delete while no one else has joined |
| POST /api/quests/:id/join | Player | Body: waitlist (optional). A full quest returns QUEST_FULL unless waitlist is true |
| POST /api/quests/:id/leave | Player | Leave |
| POST /api/quests/:id/check-ins | Player | Body: stop_id, lat, lng, accuracy, unverified. Returns verified, distance, XP awarded, quest_completed. Coordinates are not stored |
| GET /api/stops | Player | All live stops with region, area, partner flag, credit |
| GET /api/stops/:id | Player | Stop detail and the quests using it |
| POST /api/suggestions | Player | Suggest a stop |
| GET /api/me | Player | Profile, XP, QP, level, my quests (upcoming and past), my suggestions |
| GET /api/admin/suggestions | Admin | Pending queue with duplicate hints |
| POST /api/admin/suggestions/:id/approve | Admin | Body: lat, lng, icon, final name and tip. Creates the stop and awards QP |
| POST /api/admin/suggestions/:id/reject | Admin | Body: reason |
| GET /api/admin/stops | Admin | All stops, including archived |
| POST / PATCH /api/admin/stops | Admin | Create or edit a stop, including partner, perk and archive |
| GET /api/admin/quests | Admin | All quests, including hidden |
| PATCH /api/admin/quests/:id | Admin | Hide or unhide |
| GET /api/admin/check-ins | Admin | Unverified check-ins |
| POST /api/admin/check-ins/:id/approve | Admin | Verify a check-in and award its XP |

Check-in, completion and point awards run inside one database transaction, so a double tap can't award XP twice.

## Security rules

The MVP is small, but these rules are not optional. Each one is enforced on the server and tested with two test accounts before launch.

- **Permissions live on the server.** Players can only edit or delete their own quests. Only admins reach admin routes. Hiding a button is never the protection.
- **The client never sets protected fields.** `role`, `level`, `creator_id`, `discovered_by`, XP and QP are always set by the server. Extra fields in a request body are ignored.
- **Private data stays private.** The WhatsApp link only goes to joined players. Raw GPS coordinates are never stored. Quest player lists show avatar and first name only.
- **Invite-only means unlisted, not secret.** Quest ids are random UUIDs, and the server leaves invite-only quests out of Discover, stop details and the Recently completed feed. Anyone with the link can open and join.
- **No secrets in the browser.** The Auth.js secret, Resend key and database URL are server-only. Nothing secret uses the `NEXT_PUBLIC_` prefix.
- **Abuse limits.** At most 5 pending suggestions per player. Check-ins are limited to one per stop per quest, plus a short per-user rate limit.
- **Dev tools are off at launch.** The mock role cookie, the dev menu and the `/dev` pages must be gone or disabled in production. This is a launch blocker.

**Known risk, accepted for the MVP:** GPS can be faked from a browser, so check-ins prove intent, not presence. That is fine among friends. It must be fixed with stronger proof of visit before any venue pays per check-in. Write a short Auth.md (permission table) and Threat Model.md before the backend milestone starts.

## Analytics

Track 10 events in PostHog (free tier). Most metrics can also be read straight from Postgres, so analytics is a backup, not a dependency.

| Event | Properties | Answers |
| --- | --- | --- |
| app_opened | installed (PWA or browser) | Do people install it and come back? |
| quest_viewed | quest_id, category, source (discover/map/mine) | What gets attention |
| quest_joined | quest_id, scheduled or self-paced | Interest |
| quest_left | quest_id, hours before start | Drop-off |
| check_in | quest_id, stop_id, verified, distance_m | Real-world play, GPS reliability |
| quest_completed | quest_id, players_completed | The core success signal |
| create_started | none | Funnel top |
| quest_published | stop_count, category, has_whatsapp, visibility, source (new, run_it_back or recent) | Creation |
| stop_suggested | category, has_visited | Map growth |
| suggestion_reviewed | approved, reason, hours_waiting | Admin speed |

The weekly review looks at four numbers: quests created by testers, quests with 2 or more players checked in at 2 or more stops, suggestions submitted, and week-2 return rate.

## Build plan

The build runs in three phases, each with its own gate. Estimates are focused working days. Set the friends-test date once phase 1 is done, not before.

| Phase | What | Estimate | Done when |
| --- | --- | --- | --- |
| 1. Frontend | The 10 milestones in the frontend build guide, plus fix sessions from tester feedback, against the mock API | About 8.5 days | The full phone run-through passes on Android and iPhone |
| 2. Backend | Auth.md and Threat Model.md, then Drizzle schema and seed, Auth.js, API routes, the HTTP adapter, the Recently completed feed and tests | About 6 days | Every security rule is tested with two accounts, and the app runs with `NEXT_PUBLIC_API_MODE=http` |
| 3. Friends test | 20–30 testers in Lagos, with a weekly metric review | 4 weeks | The success criteria in Overview have been reviewed |

The launch gate is strict: you and two friends must finish a real quest end to end, on Android and iPhone, before anyone else is invited.

**Before launch checklist**

- [ ] 40–60 live stops with coordinates verified on Google Maps
- [ ] The prototype's demo quests and fake creators replaced by real quests you and your co-admins create, with at least 3 scheduled in the first two test weeks
- [ ] Admin access for 1–2 co-admins
- [ ] Every item in Security rules tested with two accounts
- [ ] Mock role cookie, dev menu and `/dev` pages disabled in production
- [ ] "Add to Home Screen" tested on Android Chrome and iOS Safari
- [ ] A WhatsApp group for testers, used for feedback and bug reports

## Risks and open questions

The biggest risk is that quests get created but nobody actually goes. Plan for that from day one, not after launch.

| Risk | Mitigation |
| --- | --- |
| Nobody plays the quests | You run the first 2 quests yourself, with friends, in week 1 |
| A thin stop list makes every quest look the same | Seed 40–60 stops before launch, not just the 27 from the prototype |
| GPS is unreliable indoors and in dense areas like Balogun | 200 m radius, plus an unverified fallback approved by an admin |
| GPS can be faked, so check-ins can be cheated | Accepted among friends; stronger proof of visit before any venue pays per check-in |
| The review queue goes stale | Aim to review within 48 hours; 1–2 friends with admin access share the load |
| iOS PWA limits: no reliable install prompt, and storage can be cleared | Show a one-time "Add to Home Screen" guide for Safari; keep all state on the server |
| Venue details are wrong or a place has closed | Admins edit or archive the stop; existing quests keep showing it with a "closed" tag |

**Open questions**

- [ ] Should self-paced quests count toward "played", or only scheduled group quests?
- [ ] Who are the 1–2 co-admins for the test?
- [ ] Is the WhatsApp link enough for coordination, or do testers need in-app updates?
- [ ] What is the final app name? Decide before any public launch.
