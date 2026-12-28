'use client';

import { Slot } from '@radix-ui/react-slot';

import { useIntentPrefetch } from '~/app/[locale]/(app)/_components/useIntentPrefetch';
import { BlockableLink } from '~/components/NavigationBlocker';
import type { AppRoute } from '~/lib/i18n/AppRoute';
import type { LinkProperties } from '~/lib/i18n/navigation';

type IntentLinkProperties = Omit<LinkProperties, 'href' | 'prefetch'> & {
    readonly href: AppRoute;
};

export function IntentLink({ href, ...properties }: IntentLinkProperties) {
    const { prefetch, ...intent } = useIntentPrefetch(href);
    return (
        <Slot {...intent}>
            <BlockableLink
                {...properties}
                href={href}
                prefetch={prefetch || 'auto'}
            />
        </Slot>
    );
}
