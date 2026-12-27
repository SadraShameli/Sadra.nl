import {
    DOLLARS_PER_EURO,
    EURO_RATE_DATE,
} from '~/lib/prop-calculator/firms/ftmo/Ftmo';

export const FTMO_NOTES: readonly string[] = [
    'Read on 2026-12-23 from ftmo.com (objectives, comparison table, FAQ on payouts, refund, number of accounts and account specifications); sources in .claude/prop-firms/ftmo/README.md. Only the 50k and 100k accounts of the 2-Step and the 1-Step are modeled. The Instant account and the Swing type are not.',
    `Fees are list prices in euro (2-Step 345 and 540, 1-Step 319 and 499), turned into dollars at ${DOLLARS_PER_EURO}, the ECB reference rate of ${EURO_RATE_DATE}. The lower offers for a first 100k account are left out. The firm sells no reset, so a lost evaluation is bought again in full.`,
    '2-Step: the second phase starts on a fresh balance with a 5% target and again at least 4 trading days; losing it means buying the first phase again. The loss limit is 10% of the start and does not move. The daily limit is 5% of the start below the balance at midnight in Prague, open losses counted, and ends the account. The fee comes back with the first payout, so a refused first payout also costs the refund. The split is 80%; the 90% of the scaling plan is not modeled.',
    '1-Step: the loss limit is 10% below the highest balance at midnight in Prague and never locks. After a payout the account starts anew, so the limit does too. The daily limit is 3%. The best day may be at most half of the total profit, in the evaluation and for a payout. The split is 90% and no fee comes back.',
    'Payouts: from the 14th calendar day after the first trade, modeled as 10 weekdays. After a payout the count starts again at the first trade that follows it, because the page counts from the first trade on the account and a payout opens a new one.',
    'The firm limits the capital of all accounts of one trader to $400,000, evaluations included as its page words it.',
    'A funded standard account must be flat before a market break of more than 2 hours and may not fill an order within 2 minutes of listed news. The model does not check either: the trade file has to keep to it.',
    'The daily limit is measured from the balance at midnight. An open position carried over midnight counts with its worst result since entry on every day it is held, because a trade file has no order inside a trade; this errs towards losing the account.',
];
