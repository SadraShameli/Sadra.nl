'use client';

import { useTranslations } from 'next-intl';
import { useEffect } from 'react';

import type { ToolCatalogEntry } from '~/app/[locale]/(dashboard)/profile/prop-calculator/_components/toolCatalog';

import {
    readRecentTools,
    recentToolLinks,
    recordToolVisit,
} from '~/app/[locale]/(dashboard)/profile/prop-calculator/_components/hub/recentTools';
import { hubCardHref } from '~/app/[locale]/(dashboard)/profile/prop-calculator/_components/HubToolCards';
import { readLastToolQuery } from '~/app/[locale]/(dashboard)/profile/prop-calculator/_components/lastToolQuery';
import { useReadOnShow } from '~/app/[locale]/(dashboard)/profile/prop-calculator/_components/useReadOnShow';
import { IntentLink } from '~/components/IntentLink';
import { usePathname } from '~/lib/i18n/navigation';

interface RecentToolsState {
    lastQuery: null | string;
    tools: readonly ToolCatalogEntry[];
}

export function HubRecentTools() {
    const hub = useTranslations('propToolPages.hub');
    const t = useTranslations('navigation');
    const recent = useReadOnShow(readRecentToolsState);

    if (recent === null || recent.tools.length === 0) return null;
    return (
        <nav
            aria-labelledby="hub-recent-tools"
            className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm"
        >
            <span className="text-ink-muted" id="hub-recent-tools">
                {hub('recent.title')}
            </span>
            {recent.tools.map((entry) => (
                <IntentLink
                    className="app-prop-calculator__recent-tool py-2 text-ink underline-offset-4 hover:underline"
                    href={hubCardHref(entry, recent.lastQuery ?? undefined)}
                    key={entry.id}
                >
                    {t(entry.labelKey)}
                </IntentLink>
            ))}
        </nav>
    );
}

export function RecentToolRecorder() {
    const pathname = usePathname();

    useEffect(() => {
        recordToolVisit(pathname);
    }, [pathname]);

    return null;
}

function readRecentToolsState(): RecentToolsState {
    return {
        lastQuery: readLastToolQuery(),
        tools: recentToolLinks(readRecentTools()),
    };
}
