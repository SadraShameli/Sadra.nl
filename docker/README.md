# Docker

The build context is the repository root.

| File                                                               | What it is                                                                                                                                                  |
| ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [docker-compose.yml](docker-compose.yml)                           | PostgreSQL and pgAdmin for local development. Start it with `make up`; the [Makefile](../Makefile) keeps the root as project folder, so `.env` there counts |
| [docker-compose.production.yml](docker-compose.production.yml)     | The services on the server                                                                                                                                  |
| [docker-compose.dokploy.yml](docker-compose.dokploy.yml)           | The **Compose Path** of Dokploy, which writes its domains into it and `.env` beside it                                                                      |
| [web/Dockerfile](web/Dockerfile)                                   | The image of `web` and `migrate`, with [what stays out of it](web/Dockerfile.dockerignore)                                                                  |
| [deploy-command-dbfee66a55eb.env](deploy-command-dbfee66a55eb.env) | Stops a deploy command that is out of date                                                                                                                  |

## Names

The server holds other applications too, so every name follows one pattern. `<app>` is the application name Dokploy shows, `APP_NAME` in the Compose file. [The container test](../tests/unit/containers.test.ts) checks the production files.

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

## Deploy command

Set it in Dokploy under **Advanced**, which puts `docker` in front of it. [Setting up another server](../README.md#setting-up-another-server) has the other settings.

```
compose -p <app> --env-file docker/deploy-command-dbfee66a55eb.env --env-file docker/.env -f docker/docker-compose.production.yml -f docker/docker-compose.dokploy.yml build && docker compose -p <app> --env-file docker/deploy-command-dbfee66a55eb.env --env-file docker/.env -f docker/docker-compose.production.yml -f docker/docker-compose.dokploy.yml up -d --wait --wait-timeout 300 --no-recreate database && docker compose -p <app> --env-file docker/deploy-command-dbfee66a55eb.env --env-file docker/.env -f docker/docker-compose.production.yml -f docker/docker-compose.dokploy.yml run --rm --no-deps -T migrate && docker compose -p <app> --env-file docker/deploy-command-dbfee66a55eb.env --env-file docker/.env -f docker/docker-compose.production.yml -f docker/docker-compose.dokploy.yml up -d --wait --wait-timeout 600 --remove-orphans
```

## Steps

1. Build the image. The running site is not touched.
2. Start the database when it is not running, and leave a running one as it is.
3. Apply the pending migrations with `migrate`. When one of the first three steps fails, the old site keeps running.
4. Put the new site in the place of the old one, and replace the database when its service changed.

Dokploy writes `docker/.env` from its **Environment** tab. It keeps its own copy of the command, so the first file that every step names carries a digest of the steps: when they change here, an old copy stops with `couldn't find env file` before it touches anything. Set the new command just before the release that changes it is merged. Without any command, a deploy stops too: `web` in `docker-compose.dokploy.yml` has neither an image nor a build, so keep that file that way.
