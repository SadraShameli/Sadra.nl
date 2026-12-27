import { createTRPCClient, httpLink, routerType } from '@trpc/client';
import SuperJSON from 'superjson';
import { expect, it } from 'vitest';

import type { AppRouter } from '~/server/api/root';

import { holdsData } from '~/lib/observability/scrub';
import { unspokenErrorLink } from '~/trpc/unspokenErrorLink';

it('keeps what the server told a person out of the reports, and shows it all the same', async () => {
    const error = SuperJSON.serialize({
        code: -32_009,
        data: { code: 'CONFLICT', httpStatus: 409 },
        message: 'The account savings has this already',
    });
    const client = createTRPCClient({
        links: [
            unspokenErrorLink,
            httpLink({
                fetch: () =>
                    Promise.resolve(Response.json({ error }, { status: 409 })),
                transformer: SuperJSON,
                url: 'http://localhost/api/trpc',
            }),
        ],
        router: routerType<AppRouter>(),
    });
    const [asked] = await Promise.allSettled([
        client.lifting.settings.get.query(),
    ]);
    const refusal: unknown =
        asked.status === 'rejected' ? asked.reason : undefined;

    expect(String(refusal)).toContain('The account savings');
    expect(holdsData(refusal)).toBe(true);
});
