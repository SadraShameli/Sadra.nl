import {
    adminClient,
    emailOTPClient,
    magicLinkClient,
} from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/react';

import { AuthErrorCode } from '~/lib/auth/AuthErrorCode';
import { namePageOwner } from '~/lib/auth/pageOwner';
import { ac, roles } from '~/lib/auth/permissions';
import { tellRefusedLogin } from '~/lib/auth/refusedLogin';
import { documentLocale } from '~/lib/i18n/documentLocale';
import { LOCALE_HEADER } from '~/lib/i18n/localeHeader';

const UNAUTHORIZED = 401;

export const authClient = createAuthClient({
    fetchOptions: {
        customFetchImpl: async (input, init) => {
            try {
                const headers = namePageOwner(new Headers(init?.headers));
                headers.set(LOCALE_HEADER, documentLocale());
                const response = await fetch(input, { ...init, headers });
                if (response.status === UNAUTHORIZED) tellRefusedLogin();
                return response;
            } catch (error) {
                if (!(error instanceof TypeError)) throw error;
                return Response.json(
                    {
                        code: AuthErrorCode.ServerUnreachable,
                        message:
                            'Could not reach the server. Please try again.',
                    },
                    { status: 503 },
                );
            }
        },
    },
    plugins: [magicLinkClient(), emailOTPClient(), adminClient({ ac, roles })],
});

export const { signIn, signOut, signUp } = authClient;
