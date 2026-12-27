'use client';

import type { AppRoute } from '~/lib/i18n/AppRoute';

import { useIntentPrefetch } from '~/app/[locale]/(app)/_components/useIntentPrefetch';
import { Link, type LinkProperties } from '~/lib/i18n/navigation';

type IntentLinkProperties = Omit<LinkProperties, 'href' | 'prefetch'> & {
    readonly href: AppRoute;
};

export function IntentLink({ href, ...properties }: IntentLinkProperties) {
    const intent = useIntentPrefetch(href);
    return <Link {...properties} {...intent} href={href} />;
}
