import type * as client from './client';

import { AuthErrorCode } from './AuthErrorCode';

type AuthClient = (typeof client)['authClient'];

const UNREACHABLE = {
    data: null,
    error: { code: AuthErrorCode.ServerUnreachable, status: 503 },
} as const;

export async function askAuth<Answer>(
    ask: (authClient: AuthClient) => Promise<Answer>,
): Promise<Answer | typeof UNREACHABLE> {
    const authClient = await authClientOrNull();
    return authClient === null ? UNREACHABLE : ask(authClient);
}

export async function authClientOrNull(): Promise<AuthClient | null> {
    try {
        const { authClient } = await import('./client');
        return authClient;
    } catch {
        return null;
    }
}
