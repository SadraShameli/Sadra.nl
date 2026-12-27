import type { Metadata } from 'next';

import { cache, Suspense } from 'react';

import type { AppRoute } from '~/lib/i18n/AppRoute';

import {
    pageMetadata,
    readPageName,
} from '~/app/[locale]/(dashboard)/_components/readPageName';
import {
    PendingTradingPlans,
    TradingPlanTab,
} from '~/app/[locale]/(dashboard)/profile/_components/TradingPlanTab';
import { FreshVisit } from '~/components/FreshVisit';
import { ScopedMessages } from '~/components/ScopedMessages';
import { ContentOwnerMark } from '~/lib/auth/ContentOwnerMark';
import { requireSessionUser } from '~/lib/auth/guards';
import { serverText } from '~/lib/i18n/serverText';
import { loginRedirectForPage } from '~/lib/site/privateRoutes';
import { routes } from '~/lib/site/routes';
import { loadTradingPlans } from '~/lib/trading/loadTradingPlans';
import { shownPlan } from '~/lib/trading/planText';

interface PageTexts {
    readonly description: string;
    readonly title: string;
}

type TradingPlansProperties = PageProps<'/[locale]/profile/trading-plans'>;

const loadShownPlans = cache(async (loginRoute: AppRoute) => {
    const user = await requireSessionUser(loginRoute);
    const text = await serverText('tradeChecklist');
    const plans = await loadTradingPlans(user.id);
    return {
        plans: plans.map((plan) => shownPlan(text, plan)),
        userId: user.id,
    };
});

export async function generateMetadata({
    searchParams,
}: TradingPlansProperties): Promise<Metadata> {
    const query = await searchParams;
    const { plan: planId } = query;
    const page = await pageMetadata(routes.profile.tradingPlans);
    if (planId === undefined) return page;
    const { plans } = await loadShownPlans(
        loginRedirectForPage(routes.profile.tradingPlans, query),
    );
    const plan = plans.find(({ id }) => id === planId);
    return plan === undefined ? page : { title: plan.name };
}

export default async function TradingPlansPage({
    searchParams,
}: TradingPlansProperties) {
    const { t } = await serverText('profile.pages.tradingPlans');
    const page: PageTexts = {
        description: t('description'),
        title: await readPageName(routes.profile.tradingPlans),
    };
    return (
        <ScopedMessages namespaces={['tradeChecklist']}>
            <Suspense fallback={<PendingTradingPlans {...page} />}>
                <TradingPlansContent {...page} searchParams={searchParams} />
            </Suspense>
        </ScopedMessages>
    );
}

async function TradingPlansContent({
    searchParams,
    ...page
}: PageTexts & Pick<TradingPlansProperties, 'searchParams'>) {
    const { plans, userId } = await loadShownPlans(
        loginRedirectForPage(routes.profile.tradingPlans, await searchParams),
    );
    return (
        <>
            <ContentOwnerMark userId={userId} />
            <FreshVisit>
                <TradingPlanTab {...page} plans={plans} />
            </FreshVisit>
        </>
    );
}
