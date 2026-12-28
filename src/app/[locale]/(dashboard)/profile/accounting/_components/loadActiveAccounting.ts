import 'server-only';

import { CredentialRole } from '~/lib/accounting/credentials/index';
import { captureError } from '~/lib/observability/logger';
import { load, trpc } from '~/trpc/server';

import {
    activeConnection,
    type Connection,
    connectionsByRole,
} from './connectionsByRole';

export async function loadActiveAccounting(): Promise<Connection | undefined> {
    try {
        const connections = await load(
            trpc.accounting.credentials.list.queryOptions(),
        );
        return activeConnection(
            connectionsByRole(connections, CredentialRole.Accounting),
        );
    } catch (error) {
        captureError(error, { tag: 'accounting.activeConnection' });
        return undefined;
    }
}
