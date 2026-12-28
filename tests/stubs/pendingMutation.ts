import type { QueryClient } from '@tanstack/react-query';

export function addPendingMutation(
    client: QueryClient,
    path: readonly string[],
    variables: unknown,
): void {
    client.getMutationCache().build(
        client,
        { mutationKey: [path] },
        {
            context: undefined,
            data: undefined,
            error: null,
            failureCount: 0,
            failureReason: null,
            isPaused: false,
            status: 'pending',
            submittedAt: Date.now(),
            variables,
        },
    );
}
