import { useTranslations } from 'next-intl';

import { LoadingStatus } from '~/components/LoadingStatus';
import { Skeleton } from '~/components/ui/skeleton';
import { cn } from '~/lib/utilities';

export enum ChartSize {
    Compact = 'compact',
    Standard = 'standard',
    Tall = 'tall',
}

export const CHART_SIZE_CLASS: Readonly<Record<ChartSize, string>> = {
    [ChartSize.Compact]: 'h-56',
    [ChartSize.Standard]: 'h-64 lg:h-80',
    [ChartSize.Tall]: 'h-80 lg:h-96',
};

export function ChartSkeleton({
    size = ChartSize.Standard,
}: {
    readonly size?: ChartSize;
}) {
    const t = useTranslations('common.status');
    return (
        <>
            <LoadingStatus>{t('loading')}</LoadingStatus>
            <Skeleton
                aria-busy="true"
                className={cn('w-full rounded-md', CHART_SIZE_CLASS[size])}
            />
        </>
    );
}
