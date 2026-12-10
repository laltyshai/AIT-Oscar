# Winter Awards: Oscar-style nominations and voting

A bright, Christmas-flavoured voting site for a university awards event, built with React, TypeScript and Vite on Firebase (Auth + Firestore + Hosting). There's no custom backend: every fairness rule is enforced by `firestore.rules`.

## How the event works

| Phase                    | What voters do                                                                                                                                                    | What organisers do                                       |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| **Before**               | See the countdown                                                                                                                                                 | Add nominations, set the schedule                        |
| **Round 1: nominations** | Write in one person per nomination: first name, optional last name, year 1–4 (teachers: name only). Existing names are suggested as they type, Cyrillic or Latin. | Approve new names, merge duplicates, hide joke entries   |
| **Between rounds**       | Wait                                                                                                                                                              | Build the shortlist (top 5 per nomination, ties flagged) |
| **Round 2: final vote**  | Pick one winner per nomination from the shortlist                                                                                                                 | Watch live stats                                         |
| **Voting closed**        | Wait for the reveal                                                                                                                                               | Click **Publish results**                                |
| **Reveal**               | Break each envelope's seal to see the winner and vote shares                                                                                                      | Celebrate                                                |

Voters can change their picks until each round closes. Partial ballots are fine.

### Rules the database enforces

- **One ballot per browser.** Voters are Firebase _anonymous_ users, so the browser remembers them with no login. Accepted trade-off: incognito mode or another device gives a second ballot. Turn on App Check (below) to block scripted voting.
- **Time windows.** Writes outside the configured times are rejected server-side, even from a tampered page.
- **Results stay sealed.** Voters can never read votes. They can read `results/final` only after `revealAt`, and only if an organiser published it.
- **Round 2 votes** must name someone on that category's shortlist.
- **Write-ins** are created as `pending` only. Their ids are `{uid}_{categoryId}[_2..9]`, which caps spam per browser. Voters can't approve anything.
- **Admins** are email/password users with a document at `admins/{uid}`.

### Data model (Firestore)

```
config/event                       title, subtitle, 5 phase timestamps
admins/{uid}                       {} (created by hand)
categories/{catId}                 title, description, order, nomineeType, shortlist[], archived
categories/{catId}/nominations/{uid}   { personId, updatedAt }   round 1
categories/{catId}/votes/{uid}         { personId, updatedAt }   round 2
people/{personId}                  firstName, lastName, year|null, role, key, status, mergedInto
directory/approved                 public autocomplete list + merge aliases (1 read per visitor)
results/final                      published tallies, readable after reveal
```

Merged people keep `mergedInto`. Every tally follows the chain, so votes for "Aidana" and "Айдана К." add up.

## Set up Firebase (one time)

The project uses [Bun](https://bun.sh) to install packages and run scripts. Install it, then run `bun install` in the project folder.

1. Create a project at <https://console.firebase.google.com> (the free Spark plan is enough).
2. **Build → Authentication → Sign-in method:** enable **Anonymous** and **Email/Password**.
3. **Build → Firestore Database:** create a database (production mode).
4. **Authentication → Users → Add user:** add the organiser's email and password. Copy the **User UID**.
5. **Firestore → Start collection** `admins`, document id = that UID, no fields needed.
6. **Project settings → Your apps → Web app:** register an app, then copy the config values into `.env.local` (see `.env.example`).
7. Put the project id in `.firebaserc`.
8. Deploy:
   ```powershell
   bunx firebase login
   bun run deploy
   ```
   This builds the site and deploys hosting and security rules.
9. Open `https://<project>.web.app/admin`, sign in, then set the **Schedule** and add **Nominations**.

Optional: **App Check.** Create a reCAPTCHA v3 key, register it under App Check in the console, put the site key in `VITE_RECAPTCHA_SITE_KEY`, and enforce App Check for Firestore once you've seen traffic come through.

## Demo mode (no Firebase needed)

If the build has no Firebase API key, the site runs as a **demo**: sample nominations and people,
and every visitor's nominations and votes are kept only in their own browser. A small "Demo" bar at the
bottom switches the whole site between **Nominations**, **Final vote** and **Results**, so every screen
can be shown. The organiser page only shows a note in demo mode. Useful for showing the design before
Firebase is set up; just enable GitHub Pages (step 2 below) and push.

```powershell
bun run dev                # local demo (no .env.local)
```

To force demo mode even with keys present, build with `VITE_DEMO=true`.

## Publish on GitHub Pages (instead of Firebase Hosting)

Firebase still stores the votes; GitHub Pages only serves the website at
`https://<user>.github.io/AIT-Oscar/`. The workflow in `.github/workflows/deploy-pages.yml`
tests, builds and publishes the site on every push to `main`.

1. Do steps 1–6 of the Firebase setup above. You can skip step 8 (hosting).
2. **GitHub → Settings → Pages → Build and deployment → Source: GitHub Actions.**
3. **GitHub → Settings → Secrets and variables → Actions → New repository secret.** Add each value from your `.env.local`:
   `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`,
   plus `VITE_RECAPTCHA_SITE_KEY` if you use App Check.
4. **Firebase console → Authentication → Settings → Authorized domains → Add domain:** `<user>.github.io`.
5. Publish the database security rules once (and again whenever `firestore.rules` changes):
   ```powershell
   bunx firebase deploy --only firestore:rules
   ```
6. Push to `main`, or run the workflow by hand under **Actions → Deploy to GitHub Pages → Run workflow**.
   The address appears on the run's summary page.

Notes:

- GitHub Pages is free for public repositories. A private repo needs a paid GitHub plan.
- GitHub Pages can't route every address to the app, so the workflow copies `index.html` to `404.html`.
  Shared links such as `/AIT-Oscar/vote` still open, though the browser receives them as a "404" page.
- The base path comes from the `BASE_PATH` variable (see `vite.config.ts`). Without it the build targets `/`,
  so `bun run deploy` to Firebase Hosting keeps working.

## Run locally with emulators (no Firebase project needed)

```powershell
bun install
bun run emulators          # terminal 1: Auth + Firestore emulators, UI at http://localhost:4000
bun run seed               # terminal 2: demo data, round 1 open (also: bun run seed vote / reveal)
bun run dev:emu            # http://localhost:5173 and http://localhost:5173/admin
```

The emulator admin account is `admin@demo.test`. Its password is in `scripts/seed-emulator.mjs`. That account exists only in the local emulator.

## Tests

```powershell
bun run test               # name matching, transliteration, tallies, ties, shortlist
bun run test:rules         # 17 security-rule tests against the Firestore emulator (needs Java)
bun run typecheck
```

## Organiser checklist

- [ ] Nominations added (5–10), with the teacher nomination set to _Teachers_
- [ ] Schedule set: nominations, then final vote, then reveal (the reveal is usually the ceremony moment)
- [ ] During round 1: approve names daily (People → Waiting) so they show up as suggestions
- [ ] After round 1: People → Duplicates → merge, then Shortlist → save every nomination
- [ ] After round 2: Results → **Publish results** (anytime before `revealAt`; republishing is fine)
- [ ] At the ceremony: open `/results` on the big screen and break the seals one by one

## Project layout

```
src/lib/          firebase init, types, data access, name matching, tallies, phases
src/pages/        Home, Nominate, Vote, Results (voter side)
src/components/   NameInput (write-in + suggestions), Envelope (reveal), Countdown, Snowfall
src/admin/        dashboard: Overview, Schedule, Nominations, People, Shortlist, Results
firestore.rules   all access control
tests/            security-rule tests
scripts/          emulator seed
```
