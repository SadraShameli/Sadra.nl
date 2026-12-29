# instant-nav rig: sadra.nl

- BUILD: `bun run test:e2e` builds the site before it runs the browser tests. The build needs `EXPOSE_TESTING_API=1`, or `instant()` has nothing to talk to, and `NEXT_PUBLIC_SERVER_URL` set to the `baseURL` of `playwright.config.ts`, because Next.js writes that address into the program.
- URL: `http://localhost` with a port that `playwright.config.ts` derives from the folder of the checkout. It must match the `NEXT_PUBLIC_SERVER_URL` of the build, the only origin better-auth trusts, or the API sign-in returns 403 `INVALID_ORIGIN`. Playwright starts and stops the program itself; `next dev` on port 3200 may keep running.
- TEST: `E2E_DATABASE_URL=... bun run playwright test --project private instant` on a build made as above.
- CONTEXT: root routes use `rootTest` of `tests/e2e/support/rootSession.ts` with the tag `PRIVATE`. Each worker logs in once, gives its session to all its tests and logs that one session out at the end; no session file is written. A test that logs out or ends sessions needs a session of its own. The root account and its data come from `tests/e2e/support/makeSiteDatabase.ts`, which makes a database for the run on the local server of `E2E_DATABASE_URL`.
- DRIFT: an empty local database still renders the accounting dashboard's Run controls card, so the markers do not depend on seeded data.
- LIMITS: better-auth allows three email sign-ins per 10 seconds per address and 120 session requests per minute per session. Each worker therefore signs in once, from a test address of its own in `x-forwarded-for`.
- KNOWN: after an initial-load `instant()` releases, this app keeps the Suspense fallback until the next navigation, on every route checked. The specs reload before asserting the completed UI.
- LIVENESS: n/a; local build and start.
