import { useTranslations } from 'next-intl';

import {
    knownCaption,
    StatStripFrame,
    StatStripSize,
} from '~/components/StatStripFrame';
import { Skeleton, SkeletonText } from '~/components/ui/skeleton';
import { cn } from '~/lib/utilities';

import {
    CHART_CLASS,
    FIGURES_CLASS,
    FILTERS_CLASS,
    READING_CLASS,
    SENSORS_CLASS,
} from './readingLayout';
import { DEFAULT_PERIOD, readingsPeriodText } from './readingsPeriod';

const FILTER_CLASS = 'h-10 rounded-full md:h-9';
const FULL_ROW_FILTERS = ['location', 'device', 'date'] as const;
const SENSOR_WIDTHS = ['w-20', 'w-16', 'w-24'] as const;

export function PendingReadings() {
    const t = useTranslations('sensorHub.series');
    const period = readingsPeriodText({ t }, DEFAULT_PERIOD);
    const average = knownCaption(t('averages.hour'));
    return (
        <div aria-busy="true" aria-label={t('loading')} role="group">
            <div className={cn(SENSORS_CLASS, 'flex overflow-hidden')}>
                {SENSOR_WIDTHS.map((width) => (
                    <span
                        className="flex min-h-10 items-center px-3.5 opacity-50 md:min-h-9"
                        key={width}
                    >
                        <SkeletonText className={width} />
                    </span>
                ))}
            </div>
            <StatStripFrame
                className={FIGURES_CLASS}
                isLoading
                items={[
                    {
                        caption: '',
                        id: 'latest',
                        label: t('latest'),
                        value: null,
                    },
                    {
                        ...average,
                        id: 'high',
                        label: t('high', { period }),
                        value: null,
                    },
                    {
                        ...average,
                        id: 'low',
                        label: t('low', { period }),
                        value: null,
                    },
                ]}
                size={StatStripSize.Large}
            />
            <ReadingPlot />
        </div>
    );
}

export function PendingReadingSection() {
    return (
        <div className={cn(READING_CLASS, 'flex flex-col gap-2')}>
            <div aria-hidden className={FILTERS_CLASS}>
                {FULL_ROW_FILTERS.map((filter) => (
                    <Skeleton
                        className={cn(
                            FILTER_CLASS,
                            'max-lg:col-span-2 lg:w-40',
                        )}
                        key={filter}
                    />
                ))}
                <Skeleton className={cn(FILTER_CLASS, 'lg:w-28')} />
            </div>
            <PendingReadings />
        </div>
    );
}

export function ReadingPlot() {
    return <Skeleton className={cn('h-64 rounded-md lg:h-80', CHART_CLASS)} />;
}
