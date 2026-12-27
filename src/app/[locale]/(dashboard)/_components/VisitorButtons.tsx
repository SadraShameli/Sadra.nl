'use client';

import { useTranslations } from 'next-intl';

import { BlockableLink } from '~/components/NavigationBlocker';
import { Button } from '~/components/ui/button';
import { routes } from '~/lib/site/routes';

export function VisitorButtons({
    onChoose,
}: {
    readonly onChoose?: () => void;
}) {
    const t = useTranslations('navigation.account');
    return (
        <div className="flex w-full flex-wrap gap-2 *:flex-1">
            <Button asChild variant="outline">
                <BlockableLink
                    href={routes.auth.signup}
                    {...(onChoose && { onClick: onChoose })}
                >
                    {t('signUp')}
                </BlockableLink>
            </Button>
            <Button asChild>
                <BlockableLink
                    href={routes.auth.login}
                    {...(onChoose && { onClick: onChoose })}
                >
                    {t('logIn')}
                </BlockableLink>
            </Button>
        </div>
    );
}
