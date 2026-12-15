# Demo sign-in (temporary) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One private page on the console where a tap signs the browser in as the owner, agent, VA, seller or buyer demo account.

**Architecture:** The console (which holds the service key) checks a private link against a hash in the database, lists the demo accounts, and asks Supabase Auth for a one-time token per sign-in. Staff tokens are redeemed on the console; member tokens are redeemed by a small route on the website. All rules about who and when live in SQL functions tested with PGlite.

**Tech Stack:** Next.js 15 App Router (route handlers, server actions), `@supabase/ssr` + `supabase-js` (`auth.admin.generateLink`, `auth.verifyOtp`), Postgres functions, Vitest, PGlite.

**Spec:** `docs/superpowers/specs/2026-12-15-demo-sign-in-design.md`

## Global Constraints

- Temporary: off until an admin creates a link; a guard test ties its removal to launch.
- The service key stays in the console only. The website gets no new secret and no new environment variable.
- No secret, token, hash or email address in the repository, in logs or in test output.
- Only the hash of the link's key is stored. Key: 32 random bytes, base64url (43 characters). Hash: SHA-256, hex.
- Cookie: `vabrato_demo`, http-only, `secure` in production, `sameSite=lax`, path `/`, 30 days.
- A locked device sees "page not found" on `/demo`, never a hint that the page exists.
- Console roles `admin`, `agent`, `va`, `tc` open the console; `seller`, `buyer`, `both` open the website at `/my`.
- Follow the repo's rules: RLS on every table, definer functions with a pinned `search_path`, tests with each change, `pnpm typecheck`, `pnpm lint` and `pnpm test` green, WCAG 2.2 AA.
- Not applied to the hosted database and not merged until the owner says so.

## Review Focus

1. An old link after "Make a new link" or "Turn off": `/demo` and the buttons must answer "page not found" / locked, not an error. (Task 1 tests the functions; Task 3 tests `demoSignIn` returning `locked`.)
2. A demo account that was deleted: its button disappears and nothing else breaks. (Task 1: cascade test.)
3. Supabase Auth refusing (`generateLink` or `verifyOtp` error): the person lands back on `/demo` with a plain message, with no session half set. (Task 3.)
4. `PUBLIC_SITE_URL` with a trailing slash, or unset: the website hand-off address is still well formed. (Task 2.)
5. Someone feeding the website route a token that isn't ours (a member's emailed `pkce_…` token, or a valid token for a non-demo account): refused, and any session it opened is closed. (Task 5.)

---

### Task 1: Database (migration 0052)

**Files:**
- Create: `packages/db/supabase/migrations/0052_demo_sign_in.sql`
- Create: `packages/db/test/demo-sign-in.test.ts`
- Modify: `packages/db/src/types.gen.ts` (two tables, seven functions; regenerate from hosted when the migration is applied and replace if it differs)

**Interfaces (Produces):**
- `demo_login_gate (singleton boolean pk default true check (singleton), key_hash text check hex-64 or null, updated_by uuid → profiles on delete set null, updated_at timestamptz)`; one row inserted; RLS on, no policies.
- `demo_logins (key text pk ^[a-z][a-z0-9_]{0,31}$, profile_id uuid not null unique → profiles on delete cascade, label text 1–40 chars, sort smallint not null default 0)`; RLS on, no policies.
- Service role only (revoked from `public`, `anon`, `authenticated`):
  - `demo_login_open(p_key_hash text) returns boolean`
  - `demo_login_accounts(p_key_hash text) returns table (key text, label text, role user_role)` ordered by `sort, key`; empty unless open
  - `demo_login_target(p_key_hash text, p_key text) returns table (email text, role user_role)`; a row only when open and listed
  - `demo_login_fill() returns table (key text, outcome text)`; per role `admin→owner/Owner`, `agent→agent/Agent`, `va→va/VA`, `tc→tc/TC`, `seller→seller/Seller`, `buyer→buyer/Buyer`, `both→both/Buyer and seller`, skipping ids like `de300000-%`; outcome `listed` (exactly one account, upserted), `none`, or `several` (row left as it was)
- Signed-in:
  - `demo_login_status() returns jsonb` `{ "on": boolean, "since": timestamptz|null, "accounts": [{ "key", "label", "role" }] }`; raises `admin_only` (42501) for anyone else
  - `set_demo_login(p_key_hash text) returns void`; null turns it off; a 64-hex value turns it on with that link; anything else raises `bad_key` (22023); admin only; writes `staff_audit` (`set_demo_login`, detail `{"on": boolean}`)
  - `is_demo_login() returns boolean`: on, and the caller is listed

- [ ] **Step 1: Write the failing tests** in `demo-sign-in.test.ts` (harness as in `deal-team.test.ts`; users: admin, agent, va, seller, buyer, a second seller, and a fictional `de300000-…` buyer):
  - `"is off until an admin sets a link"`: `demo_login_open(H)` false as service; `is_demo_login()` false for a listed buyer.
  - `"only an admin can turn it on, replace the link or turn it off"`: agent, seller and anon calling `set_demo_login` raise; admin succeeds; `'xyz'` raises `bad_key`.
  - `"opens for the current link only"`: after `set_demo_login(H1)`: open(H1) true, open(H2) false, open(null) false; after `set_demo_login(H2)`: open(H1) false; after `set_demo_login(null)`: open(H2) false.
  - `"lists and targets accounts only through an open link"`: accounts(H1) returns `owner, agent, va, seller, buyer` in that order with roles; accounts(H2) empty; target(H1,'seller') returns that seller's email and `seller`; target(H1,'nobody') and target(H2,'seller') return no row.
  - `"keeps the tables and link functions away from the API roles"`: `select` on both tables as `anon` and `authenticated` returns no rows; calling `demo_login_open/accounts/target/fill` as `anon` or `authenticated` raises permission denied.
  - `"fill lists the one account per role and reports the rest"`: with two sellers → seller `several` and no seller row; with one → `listed`; `tc` and `both` → `none`; the fictional buyer is never listed.
  - `"tells the website whether the signed-in person is a demo account"`: listed buyer true while on, false when off; the unlisted second seller false; not callable signed out.
  - `"shows status to admins only, and audits changes"`: status as admin has `on`, `since` and five accounts; as agent raises; `staff_audit` has one `set_demo_login` row per change with the actor.
  - `"drops the button when the account is deleted"`: deleting the buyer's profile removes its `demo_logins` row; accounts(H1) no longer has `buyer`.
- [ ] **Step 2: Run** `pnpm --filter @vabrato/db test -- demo-sign-in` → fails (relation/function does not exist).
- [ ] **Step 3: Write the migration** to the interfaces above (definer, `set search_path = public`, explicit revokes and grants).
- [ ] **Step 4: Run** the same command → passes; run `pnpm --filter @vabrato/db test` → all pass.
- [ ] **Step 5: Add the tables and functions to `types.gen.ts`** in the generator's order and format; `pnpm typecheck`.
- [ ] **Step 6: Commit** `Demo sign-in: tables and functions (0052)`.

### Task 2: Shared helpers

**Files:**
- Create: `packages/lib/src/demo-sign-in.ts`, `packages/lib/src/demo-sign-in.test.ts`
- Modify: `packages/lib/src/index.ts` (export it)

**Interfaces (Produces):** (Web Crypto only, no `node:` imports: the barrel is bundled for browsers)
- `DEMO_COOKIE = "vabrato_demo"`, `DEMO_COOKIE_MAX_AGE = 2592000`
- `newDemoKey(): string`; `isDemoKey(v: unknown): v is string` (`^[A-Za-z0-9_-]{43}$`)
- `hashDemoKey(key: string): Promise<string>` (SHA-256 hex)
- `demoUnlockUrl(consoleOrigin: string, key: string): string` → `<origin>/demo/unlock/<key>`
- `type DemoAccount = { key: string; label: string; role: UserRole }`
- `demoOpensIn(role: UserRole): "console" | "website"`
- `isDemoTokenHash(v: unknown): v is string` (`^[0-9a-f]{32,128}$`)
- `isDemoOtpType(v: unknown): v is "magiclink" | "email"`
- `demoRedeemUrl(siteOrigin: string, tokenHash: string, type: string): string` → `<origin>/auth/demo?token_hash=…&type=…`

- [ ] **Step 1: Failing tests:** `hashDemoKey("abc")` is `ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad`; `newDemoKey()` twice gives two different values that pass `isDemoKey`; `isDemoKey` rejects 42 and 44 characters, `+`, `/` and non-strings; `demoUnlockUrl("https://console.vabrato.com/", K)` has one slash before `demo`; `demoOpensIn` is `console` for `admin, agent, va, tc` and `website` for `seller, buyer, both`; `isDemoTokenHash` rejects `pkce_…`, upper case and 31 characters; `demoRedeemUrl("https://x.test/", "ab12…", "magiclink")` is `https://x.test/auth/demo?token_hash=ab12…&type=magiclink`.
- [ ] **Step 2:** `pnpm --filter @vabrato/lib test -- demo-sign-in` → fails (module missing).
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Same command → passes.
- [ ] **Step 5: Commit** `Demo sign-in: link key, hash and address helpers`.

### Task 3: Console: the page and signing in

**Files:**
- Create: `apps/va/src/lib/demo-sign-in.ts`, `apps/va/src/lib/demo-sign-in.test.ts`
- Create: `apps/va/src/lib/demo-actions.ts` (`"use server"`)
- Create: `apps/va/src/app/demo/page.tsx`, `apps/va/src/app/demo/unlock/[key]/route.ts`
- Create: `apps/va/src/lib/mls-access.ts` (move `verifyMlsAccess` out of `app/auth/callback/route.ts`, which then imports it)
- Modify: `apps/va/src/app/login/page.tsx`, `apps/va/src/app/login/login-form.tsx` (a "Demo sign-in" link when this device is unlocked)

**Interfaces:**
- Consumes: Task 1 functions; Task 2 helpers.
- Produces, in `demo-sign-in.ts`:
  - `type DemoService` = the service client's `rpc` and `auth.admin.generateLink`
  - `demoOpen(service: DemoService, cookie: string | undefined): Promise<boolean>`
  - `demoAccounts(service: DemoService, cookie: string | undefined): Promise<DemoAccount[] | null>` (null = locked)
  - `type DemoSignInResult = { kind: "locked" } | { kind: "failed" } | { kind: "console" } | { kind: "website"; url: string }`
  - `demoSignIn(deps: { service: DemoService; session: () => Promise<{ auth: { verifyOtp(...): ... } }>; siteUrl: string }, cookie: string | undefined, key: unknown): Promise<DemoSignInResult>`
- `demo-actions.ts`: `demoSignInAction(form: FormData): Promise<void>` → `locked` → `notFound()`; `failed` → `redirect("/demo?error=1")`; `console` → MLS access check, `redirect("/")`; `website` → `redirect(url)`.
- `GET /demo/unlock/[key]`: valid and open → set the cookie, `303` to `/demo`; otherwise `404` with body `Not found`. Always `Cache-Control: no-store` and `Referrer-Policy: no-referrer`.

- [ ] **Step 1: Failing tests** in `demo-sign-in.test.ts` (in-memory service: `rpc` answers from a table keyed by hash; `generateLink` returns `{ hashed_token: "ab".repeat(28), verification_type: "magiclink" }` and records the email; `verifyOtp` records its argument):
  - `"is locked without a cookie, with a malformed one, or with an old link"` → `demoOpen` false, `demoAccounts` null, `demoSignIn` `{ kind: "locked" }`, and `generateLink` never called.
  - `"lists the accounts for an unlocked device"`.
  - `"signs a staff account in on the console"` → `verifyOtp` called once with `{ token_hash, type: "magiclink" }`; result `console`.
  - `"sends a member to the website with the token, and sets no console session"` → result `website` with `https://site.test/auth/demo?token_hash=…&type=magiclink` (siteUrl given with a trailing slash); `verifyOtp` not called.
  - `"fails cleanly for an unknown account or when Supabase refuses"` → `failed` for key `nobody`, for a non-string key, for a `generateLink` error, and for a `verifyOtp` error.
  - `"never asks for a token for an email that is not on the list"` → the recorded `generateLink` emails are exactly the listed account's.
- [ ] **Step 2:** `pnpm --filter @vabrato/va test -- demo-sign-in` → fails (module missing).
- [ ] **Step 3:** Implement `demo-sign-in.ts`; then the action, the route, the page (bare layout like `/login`: logo, `h1` "Demo sign-in", one form and button per account with "Opens the console" / "Opens the website portal", the `?error=1` message, a link back to `/login`), the `mls-access.ts` move and the login link.
- [ ] **Step 4:** Tests pass; `pnpm --filter @vabrato/va typecheck`; `pnpm lint`.
- [ ] **Step 5: Commit** `Demo sign-in: console page, private link and one-tap sign-in`.

### Task 4: Console: Settings panel

**Files:**
- Create: `apps/va/src/app/settings/demo-sign-in.tsx` (server), `apps/va/src/app/settings/demo-link-form.tsx` (client)
- Modify: `apps/va/src/lib/demo-actions.ts`, `apps/va/src/app/settings/page.tsx`
- Test: `apps/va/src/lib/demo-actions.test.ts`

**Interfaces (Produces):**
- `interface DemoLinkState extends ActionState { link?: string }`
- `createDemoLinkAction(prev: DemoLinkState): Promise<DemoLinkState>`: makes a key, calls `set_demo_login(hash)` as the signed-in person, sets this browser's cookie, returns `{ error: null, link }`. A database refusal returns `{ error: "Only an admin can do this." }` and no link.
- `turnOffDemoAction(prev: ActionState): Promise<ActionState>`: `set_demo_login(null)`, clears the cookie.
- The panel (admins only): status from `demo_login_status()`, the accounts it covers, "Create demo link" / "Make a new link" (shows the link once, with a Copy button and a "shown once" note), "Turn off", and a line that it is temporary.

- [ ] **Step 1: Failing tests** in `demo-actions.test.ts` (mock `@/lib/supabase-server`, `next/headers` cookies, `next/cache`):
  - `"creates a link whose hash, not key, goes to the database"` → the `rpc` argument is 64 hex characters, differs from the key in the returned link, and equals `hashDemoKey` of that key; the link starts with the console origin + `/demo/unlock/`; the cookie is set to the key with the constraints' options.
  - `"returns no link when the database refuses"`.
  - `"turning off clears the link in the database and this browser's cookie"`.
- [ ] **Step 2:** run → fails.
- [ ] **Step 3:** Implement actions and panel; add the panel to Settings after "Connected accounts".
- [ ] **Step 4:** Tests pass; typecheck; lint.
- [ ] **Step 5: Commit** `Demo sign-in: create, replace and turn off the link in Settings`.

### Task 5: Website: redeem a member token

**Files:**
- Create: `apps/web/src/member/demo.ts`, `apps/web/src/member/demo.test.ts`
- Create: `apps/web/src/app/auth/demo/route.ts`

**Interfaces:**
- Consumes: `isDemoTokenHash`, `isDemoOtpType` (Task 2); `is_demo_login()` (Task 1).
- Produces: `redeemDemoToken(supabase, tokenHash: unknown, type: unknown): Promise<"ok" | "invalid" | "not_demo">`; `GET /auth/demo` → `ok`: `302` to `/my`; otherwise `/sign-in?error=link`. `Cache-Control: private, no-store`, `Referrer-Policy: no-referrer`.

- [ ] **Step 1: Failing tests** (`demo.test.ts`, fake client recording calls):
  - `"signs a demo account in"` → `ok`; `verifyOtp` called with the hash and type; no `signOut`.
  - `"refuses a token that is not ours without calling Supabase"` → `invalid` for `pkce_abc…`, for an upper-case hash, for a missing hash and for type `recovery`; `verifyOtp` not called.
  - `"reports an expired or used token"` → `invalid` when `verifyOtp` errors.
  - `"signs out anyone who is not a demo account"` → `not_demo`; `signOut` called once; also when the `is_demo_login` call itself errors.
- [ ] **Step 2:** `pnpm --filter @vabrato/web test -- member/demo` → fails.
- [ ] **Step 3:** Implement `demo.ts` and the route.
- [ ] **Step 4:** Tests pass; typecheck; lint.
- [ ] **Step 5: Commit** `Demo sign-in: website route that redeems a member token`.

### Task 6: Launch guard and notes

**Files:**
- Modify: `apps/web/src/__tests__/guards.test.ts`, `docs/STATUS.md`

- [ ] **Step 1: Failing-first check:** add `"demo sign-in is gone before the site can be indexed"`: while `apps/web/src/app/auth/demo` or `apps/va/src/app/demo` exists, the root layout's `robots: { index: false, follow: false }`, the `robots.ts` disallow and the `X-Robots-Tag` header must all be present. Prove it can fail: remove the `X-Robots-Tag` rule locally, run, see it fail, restore.
- [ ] **Step 2:** Add the STATUS section (what it does, how the owner uses it, what ship day needs: apply 0052, `select * from demo_login_fill()`, regenerate types, merge, live check; removal at S9).
- [ ] **Step 3: Commit** `Demo sign-in: launch guard and status notes`.

### Task 7: Whole-branch check

- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm test` → all pass; both apps build.
- [ ] Run both apps locally against a stand-in for Supabase (PostgREST functions and the Auth endpoints `admin/generate_link`, `verify`, `user`) and walk: locked `/demo` → 404; unlock link → `/demo`; each button; the website hand-off; Settings create / new link / off. Screenshots at 390 px and 1280 px; axe on `/demo`.
- [ ] Push, open the pull request, wait for CI. Stop there: applying 0052 to hosted and merging wait for the owner.
