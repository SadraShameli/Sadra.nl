import type { OverviewEngine } from './portfolioAlerts';

import { uniformSlotEngine } from './engineSlot';

export const NO_OVERVIEW_ENGINE: OverviewEngine = uniformSlotEngine(null);
