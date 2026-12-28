import {
    type InvalidateQueryFilters,
    useQueryClient,
} from '@tanstack/react-query';

export function useInvalidate() {
    const queryClient = useQueryClient();
    return (...filters: readonly InvalidateQueryFilters[]) =>
        Promise.all(
            filters.map((filter) => queryClient.invalidateQueries(filter)),
        );
}
