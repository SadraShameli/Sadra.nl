import { FirmId } from '~/lib/prop-calculator/core';

import { ALPHA_FUTURES_NOTES } from './notes/AlphaFuturesNotes';
import { APEX_NOTES } from './notes/ApexTraderFundingNotes';
import { E8_FUTURES_NOTES } from './notes/E8FuturesNotes';
import { E8_MARKETS_NOTES } from './notes/E8MarketsNotes';
import { FTMO_FUTURES_NOTES } from './notes/FtmoFuturesNotes';
import { FTMO_NOTES } from './notes/FtmoNotes';
import { FUNDED_NEXT_NOTES } from './notes/FundedNextNotes';
import { LUCID_NOTES } from './notes/LucidTradingNotes';
import { MFFU_NOTES } from './notes/MyFundedFuturesNotes';
import { TPT_NOTES } from './notes/TakeProfitTraderNotes';
import { TOPSTEP_NOTES } from './notes/TopStepNotes';
import { TRADEIFY_NOTES } from './notes/TradeifyNotes';
import { VEST_NOTES } from './notes/VestMarketsNotes';

const FIRM_NOTES: Readonly<Record<FirmId, readonly string[]>> = {
    [FirmId.AlphaFutures]: ALPHA_FUTURES_NOTES,
    [FirmId.Apex]: APEX_NOTES,
    [FirmId.E8Futures]: E8_FUTURES_NOTES,
    [FirmId.E8Markets]: E8_MARKETS_NOTES,
    [FirmId.Ftmo]: FTMO_NOTES,
    [FirmId.FtmoFutures]: FTMO_FUTURES_NOTES,
    [FirmId.FundedNext]: FUNDED_NEXT_NOTES,
    [FirmId.Lucid]: LUCID_NOTES,
    [FirmId.Mffu]: MFFU_NOTES,
    [FirmId.TopStep]: TOPSTEP_NOTES,
    [FirmId.Tpt]: TPT_NOTES,
    [FirmId.Tradeify]: TRADEIFY_NOTES,
    [FirmId.Vest]: VEST_NOTES,
};

export function firmNotesOf(id: FirmId): readonly string[] {
    return FIRM_NOTES[id];
}
