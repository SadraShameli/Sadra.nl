'use client';

import { useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { toast } from 'sonner';

import { useAskBeforeLeavingSite } from '~/components/NavigationBlocker';
import { pageLeave } from '~/components/pageLeave';
import { forgetLastFigures, forgetLastToolQuery } from '~/lib/browserStorage';
import { documentLocale } from '~/lib/i18n/documentLocale';
import { localizedPath } from '~/lib/i18n/localePath';
import { routes } from '~/lib/site/routes';
import { currentQueryClient } from '~/trpc/currentQueryClient';

import { askAuth } from './askAuth';

export function useSignOut() {
    const t = useTranslations('navigation.account');
    const [isPending, startTransition] = useTransition();
    const { ask, stay } = useAskBeforeLeavingSite();
    const leave = () =>
        startTransition(async () => {
            pageLeave.set(true);
            const result = await askAuth((client) => client.signOut());
            if (result.error || !result.data.success) {
                pageLeave.set(false);
                stay();
                toast.error(t('signOutFailed'));
                return;
            }
            currentQueryClient.current?.clear();
            forgetLastFigures();
            forgetLastToolQuery();
            window.location.assign(
                localizedPath(routes.home, documentLocale()),
            );
        });
    return {
        isPending,
        label: t(isPending ? 'signingOut' : 'signOut'),
        signOut: () => ask(leave),
    };
}
