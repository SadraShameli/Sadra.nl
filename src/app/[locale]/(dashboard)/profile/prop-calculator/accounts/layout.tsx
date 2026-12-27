import type { Instant, Metadata } from 'next';

import { SignedInData } from '~/app/[locale]/(dashboard)/profile/prop-calculator/_components/SignedInData';
import { ScopedMessages } from '~/components/ScopedMessages';

import { AccountsCacheProvider } from './_components/AccountsCacheProvider';

export const metadata: Metadata = {
    robots: { follow: false, index: false },
};

export const instant: Instant = true;

export default function PropAccountsLayout({
    children,
}: LayoutProps<'/[locale]/profile/prop-calculator/accounts'>) {
    return (
        <ScopedMessages
            namespaces={['propAccountDetail', 'propAccounts', 'propEngine']}
        >
            <div className="app-prop-accounts">
                <AccountsCacheProvider>{children}</AccountsCacheProvider>
                <SignedInData />
            </div>
        </ScopedMessages>
    );
}
