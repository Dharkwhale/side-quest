# Auth screens and live API — design

**Branch:** `feat/auth`  
**API base:** `https://side-quest-rm6i.onrender.com`  
**Date:** 2026-10-27

## Intent

Players can create an account and sign in against the real backend, while
still browsing Discover and quest pages as a guest. The candy light/dark
look stays consistent with the rest of the player app. Sign-up is allowed
(a deliberate change from the PRD’s “no passwords / magic + Google only”
line — password email auth is in scope because the live API exposes it).

## Goals

- Sign-in screen (layout **B**), separate Sign-up, Magic link, Forgot and
  Reset password screens — all candy player tokens, light and dark.
- Consume the live Auth endpoints under `/api/v1/auth/…`.
- Guests may browse Discover and quest detail; mutating actions require
  a session. Tapping a gated action sends them to Sign in; after success
  they return to the **same page/sheet and tap again** (no auto-complete).
- Google sign-in and magic-link verify work via the backend’s redirect
  flows.
- Auth against the live Render API this milestone. Quests / join /
  check-in HTTP comes in follow-ups (“we will get there”). Until then,
  soft-gate → sign-in → return → second tap (may still be mock for that
  resource).

## Non-goals (this milestone)

- Wiring Quests, Stops, Suggestions, Check-ins, Admin HTTP adapters
  (Auth + session identity only).
- Redesigning admin auth UI (JWT/session replaces the mock role cookie
  when present).
- Public “Recently completed” feed.
- Perfect parity with Auth.js-on-Next from the PRD — external API owns
  auth.

## Anti-goals

- A light-only auth skin that ignores dark mode.
- Blocking Discover/quests behind a login wall.
- Dropping the user on Discover after sign-in when they came from a
  gated action (must return to the same place).
- Auto-firing join/create after login.

## Agreed UI

### Sign in (`/sign-in`) — layout B

1. Brand (`APP_NAME`) + short welcome  
2. Card: email, password  
3. “Forgot password?” under the fields  
4. Primary **Sign in**  
5. “New here? **Sign up**”  
6. One **OR** divider  
7. **Continue with Google**  
8. **Sign in with magic link** (stacked under Google, no second divider)

Uses player candy tokens. Form fields stay white/`field-ink` in both
schemes. Respects `prefers-color-scheme` via existing CSS variables.

### Sign up (`/sign-up`) — separate full screen + verify

Back to sign-in. Title like “Join {APP_NAME}”. Fields: name, email,
password, confirm password. Primary **Create account**.

After a successful sign-up (API returns **204**, no token yet), go to
**`/sign-up/verify`**: enter the email code from their inbox, then
**Verify**. On success the API returns `{ token, user_id }` — store the
JWT and treat them as signed in (same as Log in). Link back to Sign in
if they already have an account. Social / magic stay on Sign in only
for v1.

### Magic link (`/sign-in/magic`) — separate full screen

Email + **Send magic link**, then a “check your email” state.
Opening the email hits `GET …/magic-link/verify` (backend redirects).

### Forgot / reset — separate full screens

- `/sign-in/forgot` — email + send reset  
- `/sign-in/reset` — new password (+ confirm), token from query string  

### Guest browse + gate

Allowed without a session: Discover, quest detail (read), other
read-only browsing.

Gated: join/leave, create/edit/delete quest, check-in, suggest a stop,
other mutating player actions. Soft-gate on CTAs (not hard-block whole
routes), except where identity is already required.

Flow: guest taps gated control → `/sign-in?next=<returnUrl>` → after
success, return to that URL; player taps the action again.

### After idle sign-in (no `next`)

Land on `/discover`.

## Two different hosts (do not mix)

| What | URL |
|------|-----|
| **This Next.js frontend** | `http://localhost:3000` |
| **Postman `{{baseUrl}}` (API)** | `https://side-quest-rm6i.onrender.com` |

Postman talks to the **API**. The frontend on `:3000` calls that API via
`NEXT_PUBLIC_API_BASE_URL`. Do not set Postman `baseUrl` to
`localhost:3000` unless the backend itself runs there.

## API surface (from Postman Auth folder)

Base: `https://side-quest-rm6i.onrender.com`

| Action | Method | Path | Body / query | Success |
|--------|--------|------|--------------|---------|
| Dev login | POST | `/api/v1/auth/dev-login` | `{ email, name }` | **201** `{ token, user_id }` (dev UI only) |
| Sign up | POST | `/api/v1/auth/signup` | `{ email, password, name }` | **204** empty (not signed in yet) |
| Verify sign-up | POST | `/api/v1/auth/signup/verify` | `{ email, code }` | **200** `{ token, user_id }` |
| Log in | POST | `/api/v1/auth/login` | `{ email, password }` | **200** `{ token, user_id }` |
| Forgot password | POST | `/api/v1/auth/password/forgot` | `{ email }` | (send; response TBD when exercised) |
| Reset password | POST | `/api/v1/auth/password/reset` | `{ token, password }` | (from email link token) |
| Request magic link | POST | `/api/v1/auth/magic-link` | `{ email, redirect }` e.g. `"/discover"` | |
| Open magic link | GET | `/api/v1/auth/magic-link/verify` | `?token=&redirect=` | backend redirects into app |
| Start Google | GET | `/api/v1/auth/google` | `?redirect=/discover` (or return URL) | browser OAuth redirect |
| Sign out | POST | `/api/v1/auth/logout` | none (Bearer expected) | |

**Session:** JWT as `token` (+ `user_id`) after verify, login, or
dev-login. Store and send `Authorization: Bearer <token>`. Default:
`localStorage` + Bearer.

Same email/password works for Log in after the account is verified.

**Still useful if you have them:** Sign out response + Auth header;
failed Log in 4xx body; Me with Bearer. Not blockers to start UI.
## Technical approach

- `NEXT_PUBLIC_API_BASE_URL=https://side-quest-rm6i.onrender.com`.
- Auth HTTP module + session store; quests stay on mock until later.
- Auth routes: fullscreen group, candy shell, max 440 px.
- Soft-gate CTAs; sign out from header once signed in.
- Note PRD delta in `docs/ai-memory/progress.md` (no `docs/PRD.md` edit
  unless asked).
- Tests: validation, gate → return URL, mocked `fetch` for auth client.
- No agent commit/push.

## Left to the builder

- Copy polish within the structure above  
- Confirm-password client-only vs API field  
- Loading / error toasts matching create forms  
- Dev-login under `devToolsEnabled`  

## Out of scope follow-ups

- Full HTTP adapter for Quests, Stops, Suggestions, Admin  
- Recently completed feed  
