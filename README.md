# sadra.nl

Sadra Shameli's personal site combines a portfolio and résumé with tools for trading, accounting and strength training. The application uses the Next.js App Router, React, TypeScript, tRPC, Better Auth and PostgreSQL through Drizzle.

## What's on the site

- The portfolio presents selected work. The résumé tools include an owner-only CV editor, cover letters and PDF export.
- The prop-firm calculator compares plans and models evaluations, drawdowns and payouts. It includes a simulator and position-size calculator.
- The trade checklist includes session preparation, a journal, a calendar and analytics.
- The private accounting workspace manages connections, imports, transactions and reconciliation rules.
- The private lifting tools track workouts, routines, training programs, progress and goals.

## Local development

Use Bun 1.5 or later, Make and Docker with Compose. `[run] bun = true` in [bunfig.toml](bunfig.toml) makes `bun run` start every tool with Bun, and also the child processes in which Turbopack isolates PostCSS and source loaders. `bunx` ignores that setting, so start a single test file with `bun run vitest run <file>`. From the repository root:

```sh
make install
bun run dev
```

`make install` copies [the environment example](.env.example) to `.env` when there is none, installs the Bun dependencies, starts the PostgreSQL service of [docker-compose.yml](docker-compose.yml) and applies the Drizzle schema. The example starts the site as it is; only sending mail and signing in with GitHub or Google need values of your own. Open <http://localhost:3200>. A phone on the same Wi-Fi opens the site at the address of this machine, such as `http://192.168.1.10:3200`. The database answers to this machine alone. `make pgadmin` starts pgAdmin, `make down` stops the containers, and `make reset` deletes the local database after a question. The [Makefile](Makefile) has the other local targets.

A second checkout runs beside the first one with values of its own in `.env`: `COMPOSE_PROJECT_NAME` for its containers and its database, `PORT`, `DATABASE_PORT` and `PGADMIN_PORT`, and the same ports in `NEXT_PUBLIC_SERVER_URL` and `DATABASE_URL`. An `.env` from before these ports still names 3000 and 5432 in those two addresses, while the site and the database now start on 3200 and 5532: change the addresses, or set `PORT=3000` and `DATABASE_PORT=5432`. GitHub and Google only accept a sign-in from an address that is registered with them, such as `http://localhost:3200/api/auth/callback/google`.

`bun run db:push` refuses every database that is not on this machine. The hosted database changes through migrations alone. Try a new one on a copy first, with a dump of the hosted database:

```sh
docker compose exec -T postgres createdb --username=sadra trial
docker compose exec -T postgres pg_restore --username=sadra --dbname=trial --no-owner --no-acl --single-transaction < database.dump
DATABASE_URL=postgresql://sadra:sadra@localhost:5532/trial bun run db:migrate
docker compose exec -T postgres dropdb --username=sadra trial
```

`bun run db:seed` fills the local database with samples and can run twice. It knows the database of the hosted site by its address or, behind a tunnel, by the login `site` that a deploy makes there. Nothing runs on that one without `--live`, and with it only the seeds that `bun run cli seed list` marks `(also live)`, so name them: `bun run db:seed lifting --live`. **That login is the only sign behind a tunnel.** Where it is not there yet, a tunnel to the live database counts as local, and every sample would go in: before the first deploy of the release that brings the login, after a way back to the [old volume](#moving-the-live-server), and on a new server until `migrate` has gone through once. Open no tunnel to the live database then. A dump restored here has no such login and rightly counts as local. A migration here with `SITE_DATABASE_PASSWORD` set makes it, and then the local database counts as the hosted one until `drop owned by site; drop role site;`.

`accounting:rules` only adds. Each e-Boekhouden credential remembers which rules and bank accounts it was ever given, so what somebody changed or deleted on the site stays that way. A rule is known by its direction and the text it matches, a bank account by its currency. So a new name, ledger or VAT code in the code does not arrive where the rule was given before, while a new `match` or `direction` makes it another rule: that one arrives, and the old one stays beside it. A new rule goes behind the others, because the first match wins. On a credential whose rules are older than this memory, the first run adds nothing: it lists what is not there, to be added by hand on the site. Do that run soon after the release that brings this memory, before a new rule comes into the code, and keep the output: it lists them only once.

### Environment variables

| Purpose                       | Variables                                                                                       |
| ----------------------------- | ----------------------------------------------------------------------------------------------- |
| Required application settings | `DATABASE_URL`, `AUTH_SECRET`, `NEXT_PUBLIC_SERVER_URL`                                         |
| Optional sign-in providers    | `AUTH_GITHUB_ID`, `AUTH_GITHUB_SECRET`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`                  |
| [Email](#email)               | `LETTERMINT_PROJECT_TOKEN`, `EMAIL_FROM`, `LETTERMINT_URL`                                      |
| Logging                       | `LOG_LEVEL`, `NODE_ENV`                                                                         |
| Local ports and containers    | `PORT`, `DATABASE_PORT`, `PGADMIN_PORT`, `COMPOSE_PROJECT_NAME`                                 |
| Error reports, build only     | `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_AUTH_TOKEN`, `SENTRY_RELEASE` |

### Production runtime

`bun run build` generates the Next.js standalone server and compiles it with Bun 1.5's experimental AOT compiler. Build on the target operating system and architecture. Run `bun run start` to try it on this machine, or copy `.next/site` and `node_modules/@img` to the same paths on the host and supply the runtime environment there. The executable reads `.env` from its launch directory. Browser code still runs as JavaScript. Development keeps Next.js hot reload.

The executable embeds the site assets and server routes. With an address for [error reports](#error-reports), the build uses Sentry's Bun plugin to instrument bundled modules before compiling them. Next.js installs its clock hook on a writable Date subclass because AOT protects built-in prototypes. The embedded filesystem is read-only, so the standalone server uses memory for revalidation and keeps optimised images in `image-cache` beside the executable. The native image library stays on disk in `node_modules/@img`: inside the executable, Bun would first unpack it to `/tmp`, and where that folder is read-only or mounted `noexec` every photo would silently go out in its original size. When the library does not load, the log and Sentry get an error tagged `images`.

The hosted site runs this executable: the [Dockerfile](Dockerfile) builds it for Linux.

`patches/` changes one line in the types of `use-intl`: with `exactOptionalPropertyTypes`, version 4.16.2 refuses the values of every text with a `select`. It changes nothing that runs. When a newer version accepts them without it, delete the folder, `patchedDependencies` in `package.json` and `COPY patches` in the Dockerfile.

### Error reports

Errors go to [Sentry](https://sentry.io) when the build has an address in `NEXT_PUBLIC_SENTRY_DSN`. It is written into the site, for the server and the browser alike; without it nothing of Sentry is in the site. Leave it empty while developing, and put it in front of the command and not in `.env`: the last step of the build does not read that file. A build with `SENTRY_ORG`, `SENTRY_PROJECT` and `SENTRY_AUTH_TOKEN` also sends source maps, so that a report shows the original code, and `SENTRY_RELEASE` names the version.

A report holds the kind of error, its cleaned words, its place in the code, the page, the version, the account ID, the internet address and the kind of browser, and Sentry gets the times of one visit in ten, so it shows about a tenth of the visits. The error page shows a number, which the report has as `request`. The same fault is told once in ten minutes, with `times` saying how often it came. Every number has its report, except when more than 20 errors come in ten minutes; the log of the `web` container has every one, as `digest`.

`src/lib/observability/` holds the files that every project of the owner shares, letter for letter: `scrub.ts`, `repeats.ts`, `browser-reports.ts`, `browser-sentry.ts`, `server-sentry.ts` and `tunnel.ts`. Change them in all projects or not at all; only `choices.ts` differs. What belongs to this site:

- A caught error that nobody expected goes to `captureError` in `logger.ts`, which writes it in the log and reports it. Its `fields` stay in the log.
- An expected answer, such as a refused key or booking, is no error. In the accounting code `tellFailure` decides that.
- Cleaning does not know every name, so what a person typed never goes along. An error whose message can repeat it has a field `detail` or `input`, as `ExplainedError` and `IsoDateError` have; then none of its words leave. Every answer of a tRPC procedure in our own words gets that field in `trpc.ts`, and in the browser in `unspokenErrorLink.ts`. In the private tools an error could repeat an amount, so there only a `TypeError` without a figure keeps its words, and an error of React keeps its number as `code` (`figures.ts`). A browser that opened such a page does so until the next full load.
- An address in a report hides every part that the site itself does not know, such as the name of an own exercise. The words it knows are in `choices.ts`, and a test compares them with the folders of `src/app`.
- Who it was comes from the login on the server: `nameMember` where a session is read, and `src/app/monitoring/route.ts` for the reports of browsers. The page says for whom it was made (`useSessionCheck`), so an error in a tab that somebody else left open names nobody.
- `/monitoring` takes only reports of our own pages, 200 kB at most, and drops errors without our own code, such as those of browser extensions. A limit that is reached stands in the log.
- Work that one visit starts and others share runs in `asNobody`, or its errors would name the first visitor: a lost database connection, the sending of mail, a notice to the owner. A cache that reads the database does it through `readForAll`, which also reports what broke: outside the cache Next.js only shows that something did. An answer that Next.js cannot store breaks after that, so only the log has it.

### Email

Every mail is a row in the table `mail_outbox` before it is sent. The site looks every five seconds, sends what is due through [Lettermint](https://lettermint.co) and deletes the row as soon as Lettermint has taken it. A mail that could not be sent is tried again, also after a restart, and never sent twice. The text of a mail with a link or a code is emptied when the link expires. Any other mail that was refused stays for 28 days after its last try, and one that waits for at most 59 days, so none stays longer than 87 days unless somebody sends it again by hand.

`EMAIL_FROM` is written as `Name <address>`. Only an address, as before, still works and gets the name of the owner; without it the site uses its own address. A corrected sender also counts for what waits. Without `LETTERMINT_PROJECT_TOKEN` nothing is sent: a production site then refuses every request for a mail, for a known and an unknown address alike, and reports it at its start. While developing, a password reset and a sign-up without mail settings only say so in the log. Real mail leaves only from a production site with an `https` address. Everything else sends only to `LETTERMINT_URL`, an inbox on this computer: `bun run email:inbox` shows what the local site sends on `http://127.0.0.1:3202`, and `bun run email:preview` shows every mail with invented texts on `http://localhost:3201`. Never start `email dev` itself: it sends each mail you open to an outside address.

The free plan gives 300 mails a month to a whole Lettermint team, so all sites in one team share them. This site sends at most 200 in 31 days ([src/server/email/rules.ts](src/server/email/rules.ts)), divided in parts:

- 40% for login, password and account mails of somebody whose browser logged in before. A cookie proves that. A stranger without an account cannot use this part, also not with the address of a member; with accounts of his own he can.
- 25% for people the site does not know yet, 5% for login links of visitors who asked often, 15% for the contact form and 5% for loudness alerts. A member on a new device counts as unknown, so when strangers use up this part, that member gets no login mail there either.
- The other notices take only what is left. A kind without a part of its own has a ceiling (`mostAMonth`), so that none of them takes it all.

[src/lib/auth/mailDoor.ts](src/lib/auth/mailDoor.ts) holds the limits for each visitor and address. They end within a day. What counts for 31 days only decides from which part a mail comes. When no part has room, the person reads that no mail can be sent.

Lettermint having taken a mail does not mean that it arrived. Fill in **Bounce and complaint forwarding** in its project with an address that somebody reads, and look under **Suppressions** when somebody misses a mail.

What waits, and what failed, is shown by these commands, in the terminal of the `web` container as `bun email.js list` and so on. When a message of the contact form cannot be sent, the log and Sentry say so, and `show` gives its text:

```sh
bun run cli email list
bun run cli email show <number>
bun run cli email retry <number>
bun run cli email remove <number> --yes
```

From a checkout, `retry` and `remove` refuse the live database unless `--live` is added. In the container they need nothing.

`src/server/email/` holds files that every project of the owner shares, letter for letter; only `theme.tsx`, `rules.ts` and `mail.ts` belong to this site, and the mails themselves stand in `src/lib/email/messages`. `src/cli/base/email-group.ts` and the files `email-inbox.ts`, `email-preview.ts` and `fake-lettermint.ts` in `tests/stubs` are shared too.

### Scripts and tests

| Command                                      | Purpose                                                                                            |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `bun run build` / `bun run start`            | Build and serve the production application.                                                        |
| `bun run db:generate` / `bun run db:migrate` | Generate and apply Drizzle migrations.                                                             |
| `bun run db:push`                            | Apply the schema to the local database, without a migration.                                       |
| `bun run db:seed`                            | Run seeds: by name or group (`iot`), from a list, or `--all`. On the live site only with `--live`. |
| `bun lint` / `bun fmt --check`               | Check code and formatting with Bun using [bunfig.toml](bunfig.toml).                               |
| `bun run fix`                                | Apply lint fixes and format the project. Stylelint checks CSS and SCSS rules.                      |
| `bun run check`                              | Run Bun type checks, lint and formatting checks, Stylelint, Knip and route tests.                  |
| `bun run test`                               | Run the unit and DOM tests in [tests/unit](tests/unit).                                            |
| `bun run test:integration`                   | Run the tests in [tests/integration](tests/integration).                                           |
| `bun run test:e2e`                           | Build the site, then run the Playwright suites in [tests/e2e](tests/e2e) on that build.            |

Install the browsers with `bun run playwright install chromium webkit` before the first browser test run. `bun run build:e2e` builds the site for the tests as `.next/site-e2e`; it removes `.next/site`, so run `bun run build` before the next `bun run start`. Every run stops after five minutes. Run one part with `bun run playwright test --project public`, or `private`, `homepage`, `shared-login`, `keyboard`, `keyboard-private` or `reports`. The two keyboard parts walk through every page with the Tab key. `reports` breaks a second copy of the site that has no database and reads what it reports; the build for the tests sends every report to a receiver on this machine.

The browser tests make what they need. Put `E2E_DATABASE_URL` in front of the command (Playwright does not read `.env`): the owner of a PostgreSQL server on this computer. Every run makes a database of its own there with `db:push` (the first migration expects tables, so `db:migrate` cannot fill an empty database), the seeds `iot` and `lifting`, two invented accounts and one record of each kind. The site under test uses that database, and the run removes it at the end. Without the variable, or with a server elsewhere, every run stops with one sentence that says so. No run reads or changes the database of `DATABASE_URL`.

Some integration tests are skipped until you name what they need in the same way. Use local databases only:

| Variables                | Tests                                                                                                                              |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| `FIGURES_DATABASE_URL`   | The figures of the imports list, in a database with the tables of the site                                                         |
| `SITE_ROLE_DATABASE_URL` | What the role `site` may do, and how mail is kept and sent, as the owner of a local server, in databases the tests make and remove |

## Production deployment

The site and its PostgreSQL database run as one Compose service in Dokploy, defined in [docker-compose.production.yml](docker-compose.production.yml). Every push to `release`, so every merged pull request, makes GitHub call the Dokploy webhook of that service. Dokploy runs the four steps of the command [below](#setting-up-another-server): it builds the image, starts the database if it is not running, applies the pending migrations with `migrate`, and only then puts the new site in the place of the old one. The build needs no database. When one of the first three steps fails, the old site keeps running; the deployment log in Dokploy says why.

Until the new site starts, the old one works on the new tables. So a migration only adds: what is no longer used goes in a later release. A migration that builds an index on a large table or changes its columns holds up the running site until it is done. A new site that builds but does not start leaves the site offline, because the old container is gone by then; the next release repairs it.

The site logs in to PostgreSQL as `site`, a role that reads and writes rows and nothing else. `migrate` works as the owner `sadra`. It makes the role, sets its password and grants it every table, at every deploy. A restored dump has no such rights, so deploy after each restore. After a change of `SITE_DATABASE_PASSWORD` the old site cannot open new connections from the moment `migrate` has set it until the new site takes over, so change it at a quiet hour and look whether that deploy finished.

A release that changes the `database` service leaves the running database alone until the last step, which replaces it together with the site. `migrate` first checks that the running database stands in the volume the release names, and stops the deploy when it does not. A database container that a deploy left unhealthy is not replaced by the next one: remove it by hand first.

**Never revert the `volumes` of [docker-compose.production.yml](docker-compose.production.yml), also not as part of a larger `git revert`.** Before the [move](#moving-the-live-server) the database stood in a volume with another name. A revert mounts that one again, and the site then shows the data of that day without any error.

After a build, `bun run weight` compares the JavaScript of every page with [scripts/pageWeight.json](scripts/pageWeight.json) and names the pages that grew by more than 5%. `bun run weight:save` stores the new sizes when the growth is meant. Nothing runs it by itself.

### Names

The server holds other applications too, so every name follows one pattern. `<app>` is the application name Dokploy shows, `APP_NAME` in the Compose file. [The container test](tests/unit/containers.test.ts) checks the production files.

| What                                | Name                             |
| ----------------------------------- | -------------------------------- |
| Compose project                     | `<app>`                          |
| Service                             | `web`, `migrate`, `database`     |
| Container, made by Compose          | `<app>-<service>-1`              |
| Network shared with Traefik         | `<app>`                          |
| Other network or volume             | `<app>_<what>`                   |
| Image built here                    | `localhost/<app>/<part>:current` |
| Traefik router, service, middleware | `<app>-<purpose>`                |
| Network alias                       | starts with the project's name   |

Never set `container_name`. A volume with data that exists nowhere else is `external`, with its full name. The routers and services that the **Domains** tab writes are named by Dokploy.

### Setting up another server

These steps are for a server that has no database of this site yet. For the server that is already live, see [Moving the live server](#moving-the-live-server).

1. Point the A record of the host name at the server, and its `www` name too. Add no AAAA record: Docker often hides the address of IPv6 visitors, and the request limits then count them all as one visitor.
2. In Dokploy, create a **Compose** service of type **Docker Compose**, connect this repository and set **Compose Path** to `./docker-compose.dokploy.yml`. Turn **Isolated Deployments** on: Dokploy then puts `web` on a network named after the application, which only Traefik shares. The addresses come from the **Domains** tab (step 5). Traefik also packs the pages, in Brotli with gzip for old browsers; the labels are meant for Traefik 3.8.3, so look at the version of an older server first.
3. On the server, make the volume of the database. `<app>` is the application name Dokploy shows. Nothing Dokploy does with the service removes this volume. Its **Clean unused volumes** does: it runs `docker volume prune --all`, which deletes every volume without a container, so never use it while the database is away.

    ```sh
    docker volume create <app>_postgres19_data
    ```

4. Set the command under **Advanced**. Dokploy keeps it in its own database, and puts `docker` in front of it:

    ```
    compose -p <app> -f docker-compose.production.yml -f docker-compose.dokploy.yml build migrate && docker compose -p <app> -f docker-compose.production.yml -f docker-compose.dokploy.yml up -d --wait --wait-timeout 300 --no-recreate database && docker compose -p <app> -f docker-compose.production.yml -f docker-compose.dokploy.yml run --rm --no-deps -T migrate && docker compose -p <app> -f docker-compose.production.yml -f docker-compose.dokploy.yml up -d --wait --wait-timeout 600 --remove-orphans
    ```

    The second file is the one of **Compose Path**, where Dokploy writes the routes. Without this command every deploy stops at once, before it builds anything: `web` in that file has neither an image nor a build. Dokploy's own command would take the old site away before the migration has run. No variable switches this off, so keep the file that way. An earlier command of this README is not stopped, because it names the production file itself, and one without the second file leaves the site without routes. So when the command changes here, set the new one in Dokploy before that release is merged.

5. Once the DNS records point at the server, add two rows in the **Domains** tab: Let's Encrypt blocks a host name for an hour after five failed attempts at a certificate. Both have service `web`, path `/`, port `3000`, **HTTPS** on and certificate **Let's Encrypt**. The second one only redirects to the first. Type the middlewares in this order. A change in this tab counts from the next deploy.

    | Host              | Middlewares                   |
    | ----------------- | ----------------------------- |
    | `<SITE_HOST>`     | `<app>-pack`, `<app>-plain`   |
    | `www.<SITE_HOST>` | `<app>-www`                   |

6. Fill in the **Environment** tab: `SITE_HOST` (the host name without `https://`, the same as in the first row of step 5), `POSTGRES_PASSWORD` and `SITE_DATABASE_PASSWORD` (each its own `openssl rand -hex 32`; the database keeps the first `POSTGRES_PASSWORD` it was made with), `AUTH_SECRET` and `LETTERMINT_PROJECT_TOKEN`. The sign-in providers, `EMAIL_FROM` (`Name <address>`, on a domain that Lettermint has verified), `LOG_LEVEL` and `SENTRY_DSN`, where [error reports](#error-reports) go, are optional. A change of `SENTRY_DSN` counts from the next deploy, because the build writes it into the site. With `SENTRY_ORG`, `SENTRY_PROJECT` and `SENTRY_AUTH_TOKEN` the build uploads source maps, so error reports show the original code; the token is a build secret and stays out of the image. A new token alone changes nothing, because Docker takes the build from its cache: it counts from the next commit. The login page is built with the sign-in providers, so deploy again after changing them. `AUTH_SECRET` also encrypts the stored accounting credentials, so a new value makes them unreadable.
7. Deploy once. `migrate` fails on the empty database, because the first tables predate the migrations. Restore a full dump, the `drizzle` schema included, and deploy again:

    ```sh
    docker exec -i "$(docker ps -q --filter label=com.docker.compose.project=<app> --filter label=com.docker.compose.service=database)" pg_restore --username=sadra --dbname=sadra --clean --if-exists --no-owner --no-acl --single-transaction < database.dump
    ```

8. Turn on **Auto Deploy** and add the webhook address Dokploy shows to the repository on GitHub, for push events with content type `application/json`.
9. Add a daily backup of the `database` service in Dokploy, to an encrypted destination in the EU: it holds the only copy of the data, and the privacy policy promises that no backup is kept longer than 45 days.

### Moving the live server

The live database stands in an older volume: `sadra-nl-postgres19`, or one that Compose made, which Dokploy can delete. This moves it once into `<app>_postgres19_data`, with the site stopped. A server whose volume Compose made also gets a new image and new settings of PostgreSQL, a role of its own for the site and new migrations, of which `0030` locks the table with the readings while it runs. All of that then happens while nobody uses the site. A server that already stands in `sadra-nl-postgres19` has had all that: `migrate` may say `Nothing to apply`, and of step 10 only Auto Deploy, Daily Docker Cleanup and the backup are left.

Until step 5 the site is online. From step 5 until step 9 it is offline, and what sensors send is lost. Do not make the volume earlier, do not press **Clean unused volumes**, and turn **Daily Docker Cleanup** off in Dokploy for the day: it deletes stopped containers, and with them the way back.

1. **Rehearse it first,** steps 4 to 9 word for word, on a computer that is not the server and with invented data of the same size. An earlier version of these steps, with other names, went well on 27 December 2026, with 1.9 million invented readings and every way back; do it again when these steps, a migration or the Compose file change. Then apply the migrations to a copy of the newest backup, as under [Local development](#local-development).

    _Check:_ every check below held, and `migrate` names `0030_reading_newest_per_sensor` and every migration after it, and ends without an error. Keep that line for step 8.

    _Way back:_ nothing has changed.

2. **Prepare Dokploy.** Turn **Auto Deploy** off. Turn **Isolated Deployments** on, add the two rows of step 5 above and set the command of step 4. Add `SITE_DATABASE_PASSWORD` (`openssl rand -hex 32`) if it is not there yet. Leave `POSTGRES_PASSWORD` as it is: a new value does not change the existing database, and `migrate` could no longer log in. Leave `RESEND_API_KEY` too: the old site needs it until it is gone. Make a backup now.

    _Check:_ the backup is in the list, and `docker network inspect <app>` shows `dokploy-traefik`.

    _Way back:_ undo the settings; the running site does not read them.

3. **Merge, and press Deploy.** This builds the image while the site runs, so the build of step 8 comes from the cache.

    _Check:_ the log ends with `external volume "<app>_postgres19_data" not found`, and the site still answers. Any other ending: stop here and look first.

    _Way back:_ nothing on the server has changed.

4. **Open one shell on the server** and keep it until the end. After a lost connection, this step is the only one to repeat: it finds everything again, also after step 8.

    ```sh
    app=<app>
    new="${app}_postgres19_data"
    image=postgres:19.0-alpine@sha256:6b82e2d3451fb17269ec8993e3aaad8e02f8d729c8c207a0a3cb83a3e938b6b8
    of() { docker ps -aq --filter label=com.docker.compose.project="$app" --filter label=com.docker.compose.service="$1" --filter label=com.docker.compose.oneoff=False; }
    volume_of() { docker inspect --format '{{range .Mounts}}{{if eq .Destination "/var/lib/postgresql"}}{{.Name}}{{end}}{{end}}' "$1"; }
    counts() { printf '%s\n' "select format('select %L, count(*) from %I.%I', tablename, schemaname, tablename) from pg_tables where schemaname in ('public', 'drizzle') order by schemaname, tablename \gexec" | docker exec -i "$1" psql --username=sadra --dbname=sadra --set=ON_ERROR_STOP=1 --tuples-only --no-align; }
    web=$(of web)
    database=$(of database)
    [ -n "$database" ] || database="$app"-way-back
    old=$(volume_of "$app"-old-database 2> /dev/null) || old=$(volume_of "$database")
    backend=$(docker inspect --format '{{range $name, $_ := .NetworkSettings.Networks}}{{println $name}}{{end}}' "$web" | grep '_backend$')
    echo "web=$web database=$database old=$old backend=$backend"
    df -h "$(docker info --format '{{.DockerRootDir}}')"
    docker system df -v | grep -- "$old"
    docker ps --all --filter volume="$new"
    ```

    _Check:_ each of the four names holds exactly one value, `old` is not `<app>_postgres19_data`, and the disk has room for a second copy. The first time the last command lists no container. After a lost connection it may show `<app>-copy`: wait until that is gone, remove the volume as in the way back of step 7, and do step 7 again.

    _Way back:_ nothing has changed.

5. **Stop the site and count the rows.** The site gets up to 30 seconds to finish. The result only replaces `before.txt` when the count worked, so a repeat after step 6 does no harm.

    ```sh
    docker stop "$web"
    counts "$database" > counted.txt && test -s counted.txt && mv counted.txt before.txt && cat before.txt
    ```

    _Check:_ `before.txt` names every table with a number.

    _Way back:_ `docker start "$web"`.

6. **Stop the database.**

    ```sh
    docker stop "$database"
    docker logs --tail 3 "$database"
    ```

    _Check:_ the log ends with `database system is shut down`.

    _Way back:_ `docker start "$database"`, then `docker start "$web"`.

7. **Make the volume, copy into it and compare,** in one go. It refuses while the database runs and when the volume holds anything already, so it never writes over a database. The second container keeps the old volume in use, so that no cleanup deletes it, and remembers its name.

    ```sh
    test "$(docker inspect --format '{{.State.Running}}' "$database")" = false \
        && docker volume create "$new" \
        && docker run --rm --name "$app"-copy --network none --volume "$old":/from:ro --volume "$new":/to --entrypoint sh "$image" -c 'test -z "$(ls -A /to)" && cp -a /from/. /to/ && sync && diff -r /from /to' \
        && docker run --detach --name "$app"-old-database --restart unless-stopped --network none --volume "$old":/var/lib/postgresql:ro --entrypoint sleep "$image" infinity \
        && echo "the copy is the same"
    ```

    _Check:_ it says `the copy is the same`, with no differences above it. Without that line, do not go on.

    _Way back:_ `docker rm -f "$app"-copy "$app"-old-database`, `docker volume rm "$new"`, then as in step 6. A copy that is not the same is removed in the same way and made again.

8. **Remove the old database container and press Deploy.** Without this the deploy would start the old container again, and `migrate` would stop it. The first half refuses when step 7 did not finish.

    ```sh
    docker inspect "$app"-old-database > /dev/null && docker rm "$database"
    ```

    _Check:_ the log says `Applied:` with the same migrations as in step 1 and `The role site may read and write rows.`, and the deploy ends well. When an earlier deploy got as far as `migrate`, a repeated one says `Nothing to apply` instead, and that is right.

    _The new database does not start:_ the next deploy keeps an unhealthy container as it is. Read `docker logs "$(of database)"`, repair the cause, remove it with `docker rm -f "$(of database)"`, and deploy again.

    _First way back, while the new database runs and the last step has not run yet:_ the new database takes the old login, so this brings the old site back on the copy, with all its data.

    ```sh
    docker start "$web"
    ```

    From then on the site writes to the new volume, and only that one is complete. Repair the cause and press Deploy again; nothing has to be copied or removed. **The second way back is closed now:** it would go back to the data of step 6 and delete everything written since, so it refuses.

    _Second way back, only when the new database does not run and the repair takes too long:_ put the old site back on the old volume. It refuses when the site has run since the copy was made, and can be repeated when it was interrupted.

    ```sh
    started=$(docker inspect --format '{{.State.StartedAt}}' "$web")
    copied=$(docker inspect --format '{{.Created}}' "$app"-old-database 2> /dev/null)
    if [ -z "$started" ] || [ -z "$old" ] || [ "$old" = "$new" ]; then
        echo "Stop: do step 4 again first"
    elif ! docker inspect "$app"-way-back > /dev/null 2>&1 && ! [[ $started < $copied ]]; then
        echo "Stop: the site has run since the copy was made, so only the new volume is complete"
    else
        of database | xargs -r docker rm -f \
            && docker volume rm --force "$new" \
            && { docker start "$app"-way-back 2> /dev/null || docker run --detach --name "$app"-way-back --restart unless-stopped --network "$backend" --network-alias sadra-nl-database --shm-size 128m --volume "$old":/var/lib/postgresql "$image"; } \
            && docker ps -aq --filter name="^$app-old-database\$" | xargs -r docker rm -f \
            && docker start "$web" \
            && database="$app"-way-back \
            && echo "the old site is back on the old volume"
    fi
    ```

    _Check:_ it says `the old site is back on the old volume`, and the site answers. The copy is gone, because it is out of date from now on, and every deploy stops at the missing volume. To begin anew, go on from step 5 in the same shell, or from step 4 in a new one.

    After the last step of the deploy the old site is gone, and both ways back with it: repair forward.

9. **Look at the result.**

    ```sh
    database=$(of database); volume_of "$database"
    counts "$database" | diff before.txt -
    docker exec "$database" psql --username=sadra --dbname=sadra --command "select usename, count(*) from pg_stat_activity where client_addr is not null group by usename"
    ```

    _Check:_ the volume is `<app>_postgres19_data`. `__drizzle_migrations` has one row more for each migration that step 8 named, and `mail_outbox` and `mail_tally` stand there as new and empty; other differences are only what the new site has written since, such as readings, sessions and request limits. **Fewer rows in `sadranl_reading` than before mean a wrong copy: stop the site at once with `docker stop "$(of web)"`,** and look before anything else is written. The site logs in as `site`. Then log in, open a photo, a CV as PDF and the accounting, and see a new reading arrive.

    _Way back:_ there is none without loss. The old volume holds the data of step 6 and nothing after it, so a fault from here on is repaired with a new release.

10. **Finish.** Turn **Auto Deploy** and **Daily Docker Cleanup** on again, and make a backup by hand. Remove `RESEND_API_KEY`: this release sends through Lettermint alone.

    Then run the booking rules once, from a checkout of this release on your own computer. This release starts to remember which rules an e-Boekhouden credential was given, and this first run only lists what is missing there; it adds nothing to a credential that has rules. The database publishes no port, but the server itself reaches it. On the server, in the shell of step 4, print its address:

    ```sh
    docker inspect --format '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' "$(of database)"
    ```

    On your own computer, keep a tunnel to that address open in one terminal:

    ```sh
    ssh -N -L 127.0.0.1:5433:<address>:5432 <server>
    ```

    In a second terminal, in the checkout. It asks for `SITE_DATABASE_PASSWORD`, so that the password stays out of the history of the shell:

    ```sh
    printf 'SITE_DATABASE_PASSWORD: '; read -rs password; echo
    DATABASE_URL="postgresql://site:$password@127.0.0.1:5433/sadra?sslmode=disable" bun run db:seed accounting:rules --live 2>&1 | tee -a ~/accounting-rules.txt
    unset password
    ```

    _Check:_ the backup is there and about as large as the last one. The seed ends with `Finished: accounting:rules`. **Keep `accounting-rules.txt`:** it lists the rules and bank accounts that are not there only this once, and what you miss is added by hand on the site. Close the tunnel afterwards, and never write that address into `.env`.

11. **Delete the old data within 45 days of step 6,** when the owner says so: the privacy policy promises that no backup is kept longer, and the old volume is one. This cannot be undone. It works in any shell, because the container of step 7 still knows the name. After an earlier move, `sadra-nl-old-database` may still keep the volume from before that one: delete both in the same way.

    ```sh
    app=<app>
    old=$(docker inspect --format '{{range .Mounts}}{{if eq .Destination "/var/lib/postgresql"}}{{.Name}}{{end}}{{end}}' "$app"-old-database)
    case $old in
        '' | "${app}_postgres19_data") echo "Stop: this is not the old volume" ;;
        *) docker rm -f "$app"-old-database && docker volume rm "$old" ;;
    esac
    ```

    _Check:_ `docker volume ls` shows `<app>_postgres19_data` and not the old name.

What happens when a step was forgotten or done too early. "Stays online" holds while the old containers still run, so until step 5:

| Situation                                                 | What a deploy does                                                                                           | Site                       |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | -------------------------- |
| No `SITE_DATABASE_PASSWORD`                               | Stops before the build, and names the variable                                                               | Stays online               |
| Dokploy's own command                                     | Stops before the build: `web` has no image                                                                   | Stays online               |
| No volume `<app>_postgres19_data`                         | Stops after the build, before it touches a container                                                         | Stays online               |
| The volume exists but is empty                            | `migrate` stops it: the running database is not on that volume                                               | Stays online               |
| The copy was made while the site ran                      | The same. Remove the volume and copy again with the site stopped, or every write since the copy is lost      | Stays online               |
| Step 8 without `docker rm`                                | Starts the old container, and `migrate` stops the deploy. First `docker stop "$database"`, then step 8 again | Offline since step 5       |
| A new `POSTGRES_PASSWORD`                                 | `migrate` cannot log in. Put the old value back and deploy again                                             | As it was before           |
| An empty volume after step 8                              | **Not caught:** the new database starts empty and `migrate` fails. Second way back of step 8, begin anew     | Offline since step 5       |
| `up` by hand on the production file, with an empty volume | **Not caught in time:** Compose replaces the database and removes the site before `migrate` runs             | Offline; the old data stay |

## Licence

Proprietary. All rights reserved. No licence is granted; see [LICENSE](LICENSE).
