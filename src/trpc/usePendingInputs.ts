'use client';

import { type MutationKey, useMutationState } from '@tanstack/react-query';

interface Procedure<Input> {
    readonly '~types': { readonly input: Input };
    readonly mutationKey: () => MutationKey;
}

export function usePendingInputs<Input>(
    procedure: Procedure<Input>,
): readonly Input[] {
    return useMutationState({
        filters: { mutationKey: procedure.mutationKey(), status: 'pending' },
        select: ({ state }) => state.variables as Input,
    });
}
