import { MAIN_CONTENT_ID } from '~/app/[locale]/(app)/_components/mainContent';
import { NavigationBlockerProvider } from '~/components/NavigationBlocker';
import { ScopedMessages } from '~/components/ScopedMessages';
import { requireKnownLocale } from '~/lib/i18n/requireKnownLocale';
import { serverText } from '~/lib/i18n/serverText';
import { TRPCReactProvider } from '~/trpc/react';

import { DashboardFrame } from './_components/DashboardFrame';
import { DashboardNavigation } from './_components/DashboardNavigation';
import { DashboardTopbar } from './_components/DashboardTopbar';
import { readDashboardUser } from './_components/readDashboardUser';
import { UnsentSetsWarning } from './_components/UnsentSetsWarning';

export default async function DashboardLayout({
    children,
}: LayoutProps<'/[locale]'>) {
    await requireKnownLocale();
    const user = readDashboardUser();
    const { t } = await serverText('navigation.page');
    return (
        <ScopedMessages namespaces={['profile']}>
            <TRPCReactProvider>
                <UnsentSetsWarning />
                <NavigationBlockerProvider>
                    <a className="skip-link" href={`#${MAIN_CONTENT_ID}`}>
                        {t('skipToContent')}
                    </a>
                    <DashboardFrame
                        sidebar={<DashboardNavigation user={user} />}
                        header={<DashboardTopbar user={user} />}
                    >
                        {children}
                    </DashboardFrame>
                </NavigationBlockerProvider>
            </TRPCReactProvider>
        </ScopedMessages>
    );
}
