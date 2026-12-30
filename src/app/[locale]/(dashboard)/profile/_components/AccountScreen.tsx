'use client';

import { useTranslations } from 'next-intl';

import { AccountDetailsForm } from '~/app/[locale]/(dashboard)/profile/_components/AccountDetailsForm';
import { DeleteAccountDialog } from '~/app/[locale]/(dashboard)/profile/_components/DeleteAccountDialog';
import { SessionsList } from '~/app/[locale]/(dashboard)/profile/_components/SessionsList';
import { DashboardGrid } from '~/components/dashboard';
import { ToolPanel } from '~/components/ToolPanel';

export function AccountScreen({
    currentName,
    email,
    hasPassword,
    userId,
}: {
    readonly currentName: string;
    readonly email: null | string;
    readonly hasPassword: boolean;
    readonly userId: string;
}) {
    const t = useTranslations('profile.account');
    return (
        <DashboardGrid className="items-start lg:max-xl:grid-cols-1 lg:max-xl:*:col-span-1">
            <AccountDetailsForm
                currentName={currentName}
                email={email}
                hasPassword={hasPassword}
            />
            <div className="flex min-w-0 flex-col gap-6">
                <SessionsList userId={userId} />
                <ToolPanel
                    actions={<DeleteAccountDialog />}
                    className="pb-0"
                    description={t('deletion.description')}
                    title={t('deletion.title')}
                >
                    {null}
                </ToolPanel>
            </div>
        </DashboardGrid>
    );
}
