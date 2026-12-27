import 'server-only';

import type { ProviderSession } from '~/lib/accounting/providers/provider';

import { tellFailure } from '~/lib/accounting/core/tellFailure';

export async function closeSession(session: ProviderSession): Promise<void> {
    try {
        await session.close();
    } catch (error) {
        tellFailure(error, 'close');
    }
}
