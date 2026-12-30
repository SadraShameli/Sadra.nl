'use client';

import { useTranslations } from 'next-intl';
import { useRef } from 'react';

import { subnavHref } from '~/app/[locale]/(app)/_components/routeSubnavLinks';
import { BlockableLink } from '~/components/NavigationBlocker';
import {
    CommandDialog,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
} from '~/components/ui/command';

import { useCalculatorQuery } from './calculatorQuery';
import { useCharacterShortcuts } from './characterShortcuts';
import {
    dashboardPages,
    SearchHints,
    shortcutFor,
    ShortcutKeys,
} from './DashboardShortcuts';
import type {
    DashboardGroup,
    DashboardItem,
    DashboardPageLink,
} from './navigationItems';
import { paletteScore } from './paletteScore';

export function DashboardCommandPalette({
    groups,
    isOpen,
    onOpenChange,
}: {
    readonly groups: readonly DashboardGroup[];
    readonly isOpen: boolean;
    readonly onOpenChange: (isOpen: boolean) => void;
}) {
    const t = useTranslations('profile');
    const query = useCalculatorQuery();
    const enabled = useCharacterShortcuts();

    return (
        <CommandDialog
            description={t('search.description')}
            filter={paletteScore}
            onOpenChange={onOpenChange}
            open={isOpen}
            title={t('search.title')}
        >
            <CommandInput placeholder={t('search.placeholder')} />
            <CommandList>
                <CommandEmpty>{t('search.empty')}</CommandEmpty>
                {groups.map((group) => (
                    <CommandGroup
                        heading={t(`navigation.groups.${group.id}`)}
                        key={group.id}
                    >
                        {group.items.flatMap((entry) =>
                            dashboardPages(entry, query).map((page) => (
                                <PaletteItem
                                    keys={
                                        enabled ? shortcutFor(entry, page) : ''
                                    }
                                    entry={entry}
                                    key={page?.href ?? entry.href}
                                    onChoose={() => onOpenChange(false)}
                                    page={page}
                                />
                            )),
                        )}
                    </CommandGroup>
                ))}
            </CommandList>
            <div className="shrink-0 border-t border-line px-4 py-3">
                <SearchHints />
            </div>
        </CommandDialog>
    );
}

function PaletteItem({
    keys,
    entry,
    onChoose,
    page,
}: {
    readonly keys: string;
    readonly entry: DashboardItem;
    readonly onChoose: () => void;
    readonly page: DashboardPageLink | null;
}) {
    const navigation = useTranslations('navigation');
    const t = useTranslations('profile.navigation.items');
    const item = useRef<HTMLDivElement>(null);

    const tool = t(entry.label);
    const name = page === null ? tool : navigation(page.labelKey);
    return (
        <CommandItem
            keywords={[name, tool]}
            onSelect={() => {
                item.current?.querySelector('a')?.click();
                onChoose();
            }}
            ref={item}
            value={page?.href ?? entry.href}
        >
            <entry.icon aria-hidden className="text-ink-muted" />
            <BlockableLink
                className="absolute inset-0"
                href={page === null ? entry.href : subnavHref(page, '')}
                inert
                onClick={(event) => event.stopPropagation()}
            />
            <span className="flex min-w-0 flex-1 items-baseline gap-2">
                <span className="truncate">{name}</span>
                {page !== null && (
                    <span className="shrink-0 text-xs text-ink-muted">
                        {tool}
                    </span>
                )}
            </span>
            {keys && <ShortcutKeys keys={keys} />}
        </CommandItem>
    );
}
