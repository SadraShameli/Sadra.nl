'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';

import {
    BusinessFrame,
    businessRange,
    PendingBusinessCharts,
} from '~/app/[locale]/(dashboard)/profile/_components/overview/BusinessFrame';
import { useActiveCredentials } from '~/app/[locale]/(dashboard)/profile/accounting/_components/useActiveCredentials';
import { ChartSize } from '~/components/ChartSkeleton';
import { DashboardGrid } from '~/components/dashboard';
import { InfoNote } from '~/components/InfoNote';
import { LoadedContent } from '~/components/LoadedContent';
import { Button } from '~/components/ui/button';
import { CredentialKind } from '~/lib/accounting/credentials/CredentialKind';
import {
    type AccountingChartPeriod,
    accountingChartPeriods,
    type AccountingDateRange,
    AccountingGrouping,
    analyzeLedgerMovements,
    analyzeMutationActivity,
    labelLedgerMovements,
} from '~/lib/accounting/visualization';
import { isWeeklyPeriod, type OverviewPeriod } from '~/lib/dashboard';
import { Link } from '~/lib/i18n/navigation';
import { useText } from '~/lib/i18n/useText';
import { routes } from '~/lib/site/routes';
import { abortableQueryTransport, useTRPC } from '~/trpc/react';

import {
    AccountingChart,
    type AccountingMetric,
    MetricKey,
    useAccountingPlot,
} from './AccountingChart';
import { ANALYTICS_QUERY_OPTIONS } from './analyticsQueryOptions';
import { ledgerMetrics } from './LedgerCharts';
import { MetricValue } from './MetricValue';
import { useInvoiceMetrics } from './MutationCharts';

interface ReportProps {
    readonly credentialId: string;
    readonly periods: readonly AccountingChartPeriod[];
}

export function BusinessOverview({
    now,
    period,
}: {
    readonly now: Date;
    readonly period: OverviewPeriod;
}) {
    useAccountingPlot();
    const { accounting, connections, isLoading } = useActiveCredentials();
    const t = useTranslations('profile.overview.business');
    const loads = useTranslations('accounting.labels.loads');
    const text = useText('accounting.visualizations.periods');
    const range = businessRange(period, now);
    const grouping = isWeeklyPeriod(period)
        ? AccountingGrouping.Week
        : AccountingGrouping.Day;
    const periods = accountingChartPeriods(text, range, grouping);
    return (
        <LoadedContent query={connections} noun={loads('connections')}>
            {isLoading ? (
                <BusinessFrame>
                    <PendingBusinessCharts />
                </BusinessFrame>
            ) : accounting === undefined ? (
                <BusinessFrame>
                    <div>
                        <Button asChild variant="outline">
                            <Link href={routes.accounting.connections}>
                                {t('connect')}
                            </Link>
                        </Button>
                    </div>
                </BusinessFrame>
            ) : accounting.kind === CredentialKind.EBoekhouden.valueOf() ? (
                <LedgerOverview
                    key={accounting.id}
                    credentialId={accounting.id}
                    grouping={grouping}
                    periods={periods}
                    range={range}
                />
            ) : (
                <BusinessFrame>
                    <InvoiceOverview
                        credentialId={accounting.id}
                        periods={periods}
                    />
                </BusinessFrame>
            )}
        </LoadedContent>
    );
}

function LedgerOverview({
    credentialId,
    grouping,
    periods,
    range,
}: ReportProps & {
    readonly grouping: AccountingGrouping;
    readonly range: AccountingDateRange;
}) {
    const api = useTRPC();
    const query = useQuery(
        api.accounting.visualizations.ledgerMovements.queryOptions(
            { credentialId, grouping, range },
            {
                ...ANALYTICS_QUERY_OPTIONS,
                trpc: abortableQueryTransport,
                placeholderData: keepPreviousData,
            },
        ),
    );
    const loads = useTranslations('accounting.labels.loads');
    const t = useTranslations('accounting.visualizations.ledgers');
    const metrics = ledgerMetrics(t);
    const { format } = useText('accounting.visualizations.periods');
    const previous = query.isPlaceholderData ? query.data : undefined;
    const displayed =
        previous?.map(({ from, to }) => ({
            from,
            to,
            label: format.date(from),
        })) ?? periods;
    const view =
        query.data &&
        analyzeLedgerMovements(labelLedgerMovements(displayed, query.data), {
            income: [],
            spending: [],
        });
    return (
        <BusinessFrame isUpdating={query.isPlaceholderData}>
            <LoadedContent query={query} noun={loads('ledgerMovements')}>
                {view === undefined ? (
                    <PendingBusinessCharts />
                ) : view.accounts.length === 0 ? (
                    <NoEntries />
                ) : (
                    <DashboardGrid>
                        <BusinessChart
                            title={t('profitLoss')}
                            metric={metrics.netResult}
                            points={view.series}
                            total={view.total.profitLoss}
                        />
                        <BusinessChart
                            title={metrics.liquidMovement.label}
                            metric={metrics.liquidMovement}
                            points={view.series}
                            total={view.total.cash}
                        />
                    </DashboardGrid>
                )}
            </LoadedContent>
        </BusinessFrame>
    );
}

function InvoiceOverview({ credentialId, periods }: ReportProps) {
    const api = useTRPC();
    const query = useQuery(
        api.accounting.visualizations.history.queryOptions(
            { credentialId },
            ANALYTICS_QUERY_OPTIONS,
        ),
    );
    const loads = useTranslations('accounting.labels.loads');
    const t = useTranslations('accounting.visualizations.bookings');
    const metrics = useInvoiceMetrics();
    const view =
        query.data && analyzeMutationActivity(query.data.activity, periods);
    return (
        <LoadedContent query={query} noun={loads('mutationHistory')}>
            {view === undefined ? (
                <PendingBusinessCharts />
            ) : view.total.invoiceCount === 0 ? (
                <NoEntries />
            ) : (
                <>
                    {view.total.missingInvoiceAmounts > 0 && (
                        <InfoNote>
                            {t('missingInvoiceAmounts', {
                                count: view.total.missingInvoiceAmounts,
                            })}
                        </InfoNote>
                    )}
                    <DashboardGrid>
                        {metrics.map((metric) => (
                            <BusinessChart
                                key={metric.key}
                                title={metric.label}
                                metric={metric}
                                points={view.series}
                                total={
                                    metric.key === MetricKey.Sales
                                        ? view.total.sales
                                        : view.total.purchases
                                }
                            />
                        ))}
                    </DashboardGrid>
                </>
            )}
        </LoadedContent>
    );
}

function BusinessChart<T extends AccountingChartPeriod>({
    title,
    metric,
    points,
    total,
}: {
    readonly title: string;
    readonly metric: AccountingMetric<T>;
    readonly points: readonly T[];
    readonly total: number | null;
}) {
    return (
        <AccountingChart
            description={
                <span className="text-xl font-semibold text-ink tabular-nums">
                    <MetricValue unit={metric.unit} value={total} />
                </span>
            }
            metrics={[metric]}
            points={points}
            size={ChartSize.Compact}
            title={title}
        />
    );
}

function NoEntries() {
    const t = useTranslations('profile.overview.business');
    return <p className="m-0 text-sm text-ink-muted">{t('empty')}</p>;
}
