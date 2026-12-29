import { toNextJsHandler } from 'better-auth/next-js';

import { AuthErrorCode } from '~/lib/auth/AuthErrorCode';
import { withMailChoice } from '~/lib/auth/mailChoice';
import { PAGE_OWNER_HEADER } from '~/lib/auth/pageOwner';
import { withVisitorAddress } from '~/lib/auth/rateLimitOptions';
import { auth } from '~/lib/auth/server';
import { nameMember } from '~/lib/observability/serverReports';

const SESSION_PATH = '/get-session';

const handlers = toNextJsHandler(auth);

export async function GET(request: Request): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (!pathname.endsWith(SESSION_PATH) && (await isOfSomebodyElse(request)))
        return sessionChanged();
    return withMailChoice(() => handlers.GET(withVisitorAddress(request)));
}

export async function POST(request: Request): Promise<Response> {
    return (await isOfSomebodyElse(request))
        ? sessionChanged()
        : withMailChoice(() => handlers.POST(withVisitorAddress(request)));
}

async function isOfSomebodyElse({ headers }: Request): Promise<boolean> {
    const owner = headers.get(PAGE_OWNER_HEADER);
    if (owner === null) return false;
    const session = await auth.api.getSession({
        headers,
        query: { disableRefresh: true },
    });
    if (session === null) return false;
    await nameMember(session.user.id);
    return session.user.id !== owner;
}

function sessionChanged(): Response {
    return Response.json(
        {
            code: AuthErrorCode.SessionExpired,
            message: 'Somebody else is logged in now.',
        },
        { status: 401 },
    );
}
