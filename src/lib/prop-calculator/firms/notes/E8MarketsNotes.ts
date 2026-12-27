export const E8_MARKETS_NOTES: readonly string[] = [
    "Read on 2026-12-23 from help.e8markets.com (E8 Classic v2, product overview, number of accounts, payouts); sources in .claude/prop-firms/e8markets/README.md. Only the 25k and 50k Classic accounts are modeled, with the 2% daily limit (classic-dll) and without (classic). E8 One, E8 Pro and the firm's futures plans are not part of this firm entry.",
    'Classic: target 8%, loss limit 4% of the start that does not move, no consistency rule, no minimum of days. The modeled split is the 80% one; 90% can be bought at checkout. No fee comes back and the firm sells no reset, so a lost evaluation is bought again in full. The code E8 always gives a discount of unknown size, which is left out.',
    'The daily limit ends the account. The firm measures it from the higher of balance and equity at the start of the day; the model takes the balance, because a trade file does not say what an open trade was worth at that hour. The hour is not written either: 17:00 in New York is used, the day change of an MT5 server.',
    'Payouts: any day, from $100, without a cap. The modeled payout takes all profit.',
    'Funded Classic accounts may add up to $100,000 for one household. Evaluations are not limited.',
    'An account closes after 60 days without a trade, modeled as 43 weekdays.',
    'Only 40% of the profit made around listed news counts on a funded account. The model does not check it: the trade file has to carry it.',
];
