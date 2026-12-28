import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { PageBackdrop } from '~/components/atmosphere/PageBackdrop';
import { ErrorNumber } from '~/components/ErrorNumber';
import { ObjectCard, ObjectCardSize } from '~/components/ObjectCard';
import { TryAgainButton } from '~/components/TryAgainButton';
import { Button } from '~/components/ui/button';
import { Link } from '~/lib/i18n/navigation';
import { Backdrop } from '~/lib/site/atmosphere/Backdrop';
import type { EmphasisHeading } from '~/lib/site/content';
import { routes } from '~/lib/site/routes';

export enum StatusCode {
    NotFound = 404,
    ServerError = 500,
}

interface StatusCardProperties {
    readonly code: StatusCode;
    readonly errorNumber?: null | string;
    readonly heading: EmphasisHeading;
    readonly lead: string;
    readonly object: ReactNode;
    readonly retry?: (() => void) | undefined;
}

export function StatusScreen(properties: StatusCardProperties) {
    return (
        <main className="app-status-screen min-h-[calc(100svh-var(--app-header-height,0px))] flex-1 px-4 py-16">
            <PageBackdrop backdrop={Backdrop.Halftone} />
            <StatusCard {...properties} />
        </main>
    );
}

function StatusCard({
    code,
    errorNumber = null,
    heading,
    lead,
    object,
    retry,
}: StatusCardProperties) {
    const t = useTranslations('common');
    return (
        <ObjectCard
            eyebrow={t('error.code', { code: String(code) })}
            heading={heading}
            lead={lead}
            object={object}
            size={ObjectCardSize.Slim}
        >
            <ErrorNumber number={errorNumber} />
            <div className="object-card__actions object-card__rise">
                {retry === undefined ? null : (
                    <TryAgainButton onTryAgain={retry} />
                )}
                <Button
                    asChild
                    variant={retry === undefined ? 'default' : 'outline'}
                >
                    <Link href={routes.home}>{t('actions.backToHome')}</Link>
                </Button>
            </div>
        </ObjectCard>
    );
}
