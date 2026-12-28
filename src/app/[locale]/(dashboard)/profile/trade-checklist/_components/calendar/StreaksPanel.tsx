'use client';

import { streakText } from '~/app/[locale]/(dashboard)/profile/trade-checklist/_components/tradeText';
import { StatStrip } from '~/components/StatStrip';
import { useText } from '~/lib/i18n/useText';
import type { StreakStats } from '~/lib/trading/analytics';

export function StreaksPanel({
    streaks,
    tradingDays,
}: {
    readonly streaks: StreakStats;
    readonly tradingDays: number;
}) {
    const { format, t } = useText('tradeChecklist');

    return (
        <StatStrip
            className="app-trade-checklist__streaks-panel"
            items={[
                {
                    id: 'current-streak',
                    label: t('calendar.currentStreak'),
                    value: streakText({ t }, streaks),
                },
                {
                    id: 'longest-win',
                    label: t('calendar.longestWin'),
                    value: format.count(streaks.bestWin),
                },
                {
                    id: 'longest-loss',
                    label: t('calendar.longestLoss'),
                    value: format.count(streaks.bestLoss),
                },
                {
                    id: 'trading-days',
                    label: t('calendar.tradingDays'),
                    value: format.count(tradingDays),
                },
            ]}
        />
    );
}
