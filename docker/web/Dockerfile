ARG BUN_IMAGE=oven/bun:1.5.0-slim@sha256:87bb0c95059d336a4f0eeb75385e4035a6027e7323ac0d91587c2fa83e44123d

FROM ${BUN_IMAGE} AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json bun.lock bunfig.toml ./
COPY patches ./patches
RUN --mount=type=cache,target=/root/.bun/install/cache \
    bun install --frozen-lockfile
COPY . .
RUN head=$(cat .git/HEAD 2>/dev/null || true) \
    && commit=$(cat ".git/${head#ref: }" .git/HEAD 2>/dev/null | grep --max-count=1 --extended-regexp '^[0-9a-f]{40}$' | cut -c1-12) \
    && printf 'SENTRY_RELEASE=%s\n' "$(date --utc +%Y%m%d-%H%M%S)${commit:+-$commit}" > .env
ARG NEXT_PUBLIC_SERVER_URL
ARG NEXT_PUBLIC_SENTRY_DSN
ARG AUTH_GITHUB_ID
ARG AUTH_GOOGLE_ID
ARG SENTRY_ORG
ARG SENTRY_PROJECT
ARG TURNSTILE_SITE_KEY
RUN --mount=type=cache,id=sadra-nl-next,sharing=locked,target=/app/.next/cache \
    --mount=type=secret,id=SENTRY_AUTH_TOKEN,env=SENTRY_AUTH_TOKEN \
    AUTH_GITHUB_SECRET="${AUTH_GITHUB_ID:+build}" \
    AUTH_GOOGLE_SECRET="${AUTH_GOOGLE_ID:+build}" \
    AUTH_SECRET="$(head -c 32 /dev/urandom | base64)" \
    DATABASE_URL=postgresql://build@localhost/build \
    LETTERMINT_PROJECT_TOKEN=build \
    TURNSTILE_SECRET_KEY="${TURNSTILE_SITE_KEY:+build}" \
    bun run build
RUN test -z "$(find .next/static -name '*.map' -print -quit)"
RUN bun build --target=bun --outdir=dist src/server/db/migrate.ts
RUN bun build --target=bun --outdir=dist src/cli/email.ts

FROM ${BUN_IMAGE} AS runtime
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000
COPY --link --from=build /app/drizzle ./drizzle
COPY --link --from=build /app/dist/migrate.js ./migrate.js
COPY --link --from=build /app/dist/email.js ./email.js
COPY --link --from=build /app/node_modules/@img ./node_modules/@img
COPY --link --from=build /app/.next/site ./site
RUN install --directory --owner=bun --group=bun image-cache
USER bun
EXPOSE 3000
HEALTHCHECK --interval=15m --timeout=5s --start-period=5m --start-interval=2s --retries=3 \
    CMD ["bash", "-c", "exec 3<>/dev/tcp/127.0.0.1/3000 && printf 'GET /robots.txt HTTP/1.1\\r\\nHost: localhost\\r\\nConnection: close\\r\\n\\r\\n' >&3 && read -r _ code _ <&3 && [[ $code == 200 ]]"]
CMD ["./site"]
