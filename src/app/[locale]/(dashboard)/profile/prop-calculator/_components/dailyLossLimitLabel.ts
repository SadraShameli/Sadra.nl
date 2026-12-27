import type { EngineText } from '~/lib/prop-calculator/EngineText';

import {
    type DailyLossLimitConfig,
    DailyLossLimitShape,
    describeDailyLossLimit,
} from '~/lib/prop-calculator';
import { dailyLossLimitText } from '~/lib/prop-calculator/describe';

export function dailyLossLimitLabel(
    engineText: EngineText,
    config: DailyLossLimitConfig,
): null | string {
    return describeDailyLossLimit(config).kind === DailyLossLimitShape.None
        ? null
        : dailyLossLimitText(engineText, config);
}
