import {
    CredentialRegistry,
    type CredentialRole,
} from '~/lib/accounting/credentials/index';

export interface Connection {
    id: string;
    isActive: boolean;
    kind: string;
    label: string;
}

export function activeConnection(
    connections: readonly Connection[],
): Connection | undefined {
    return (
        connections.find((connection) => connection.isActive) ?? connections[0]
    );
}

export function connectionsByRole(
    connections: readonly Connection[],
    role: CredentialRole,
): Connection[] {
    return connections.filter(
        ({ kind }) => CredentialRegistry.instance.get(kind)?.role === role,
    );
}
