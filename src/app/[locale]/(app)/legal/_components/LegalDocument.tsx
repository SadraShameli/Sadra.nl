import type { ReactNode } from 'react';

import { useTranslations } from 'next-intl';

import type { AppRoute } from '~/lib/i18n/AppRoute';
import type { EmphasisHeading } from '~/lib/site/content';

import { ObjectCard, ObjectCardSize } from '~/components/ObjectCard';
import { PageTransition } from '~/components/PageTransition';
import { Link } from '~/lib/i18n/navigation';

export function LegalDocument({
    children,
    heading,
    lead,
    object,
    related,
}: {
    readonly children: ReactNode;
    readonly heading: EmphasisHeading;
    readonly lead?: string;
    readonly object: ReactNode;
    readonly related: { readonly href: AppRoute; readonly label: string };
}) {
    const t = useTranslations('site');
    return (
        <PageTransition>
            <article>
                <ObjectCard
                    heading={heading}
                    lead={lead}
                    object={object}
                    size={ObjectCardSize.Wide}
                >
                    {children}
                    <nav
                        aria-label={t('legalLabel')}
                        className="legal-footer object-card__rise"
                    >
                        <Link href={related.href}>{related.label}</Link>
                    </nav>
                </ObjectCard>
            </article>
        </PageTransition>
    );
}
