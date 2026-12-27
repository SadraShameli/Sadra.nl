# sadra.nl

Sadra Shameli's personal site combines a portfolio and résumé with tools for trading, accounting and strength training. The application uses the Next.js App Router, React, TypeScript, tRPC, Better Auth and PostgreSQL through Drizzle.

## What's on the site

- The portfolio presents selected work. The résumé tools include an owner-only CV editor, cover letters and PDF export.
- The prop-firm calculator compares plans and models evaluations, drawdowns and payouts. It includes a simulator and position-size calculator.
- The trade checklist includes session preparation, a journal, a calendar and analytics.
- The private accounting workspace manages connections, imports, transactions and reconciliation rules.
- The private lifting tools track workouts, routines, training programs, progress and goals.

## Local development

Use Bun 1.5 or later, Make and Docker with Compose. `[run] bun = true` in [bunfig.toml](bunfig.toml) makes `bun run` start every tool with Bun, and also the child processes in which Turbopack isolates PostCSS and source loaders. The unit tests that read source code use the synchronous compiler API of TypeScript 7.1, which requires Node child-process streams: run those from a terminal with `bunx vitest run <file>` and Node.js 26 LTS, because `bunx` ignores that setting. From the repository root:

```sh
make install
bun run dev
```

`make install` copies [the environment example](.env.example) to `.env` when there is none, installs the Bun dependencies, starts the PostgreSQL service of [docker-compose.yml](docker-compose.yml) and applies the Drizzle schema. The example starts the site as it is; only sending mail and signing in with GitHub or Google need values of your own. Open <http://localhost:3200>. The site and the database answer to this machine alone; `bun run dev:phone` opens the site to the whole network, for a test on a phone. `make pgadmin` starts pgAdmin, `make down` stops the containers, and `make reset` deletes the local database after a question. The [Makefile](Makefile) has the other local targets.

A second checkout runs beside the first one with values of its own in `.env`: `COMPOSE_PROJECT_NAME` for its containers and its database, `PORT`, `DATABASE_PORT` and `PGADMIN_PORT`, and the same ports in `NEXT_PUBLIC_SERVER_URL` and `DATABASE_URL`. GitHub and Google only accept a sign-in from an address that is registered with them, such as `http://localhost:3200/api/auth/callback/google`.

`bun run db:push` refuses every database that is not on this machine. The hosted database changes through migrations alone. Try a new one on a copy first, with a dump of the hosted database:

```sh
docker compose exec -T postgres createdb --username=sadra trial
docker compose exec -T postgres pg_restore --username=sadra --dbname=trial --no-owner --no-acl --single-transaction < database.dump
DATABASE_URL=postgresql://sadra:sadra@localhost:5532/trial bun run db:migrate
docker compose exec -T postgres dropdb --username=sadra trial
```

### Environment variables

| Purpose                       | Variables                                                                                             |
| ----------------------------- | ----------------------------------------------------------------------------------------------------- |
| Required application settings | `DATABASE_URL`, `AUTH_SECRET`, `NEXT_PUBLIC_SERVER_URL`, `LETTERMINT_PROJECT_TOKEN`, `RESEND_API_KEY` |
| Optional sign-in providers    | `AUTH_GITHUB_ID`, `AUTH_GITHUB_SECRET`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`                        |
| Email sender and logging      | `EMAIL_FROM`, `LOG_LEVEL`, `NODE_ENV`                                                                 |
| Local ports and containers    | `PORT`, `DATABASE_PORT`, `PGADMIN_PORT`, `COMPOSE_PROJECT_NAME`                                       |
| Sentry                        | `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_AUTH_TOKEN`           |

### Production runtime

`bun run build` generates the Next.js standalone server and compiles it with Bun 1.5's experimental AOT compiler. Build on the target operating system and architecture. Run `bun run start` to try it on this machine, or copy `.next/site` and `node_modules/@img` to the same paths on the host and supply the runtime environment there. The executable reads `.env` from its launch directory. Browser code still runs as JavaScript. Development keeps Next.js hot reload.

The executable embeds the site assets and server routes. The build uses Sentry's Bun plugin to instrument bundled modules before compiling them. Next.js installs its clock hook on a writable Date subclass because AOT protects built-in prototypes. The embedded filesystem is read-only, so the standalone server uses memory for revalidation and keeps optimised images in `image-cache` beside the executable. The native image library stays on disk in `node_modules/@img`: inside the executable, Bun would first unpack it to `/tmp`, and where that folder is read-only or mounted `noexec` every photo would silently go out in its original size. When the library does not load, the log and Sentry get an error tagged `images`.

The hosted site runs this executable: the [Dockerfile](Dockerfile) builds it for Linux.

### Scripts and tests

| Command                                      | Purpose                                                                                               |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `bun run build` / `bun run start`            | Build and serve the production application.                                                           |
| `bun run db:generate` / `bun run db:migrate` | Generate and apply Drizzle migrations.                                                                |
| `bun run db:push`                            | Apply the schema to the local database, without a migration.                                          |
| `bun run db:seed`                            | Run the seed command.                                                                                 |
| `bun lint` / `bun fmt --check`               | Check code and formatting with Bun using [bunfig.toml](bunfig.toml).                                  |
| `bun run fix`                                | Apply lint fixes and format the project. Stylelint checks CSS and SCSS rules.                         |
| `bun run check`                              | Run Bun type checks, lint and formatting checks, Stylelint, Knip and route tests.                     |
| `bun run test`                               | Run the unit and DOM tests in [tests/unit](tests/unit).                                               |
| `bun run test:integration`                   | Run the tests in [tests/integration](tests/integration).                                              |
| `bun run test:e2e`                           | Build the site, then run the Playwright suites in [tests/e2e](tests/e2e) on that build.               |

Install the Playwright browser with `bunx playwright install chromium` before the first browser test run. The [Playwright configuration](playwright.config.ts) starts the built site itself, on a port of its own.

## Production deployment

The site and its PostgreSQL database run as one Compose service in Dokploy, defined in [docker-compose.production.yml](docker-compose.production.yml). Every push to `release`, so every merged pull request, makes GitHub call the Dokploy webhook of that service. Dokploy builds the image, `migrate` applies the pending migrations, and only then the new site takes the place of the old one. The build needs no database. When the build or a migration fails, the old site keeps running; the deployment log in Dokploy says why.

Until the new site starts, the old one works on the new tables. So a migration only adds: what is no longer used goes in a later release. A migration that builds an index on a large table or changes its columns holds up the running site until it is done. A new site that builds but does not start leaves the site offline, because the old container is gone by then; the next release repairs it.

The site logs in to PostgreSQL as `site`, a role that reads and writes rows and nothing else. `migrate` works as the owner `sadra`. It makes the role, sets its password and grants it every table, at every deploy. A restored dump has no such rights, so deploy after each restore.

After a build, `bun run weight` compares the JavaScript of every page with [scripts/pageWeight.json](scripts/pageWeight.json) and names the pages that grew by more than 5%. `bun run weight:save` stores the new sizes when the growth is meant. Nothing runs it by itself.

To set it up on another server:

1. Point the A record of the host name at the server, and its `www` name too. Add no AAAA record: Docker often hides the address of IPv6 visitors, and the request limits then count them all as one visitor.
2. In Dokploy, create a **Compose** service of type **Docker Compose**, connect this repository and set **Compose Path** to `./docker-compose.dokploy.yml`. Leave the **Domains** tab empty, because the production file holds the routes, and leave **Isolated Deployments** off. Traefik also packs the pages, in Brotli with gzip for old browsers; the labels are meant for Traefik 3.8.3, so look at the version of an older server first.
3. On the server, make the network that the site shares with Traefik alone, and the volume of the database. `<app>` is the application name Dokploy shows. Nothing Dokploy does with the service removes this volume. Its **Clean unused volumes** does: it runs `docker volume prune --all`, which deletes every volume without a container, so never use it while the database is away.

    ```sh
    docker network create --attachable <app>
    docker network connect <app> dokploy-traefik
    docker volume create sadra-nl-postgres19
    ```

4. Set the command under **Advanced**. Dokploy keeps it in its own database, and puts `docker` in front of it:

    ```
    compose -p <app> -f docker-compose.dokploy.yml build migrate && docker compose -p <app> -f docker-compose.dokploy.yml run --rm migrate && docker compose -p <app> -f docker-compose.dokploy.yml up -d --wait --wait-timeout 600 --remove-orphans
    ```

    `migrate` and the site share one image, so one build is enough. A release that changes the `database` service needs `run --rm --no-deps migrate` for that one deploy: otherwise Compose replaces PostgreSQL under the running site before the migration has proven itself.

5. Fill in the **Environment** tab: `SITE_HOST` (the host name without `https://`), `POSTGRES_PASSWORD` and `SITE_DATABASE_PASSWORD` (each its own `openssl rand -hex 32`), `AUTH_SECRET`, `LETTERMINT_PROJECT_TOKEN` and `RESEND_API_KEY`. The sign-in providers, `EMAIL_FROM`, `LOG_LEVEL` and `SENTRY_DSN` are optional. With `SENTRY_ORG`, `SENTRY_PROJECT` and `SENTRY_AUTH_TOKEN` the build uploads source maps, so error reports show the original code; the token is a build secret and stays out of the image. The login page is built with the sign-in providers, so deploy again after changing them. Set `TRAEFIK_ENABLE` to `false` until the DNS records point at the server: Let's Encrypt blocks a host name for an hour after five failed attempts at a certificate. `AUTH_SECRET` also encrypts the stored accounting credentials, so a new value makes them unreadable.
6. Deploy once. `migrate` fails on the empty database, because the first tables predate the migrations. Restore a full dump, the `drizzle` schema included, and deploy again:

    ```sh
    docker exec -i "$(docker ps -q --filter label=com.docker.compose.project=<app> --filter label=com.docker.compose.service=database)" pg_restore --username=sadra --dbname=sadra --clean --if-exists --no-owner --no-acl --single-transaction < database.dump
    ```

7. Turn on **Auto Deploy** and add the webhook address Dokploy shows to the repository on GitHub, for push events with content type `application/json`.
8. Add a daily backup of the `database` service in Dokploy, to an encrypted destination in the EU: it holds the only copy of the data, and the privacy policy promises that no backup is kept longer than 45 days.

## Licence

Proprietary. All rights reserved. No licence is granted; see [LICENSE](LICENSE).
