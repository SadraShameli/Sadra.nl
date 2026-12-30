import type { Metadata } from 'next';
import { Suspense } from 'react';

import { pageMetadata } from '~/app/[locale]/(dashboard)/_components/readPageName';
import { ScopedMessages } from '~/components/ScopedMessages';
import { ContentOwnerMark } from '~/lib/auth/ContentOwnerMark';
import { requireSessionUser } from '~/lib/auth/guards';
import { isRoot } from '~/lib/auth/roles';
import { loadProfileOverview } from '~/lib/dashboard/loadProfileOverview';
import { serverText } from '~/lib/i18n/serverText';
import { loginRedirectFor } from '~/lib/site/privateRoutes';
import { routes } from '~/lib/site/routes';

import {
    OverviewView,
    PendingOverview,
} from './_components/overview/OverviewView';

export async function generateMetadata(): Promise<Metadata> {
    const [{ t }, metadata] = await Promise.all([
        serverText('profile.pages.overview'),
        pageMetadata(routes.profile.index),
    ]);
    return { ...metadata, description: t('description') };
}

export default function ProfileOverviewPage() {
    return (
        <ScopedMessages namespaces={['lifting', 'tradeChecklist']}>
            <Suspense fallback={<PendingOverview />}>
                <OverviewContent />
            </Suspense>
        </ScopedMessages>
    );
}

async function OverviewContent() {
    const user = await requireSessionUser(
        loginRedirectFor(routes.profile.index),
    );
    const [accounts, checklist, lifting] = await Promise.all([
        serverText('propAccounts'),
        serverText('tradeChecklist'),
        serverText('lifting'),
    ]);
    const overview = await loadProfileOverview(
        { accounts, checklist, lifting },
        { now: new Date(), userId: user.id },
    );
    return (
        <>
            <ContentOwnerMark userId={user.id} />
            <OverviewView
                canViewAccounting={isRoot(user.role)}
                overview={overview}
            />
        </>
    );
}
