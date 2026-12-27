'use client';

import type { AppRoute } from '~/lib/i18n/AppRoute';
import type { LinkProperties } from '~/lib/i18n/navigation';

import { useIntentPrefetch } from '~/app/[locale]/(app)/_components/useIntentPrefetch';
import { BlockableLink } from '~/components/NavigationBlocker';

type IntentLinkProperties = Omit<LinkProperties, 'href' | 'prefetch'> & {
    readonly href: AppRoute;
};

export function IntentLink({ href, ...properties }: IntentLinkProperties) {
    const intent = useIntentPrefetch(href);
    return <BlockableLink {...properties} {...intent} href={href} />;
}
