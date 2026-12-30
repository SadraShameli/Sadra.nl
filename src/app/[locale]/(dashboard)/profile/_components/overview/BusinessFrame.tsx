import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';

import { ChartSize, ChartSkeleton } from '~/components/ChartSkeleton';
import { DashboardGrid } from '~/components/dashboard';
import { ToolPanel } from '~/components/ToolPanel';
import { ToolSectionHeading } from '~/components/ToolSectionHeading';
import { Button } from '~/components/ui/button';
import { Skeleton, SkeletonText } from '~/components/ui/skeleton';
import { Spinner } from '~/components/ui/spinner';
import { type OverviewPeriod, periodSpan } from '~/lib/dashboard';
import { Link } from '~/lib/i18n/navigation';
import { useText } from '~/lib/i18n/useText';
import { localIsoDate } from '~/lib/localDate';
import { routes } from '~/lib/site/routes';

export function businessRange(period: OverviewPeriod, now: Date) {
    return {
        from: localIsoDate(periodSpan(period, now).start),
        to: localIsoDate(now),
    };
}

export function BusinessFrame({
    isUpdating = false,
    children,
}: {
    readonly isUpdating?: boolean;
    readonly children: ReactNode;
}) {
    const { t } = useText('profile.overview.business');

    return (
        <section
            aria-busy={isUpdating || undefined}
            className="grid min-w-0 gap-4"
        >
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                    <ToolSectionHeading>{t('title')}</ToolSectionHeading>
                    {isUpdating && (
                        <span className="text-ink-muted" role="status">
                            <Spinner aria-hidden className="size-3.5" />
                            <span className="sr-only">{t('updating')}</span>
                        </span>
                    )}
                </div>
                <Button asChild size="sm" variant="capsule">
                    <Link href={routes.accounting.visualizations}>
                        {t('view')}
                        <ChevronRight aria-hidden />
                    </Link>
                </Button>
            </div>
            {children}
        </section>
    );
}

export function PendingBusinessCharts() {
    return (
        <DashboardGrid aria-busy="true">
            {[0, 1].map((index) => (
                <ToolPanel
                    key={index}
                    title={<SkeletonText className="w-32" />}
                    description={
                        <span className="text-xl">
                            <SkeletonText className="w-20" />
                        </span>
                    }
                    actions={<Skeleton className="h-(--control-height) w-28" />}
                >
                    <ChartSkeleton size={ChartSize.Compact} />
                    <Skeleton className="h-(--control-compact) w-28 rounded-full" />
                </ToolPanel>
            ))}
        </DashboardGrid>
    );
}
