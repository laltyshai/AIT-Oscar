# Winter Awards: Oscar-style nominations and voting

A Christmas-flavoured voting site for a university awards event, built with **Laravel for Rust** (`laravel-rust` 0.3), Inertia + React + TypeScript and PostgreSQL. Every fairness rule lives on the server, in `src/actions/`.

## How the event works

| Phase                    | What voters do                                                                                     | What organisers do                                       |
| ------------------------ | -------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| **Before**               | See the countdown                                                                                  | Add nominations, set the schedule                        |
| **Round 1: nominations** | Write in one person per nomination (first name, optional last name, year 1–4; teachers: name only) | Approve new names, merge duplicates, hide joke entries   |
| **Between rounds**       | Wait                                                                                               | Build the shortlist (top 5 per nomination, ties flagged) |
| **Round 2: final vote**  | Pick one winner per nomination from the shortlist                                                  | Watch live stats                                         |
| **Voting closed**        | Wait for the reveal                                                                                | Click **Publish results**                                |
| **Reveal**               | Break each envelope's seal to see the winner and vote shares                                       | Celebrate                                                |

The phase is computed from five timestamps (`event_config`). Voters can change their picks until each round closes.

### Rules the server enforces

- **One ballot per browser.** A voter is an anonymous id kept in the session cookie. Incognito mode or another device gives a second ballot (accepted trade-off). The `/data` routes sit behind the web group's CSRF protection.
- **Time windows.** Nominations are accepted only in round 1 and votes only in round 2 (`409` otherwise).
- **Results stay sealed.** Voters can never read votes. `GET /data/results` returns `null` until `reveal_at` has passed and an organiser has published.
- **Round 2 votes** must name someone on that category's shortlist (`422`).
- **Write-ins** are stored as `pending`. A voter may write in at most 9 new names per category; replacing a still-pending write-in edits it in place.
- **Organisers** are users with `is_admin = true`, signing in with email and password (login is throttled, 5 failed attempts per minute).

### Data model

```
event_config        5 timestamps, a single row
categories          title, description, position, nominee_type, shortlist (json of person ids), archived
people              first/last name, year, role, key, status (pending|approved|hidden), merged_into, created_by
nominations         round 1: unique (category_id, voter_id) -> person_id
votes               round 2: unique (category_id, voter_id) -> person_id
published_results   the tallies an organiser published (json)
users               organisers (is_admin)
```

Merged people keep `merged_into`; every tally follows the chain, so votes for "Aidana" and "Айдана К." add up.

## Pages

| Page                  | Route                                                                                                                |
| --------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Home                  | `GET /`                                                                                                              |
| Nominations (round 1) | `GET /nominate`                                                                                                      |
| Final vote (round 2)  | `GET /vote`                                                                                                          |
| Results               | `GET /results`                                                                                                       |
| Organiser sign in     | `GET /admin/login`                                                                                                   |
| Organiser dashboard   | `GET /admin` (overview) and `/admin/{schedule,nominations,people,shortlist,results}`; non-organisers see "No access" |

## JSON endpoints

Voter side (no login, session cookie + `X-XSRF-TOKEN` header):

| Endpoint                               | Purpose                                                                  |
| -------------------------------------- | ------------------------------------------------------------------------ |
| `GET /data/event`                      | Schedule, categories, approved names and merge aliases                   |
| `GET /data/picks/{nominations\|votes}` | This browser's picks, plus the names it wrote in itself                  |
| `PUT /data/nominations/{category}`     | `{ existingId }` or `{ newPerson: { firstName, lastName, year, role } }` |
| `DELETE /data/nominations/{category}`  | Withdraw a nomination                                                    |
| `PUT /data/votes/{category}`           | `{ personId }`                                                           |
| `DELETE /data/votes/{category}`        | Clear a vote                                                             |
| `GET /data/results`                    | Published results after the reveal, `null` before                        |

Organiser side (`/admin/data/*`, signed in as an admin: `401` for guests, `403` for other users):

| Endpoint                                         | Purpose                                           |
| ------------------------------------------------ | ------------------------------------------------- |
| `GET`/`PUT /admin/data/config`                   | Read / save the schedule (dates must be in order) |
| `GET`/`POST /admin/data/categories`              | List all (archived too) / create                  |
| `PUT`/`DELETE /admin/data/categories/{category}` | Edit (title, shortlist, archive …) / delete       |
| `GET /admin/data/people`                         | Every person with status and merge target         |
| `PUT /admin/data/people/{person}`                | Fix a name or year                                |
| `POST /admin/data/people/status`                 | `{ ids, status }`: approve, hide, reset           |
| `POST /admin/data/merges`                        | `{ sourceIds, targetId }`: merge duplicates       |
| `DELETE /admin/data/merges/{person}`             | Undo a merge                                      |
| `GET /admin/data/picks/{round}`                  | Every ballot of a round                           |
| `GET`/`POST`/`DELETE /admin/data/results`        | Read / publish (counts on the server) / withdraw  |

## Run it locally

Install the framework tooling once:

```sh
curl -fsSL https://laravel.com/install.sh | sh
```

Then, with PostgreSQL running:

```sh
createdb winter_awards                 # or point DATABASE_URL in .env at any Postgres database
cp .env.example .env                   # then set APP_KEY (laravel key:generate)
bun install
bun run build                          # pages, JS and CSS into public/build
cargo run -- migrate
cargo run -- db:seed                   # an organiser account and sample categories and names
cargo run                              # http://127.0.0.1:8000
```

The seeder creates the organiser `admin@example.com` / `password` (override with `ADMIN_EMAIL` and `ADMIN_PASSWORD` before seeding; **change it in production**) and a schedule where round 1 is open. `bun run dev` runs the server and asset watchers together.

### Docker

```sh
cp .env.example .env
docker compose build
docker compose exec app app db:seed     # once: organiser account and sample data
docker compose run --rm --no-deps app app key:generate --show	  # generate APP_KEY. Copy and paste the output to the .env as APP_KEY
docker compose up -d
```

The container applies migrations on start. Postgres creates the `winter_awards` database only when its volume is empty: if you ran an earlier compose file, reset it with `docker compose down -v`.

## Checks

```sh
cargo test                    # unit tests (names, tally, phases) and HTTP feature tests
cargo clippy --all-targets
bun check                     # TypeScript's type checking
bun run test                  # names / tally / phase helpers on the client
bun run build
```

Rust tests need a reachable PostgreSQL (`DATABASE_URL`); each test runs on an isolated, rolled-back database.
