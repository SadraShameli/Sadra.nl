import { auth } from '~/lib/auth/server';
import { takeReports } from '~/lib/observability/tunnel';

const PATIENCE_MS = 1000;

export const POST = takeReports({
    visitorOf: (headers) => Promise.race([memberOf(headers), nobodyLater()]),
});

async function memberOf(headers: Headers): Promise<null | string> {
    const session = await auth.api.getSession({
        headers,
        query: { disableRefresh: true },
    });
    return session?.user.id ?? null;
}

async function nobodyLater(): Promise<null> {
    await new Promise((resolve) => {
        setTimeout(resolve, PATIENCE_MS).unref();
    });
    return null;
}
