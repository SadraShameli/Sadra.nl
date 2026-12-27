import 'server-only';

import { tellFailure } from '~/lib/accounting/core/tellFailure';
import type { ProviderSession } from '~/lib/accounting/providers/provider';

export async function closeSession(session: ProviderSession): Promise<void> {
    try {
        await session.close();
    } catch (error) {
        tellFailure(error, 'close');
    }
}
