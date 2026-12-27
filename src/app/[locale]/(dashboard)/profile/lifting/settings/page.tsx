import { Suspense } from 'react';

import {
    pageMetadata,
    readPageName,
} from '~/app/[locale]/(dashboard)/_components/readPageName';
import { LiftingSettingsForm } from '~/app/[locale]/(dashboard)/profile/_components/LiftingSettingsForm';
import { PENDING_SETTINGS } from '~/app/[locale]/(dashboard)/profile/lifting/_components/pendingRecords';
import { DashboardPage } from '~/components/dashboard';
import { FreshVisit } from '~/components/FreshVisit';
import { PendingPage } from '~/components/PendingPage';
import { ContentOwnerMark } from '~/lib/auth/ContentOwnerMark';
import { requireSessionUser } from '~/lib/auth/guards';
import { serverText } from '~/lib/i18n/serverText';
import { loginRedirectFor } from '~/lib/site/privateRoutes';
import { routes } from '~/lib/site/routes';
import { caller } from '~/trpc/server';

export async function generateMetadata() {
    const { t } = await serverText('profile.pages.liftingSettings');
    return pageMetadata(routes.lifting.settings, t('description'));
}

export default async function LiftingSettingsPage() {
    const { t } = await serverText('profile.pages.liftingSettings');
    return (
        <DashboardPage
            description={t('description')}
            title={await readPageName(routes.lifting.settings)}
        >
            <Suspense
                fallback={
                    <PendingPage>
                        <LiftingSettingsForm initial={PENDING_SETTINGS} />
                    </PendingPage>
                }
            >
                <LiftingSettingsContent />
            </Suspense>
        </DashboardPage>
    );
}

async function LiftingSettingsContent() {
    const user = await requireSessionUser(
        loginRedirectFor(routes.lifting.settings),
    );
    return (
        <>
            <ContentOwnerMark userId={user.id} />
            <FreshVisit>
                <LiftingSettingsForm
                    initial={await caller.lifting.settings.get()}
                />
            </FreshVisit>
        </>
    );
}
