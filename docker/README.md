# Docker

The build context is the repository root.

| File                                                           | What it is                                                                                                                                                  |
| -------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [docker-compose.yml](docker-compose.yml)                       | PostgreSQL and pgAdmin for local development. Start it with `make up`; the [Makefile](../Makefile) keeps the root as project folder, so `.env` there counts |
| [docker-compose.production.yml](docker-compose.production.yml) | The services on the server                                                                                                                                  |
| [docker-compose.dokploy.yml](docker-compose.dokploy.yml)       | The **Compose Path** of Dokploy, which writes its domains into it and `.env` beside it                                                                      |
| [web/Dockerfile](web/Dockerfile)                               | The image of `web` and `migrate`, with [what stays out of it](web/Dockerfile.dockerignore)                                                                  |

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

Set it in Dokploy under **Advanced**, with `./docker/docker-compose.dokploy.yml` as **Compose Path**. [Setting up another server](../README.md#setting-up-another-server) says what each part does.

```
compose -p <app> -f docker/docker-compose.production.yml -f docker/docker-compose.dokploy.yml build migrate && docker compose -p <app> -f docker/docker-compose.production.yml -f docker/docker-compose.dokploy.yml up -d --wait --wait-timeout 300 --no-recreate database && docker compose -p <app> -f docker/docker-compose.production.yml -f docker/docker-compose.dokploy.yml run --rm --no-deps -T migrate && docker compose -p <app> -f docker/docker-compose.production.yml -f docker/docker-compose.dokploy.yml up -d --wait --wait-timeout 600 --remove-orphans
```
