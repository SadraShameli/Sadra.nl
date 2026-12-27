'use client';

import { useTranslations } from 'next-intl';
import { type ReactNode, useEffect, useRef, useTransition } from 'react';

import { LoadingStatus } from '~/components/LoadingStatus';
import { pageOwner } from '~/lib/auth/pageOwner';
import { ActionRefusal, tellRefusedLogin } from '~/lib/auth/refusedLogin';
import { createDefaultTradingPlan } from '~/lib/trading/actions';

export function DefaultTradingPlanSetup({
    children,
}: {
    readonly children: ReactNode;
}) {
    const t = useTranslations('tradeChecklist');
    const [, startTransition] = useTransition();
    const requested = useRef(false);

    useEffect(() => {
        if (requested.current) return;
        requested.current = true;
        startTransition(async () => {
            const answer = await createDefaultTradingPlan(pageOwner());
            if (answer === ActionRefusal.LoginEnded) tellRefusedLogin();
        });
    }, []);

    return (
        <>
            <LoadingStatus>{t('history.settingUp')}</LoadingStatus>
            {children}
        </>
    );
}
