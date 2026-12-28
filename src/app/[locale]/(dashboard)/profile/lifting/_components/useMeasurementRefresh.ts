import { useTRPC } from '~/trpc/react';
import { useInvalidate } from '~/trpc/useInvalidate';

export function useMeasurementRefresh() {
    const { goal, measurement } = useTRPC().lifting;
    const invalidate = useInvalidate();
    return () =>
        invalidate(measurement.pathFilter(), goal.progress.pathFilter());
}
