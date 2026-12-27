import {
    type AccountState,
    type FundedCycleSeed,
    type FundedCycleTracker,
    PayoutDayGateBasis,
    type Plan,
} from '~/lib/prop-calculator/core';

export function fundedCycleSeedFromTracker(
    plan: Plan,
    state: AccountState,
    tracker: FundedCycleTracker,
): FundedCycleSeed {
    return {
        calendarDayGateProgress:
            plan.payoutDayGateBasis ===
            PayoutDayGateBasis.CalendarDaysSinceFirstTradeOrPayout
                ? tracker.dayGateProgress(plan, state)
                : 0,
        cumulativePayout: tracker.cumulativePayout,
        cycleBestDayProfit: tracker.cycleBestDayProfit,
        fundedResetsUsed: tracker.fundedResetsUsed,
        lastPayoutBalance: tracker.lastPayoutBalance,
        payoutsIssued: tracker.payoutsIssued,
        qualifyingDaysAtLastPayout: tracker.qualifyingDaysAtLastPayout,
    };
}
