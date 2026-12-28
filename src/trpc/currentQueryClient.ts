import type { QueryClient } from '@tanstack/react-query';

export const currentQueryClient: { current: QueryClient | undefined } = {
    current: undefined,
};
