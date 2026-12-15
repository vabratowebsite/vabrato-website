# Demo sign-in (temporary): design

Approved by the owner on 2026-12-15 ("go for the demo sign in proposal").

## Why

Demos mean switching between five Google accounts: one each for the owner
(admin), an agent, a VA, a seller and a buyer. The built-in mailer also caps
email links at about two an hour. The owner wants one tap per role while the
product is a demo.

## Goals

- One page, "Demo sign-in", with a button per role. Owner, agent and VA open
  the console signed in. Seller and buyer open the website portal signed in.
- The buttons sign into the accounts that already carry the demo data (one
  per role). No new people.
- Only someone holding the private demo link can reach the page. Everyone
  else gets "page not found".
- The owner creates the link, replaces it and turns the whole thing off from
  console Settings, without a developer.
- It cannot survive launch by accident.

## Non-goals

- Signing in as an arbitrary person. Only accounts listed for demo sign-in.
- A role switcher inside pages, or demo banners.
- Demo accounts for roles nobody uses today (TC, buyer-and-seller). The
  design allows them later without a code change.

## Anti-goals

- An owner login that a stranger can use. The draft site is public and so is
  this repository; an admin can change settings, publish to the site and use
  the Google Calendar connection.
- The database's service key in the public website's environment.
- Any secret in the repository, in logs, or in a chat.

## Approaches considered

1. **Console mints, website redeems (chosen).** The page lives on the
   console, which already holds the service key. For each sign-in it asks
   Supabase Auth for a one-time token for the listed account. Staff roles
   redeem it on the console. Member roles are sent to a small website route
   that redeems it there. The website needs no new secret.
2. **Give the website the service key and put buttons in both apps.**
   Simpler flows, but the key that bypasses every access rule would sit in
   the public site's environment for a temporary feature.
3. **Shared passwords on the five accounts.** No service key needed, but a
   long-lived password in two places, password sign-in switched on only for
   this, and no clean way to rotate.

## How it works

- **The link.** An admin presses "Create demo link" in Settings. The console
  makes a random 256-bit key, stores only its SHA-256 hash, and shows the link
  once: `<console>/demo/unlock/<key>`. Opening it sets an http-only cookie for
  30 days and goes to `/demo`. "Make a new link" replaces the hash, so the
  old link and every unlocked device stop working. "Turn off" clears it.
- **The page.** `/demo` on the console. Without a valid cookie it answers
  "page not found". With one, it lists the demo accounts as buttons.
- **Signing in.** The console asks Supabase Auth (admin API) for a
  magic-link token for that account. No email is sent. Staff: the console
  verifies the token and sets its own session. Members: the browser is sent
  to `<website>/auth/demo?token_hash=…`, which verifies it, checks the
  account is on the demo list, and opens `/my`. An account that is not on the
  list is signed straight out.
- **The rules live in the database.** Two tables that only the service role
  can read (the link's hash; the list of demo accounts) and a few functions.
  The functions that check a link are callable by the service role only; the
  Settings functions check for an admin and write to the staff audit log.
- **Which accounts.** `demo_login_fill()` lists the one account per role,
  skipping the fictional seeded people, and reports any role with none or
  more than one. No email address appears in the repository.

## Temporary

- Off until an admin creates a link.
- A guard test fails if the demo sign-in pages still exist once the site is
  allowed to be indexed (launch, S9).
- Removal at launch: delete `apps/va/src/app/demo`, the Settings panel,
  `apps/web/src/app/auth/demo`, and drop the 0052 objects in a new migration.

## Left to the builder

File layout, test structure, wording of the page and the Settings panel
(plain, like the rest of the console).
