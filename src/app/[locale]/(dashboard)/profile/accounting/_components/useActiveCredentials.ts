'use client';

import { useQuery } from '@tanstack/react-query';

import type { LoadedQuery } from '~/components/LoadedContent';
import { CredentialRole } from '~/lib/accounting/credentials/index';
import { useTRPC } from '~/trpc/react';

import {
    activeConnection,
    type Connection,
    connectionsByRole,
} from './connectionsByRole';

export interface ActiveCredentials {
    accounting: Connection | undefined;
    connections: LoadedQuery;
    isError: boolean;
    isLoading: boolean;
    source: Connection | undefined;
    sources: Connection[];
}

export function useActiveCredentials(): ActiveCredentials {
    const api = useTRPC();
    const credentialsQ = useQuery(
        api.accounting.credentials.list.queryOptions(),
    );
    const all = credentialsQ.data ?? [];
    const sources = connectionsByRole(all, CredentialRole.Transactions);
    return {
        accounting: activeConnection(
            connectionsByRole(all, CredentialRole.Accounting),
        ),
        connections: credentialsQ,
        isError: credentialsQ.isError && credentialsQ.data === undefined,
        isLoading: credentialsQ.isPending,
        source: activeConnection(sources),
        sources,
    };
}
