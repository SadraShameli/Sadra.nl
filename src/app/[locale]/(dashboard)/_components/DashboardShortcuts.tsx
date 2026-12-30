'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useEffectEvent } from 'react';

import { subnavHref } from '~/app/[locale]/(app)/_components/routeSubnavLinks';
import { useAskBeforeLosingChanges } from '~/components/NavigationBlocker';
import { ROW_LINK_SELECTOR } from '~/components/ui/data-table-row-link';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from '~/components/ui/dialog';
import { Kbd, KbdGroup } from '~/components/ui/kbd';
import { Label } from '~/components/ui/label';
import { Switch } from '~/components/ui/switch';
import { isPageCovered } from '~/lib/auth/pageCover';
import { useRouter } from '~/lib/i18n/navigation';

import { useCalculatorQuery } from './calculatorQuery';
import {
    setCharacterShortcuts,
    useCharacterShortcuts,
} from './characterShortcuts';
import type {
    DashboardGroup,
    DashboardItem,
    DashboardPageLink,
} from './navigationItems';
import { usePaletteHint } from './usePaletteShortcut';

const destinations = {
    overview: 'D',
    account: 'A',
    tradeChecklist: 'T',
    propAccounts: 'P',
    propCalculator: 'C',
    liftingTracker: 'L',
    accounting: 'B',
    sensorHub: 'S',
    users: 'U',
    resumes: 'R',
} satisfies Record<DashboardItem['label'], string>;

const pageKeys: Readonly<Record<string, string>> = {
    'tradeChecklist.journal': 'J',
    'tradeChecklist.analytics': 'A',
    'tradeChecklist.calendar': 'C',
    'tradeChecklist.preMarket': 'M',
    'tradeChecklist.tradingPlans': 'P',
    'accounts.weeklyReview': 'W',
    'accounts.ledger': 'L',
    'accounts.nextSlot': 'N',
    'accounts.rounds': 'R',
    'accounts.copyGroups': 'C',
    'accounts.edge': 'E',
    'accounts.rulebook': 'B',
    'accounts.firms': 'F',
    'accounts.import': 'I',
    'lifting.log': 'L',
    'lifting.history': 'H',
    'lifting.programs': 'P',
    'lifting.routines': 'R',
    'lifting.exercises': 'E',
    'lifting.analytics': 'A',
    'lifting.body': 'B',
    'lifting.goals': 'G',
    'lifting.settings': 'S',
    'accounting.visualizations': 'V',
    'accounting.runs': 'R',
    'accounting.transactions': 'T',
    'accounting.mutations': 'M',
    'accounting.ledgers': 'L',
    'accounting.bookingRules': 'B',
    'accounting.connections': 'C',
    'calculatorTools.analysis': 'A',
    'calculatorTools.bankroll': 'B',
    'calculatorTools.cashFlow': 'F',
    'calculatorTools.compare': 'C',
    'calculatorTools.fundedOptimizer': 'O',
    'calculatorTools.ladderLab': 'L',
    'calculatorTools.live': 'V',
    'calculatorTools.payoutPlanner': 'Y',
    'calculatorTools.planner': 'P',
    'calculatorTools.positionSize': 'Z',
    'calculatorTools.rules': 'R',
    'calculatorTools.simulator': 'S',
    'calculatorTools.sizing': 'I',
    'calculatorTools.strategyLab': 'T',
};

export function dashboardPages(
    entry: DashboardItem,
    query: string,
): readonly (DashboardPageLink | null)[] {
    const pages = entry.pages(query);
    return pages.some((page) => page.href === entry.href)
        ? pages
        : [null, ...pages];
}

export function shortcutFor(
    entry: DashboardItem,
    page: DashboardPageLink | null,
) {
    const key = destinations[entry.label];
    if (page === null || page.href === entry.href) return 'G' + key;
    const second = pageKeys[page.labelKey];
    return second ? key + second : '';
}

export function ShortcutKeys({
    keys,
    separator,
}: {
    readonly keys: string;
    readonly separator?: string;
}) {
    return (
        <KbdGroup aria-hidden={separator === undefined} className="shrink-0">
            <Kbd>{keys.slice(0, 1)}</Kbd>
            {separator && (
                <span className="text-xs text-ink-muted">{separator}</span>
            )}
            <Kbd>{keys.slice(1)}</Kbd>
        </KbdGroup>
    );
}

export function SearchHints() {
    const t = useTranslations('profile.search');
    return (
        <div className="flex flex-wrap items-center gap-3 text-xs text-ink-muted">
            <span className="flex items-center gap-1">
                <Kbd>↑</Kbd>
                <Kbd>↓</Kbd>
                {t('move')}
            </span>
            <span className="flex items-center gap-1">
                <Kbd>↵</Kbd>
                {t('open')}
            </span>
            <span className="flex items-center gap-1">
                <Kbd>Esc</Kbd>
                {t('close')}
            </span>
        </div>
    );
}

function focusListTarget(key: string) {
    const main = document.querySelector('main');
    if (!main) return false;
    if (key === '/') {
        const search = [
            ...main.querySelectorAll<HTMLInputElement>(
                'input[type=search]:enabled',
            ),
        ].find((input) => input.getClientRects().length > 0);
        search?.focus();
        return search !== undefined;
    }
    if (key !== 'J' && key !== 'K') return false;
    const targets = [...main.querySelectorAll('tbody tr')]
        .map((row) => row.querySelector<HTMLElement>(ROW_LINK_SELECTOR))
        .filter(
            (target): target is HTMLElement =>
                target !== null &&
                target.getClientRects().length > 0 &&
                !target.matches(':disabled'),
        );
    const current =
        document.activeElement instanceof HTMLElement
            ? targets.indexOf(document.activeElement)
            : -1;
    const next =
        key === 'J'
            ? current + 1
            : current === -1
              ? targets.length - 1
              : current - 1;
    const target = targets[next];
    target?.focus();
    return target !== undefined;
}

export function DashboardShortcuts({
    groups,
    isOpen,
    onOpenChange,
}: {
    readonly groups: readonly DashboardGroup[];
    readonly isOpen: boolean;
    readonly onOpenChange: (open: boolean) => void;
}) {
    const query = useCalculatorQuery();
    const router = useRouter();
    const ask = useAskBeforeLosingChanges();
    const t = useTranslations('profile');
    const nav = useTranslations('navigation');
    const hint = usePaletteHint();
    const enabled = useCharacterShortcuts();
    const links = groups.flatMap((group) =>
        group.items.flatMap((entry) =>
            dashboardPages(entry, query).map((page) => ({
                entry,
                page,
                keys: shortcutFor(entry, page),
            })),
        ),
    );
    const isPrefix = useEffectEvent((key: string) =>
        links.some((link) => link.keys.startsWith(key)),
    );
    const handle = useEffectEvent((sequence: string) => {
        if (sequence === '?') {
            onOpenChange(true);
            return true;
        }
        const link = links.find((item) => item.keys === sequence);
        if (!link) return false;
        const { entry, page } = link;
        ask(() =>
            router.push(page === null ? entry.href : subnavHref(page, '')),
        );
        return true;
    });
    useEffect(() => {
        let prefix = '';
        let until = 0;
        function keydown(event: KeyboardEvent) {
            const previous = performance.now() < until ? prefix : '';
            prefix = '';
            if (
                event.defaultPrevented ||
                event.isComposing ||
                event.repeat ||
                event.altKey ||
                isPageCovered() ||
                document.querySelector(
                    '[role="dialog"],[role="alertdialog"],[role="menu"],[role="listbox"]',
                ) ||
                (event.target instanceof Element &&
                    event.target.closest(
                        'input,textarea,select,[contenteditable],[role="textbox"],[role="combobox"]',
                    ))
            )
                return;
            if (event.ctrlKey || event.metaKey) {
                if (event.key === '/') {
                    event.preventDefault();
                    handle('?');
                }
                return;
            }
            if (!enabled) return;
            const key = event.key.toUpperCase();
            if (key === '?' || previous) {
                if (handle(key === '?' ? key : previous + key))
                    event.preventDefault();
            } else if (focusListTarget(key)) {
                event.preventDefault();
            } else if (key.length === 1 && isPrefix(key)) {
                prefix = key;
                until = performance.now() + 1200;
            }
        }
        window.addEventListener('keydown', keydown);
        return () => window.removeEventListener('keydown', keydown);
    }, [enabled]);
    if (!isOpen) return null;
    return (
        <Dialog open={isOpen} onOpenChange={onOpenChange}>
            <DialogContent
                className="sm:max-w-3xl"
                aria-describedby={undefined}
            >
                <DialogHeader>
                    <DialogTitle>{t('search.shortcuts')}</DialogTitle>
                    <Label className="mt-2 flex items-center gap-3">
                        <Switch
                            checked={enabled}
                            onCheckedChange={setCharacterShortcuts}
                        />
                        {t('search.characters')}
                    </Label>
                </DialogHeader>
                <div className="grid gap-6 border-t border-line pt-5 text-sm sm:grid-cols-2">
                    <div className="space-y-3">
                        <p className="text-xs text-ink-muted">
                            {t('search.general')}
                        </p>
                        <div className="flex justify-between">
                            {t('search.title')}
                            <Kbd>{hint}</Kbd>
                        </div>
                        <div className="flex justify-between">
                            {t('shell.toggleSidebar')}
                            <Kbd>{hint.replace('K', 'B')}</Kbd>
                        </div>
                        <div className="flex justify-between">
                            {t('search.shortcuts')}
                            <Kbd>{enabled ? '?' : hint.replace('K', '/')}</Kbd>
                        </div>
                        <p className="pt-4 text-xs text-ink-muted">
                            {t('search.inSearch')}
                        </p>
                        <SearchHints />
                        {enabled && (
                            <>
                                <p className="pt-4 text-xs text-ink-muted">
                                    {t('search.inLists')}
                                </p>
                                <div className="flex justify-between">
                                    {t('search.moveRow')}
                                    <KbdGroup>
                                        <Kbd>J</Kbd>
                                        <Kbd>K</Kbd>
                                    </KbdGroup>
                                </div>
                                <div className="flex justify-between">
                                    {t('search.open')}
                                    <Kbd>↵</Kbd>
                                </div>
                                <div className="flex justify-between">
                                    {t('search.title')}
                                    <Kbd>/</Kbd>
                                </div>
                            </>
                        )}
                    </div>
                    {enabled && (
                        <div className="space-y-3">
                            <p className="text-xs text-ink-muted">
                                {t('search.go')}
                            </p>
                            {links.map(
                                ({ entry, page, keys }) =>
                                    keys && (
                                        <div
                                            className="flex items-center justify-between gap-2"
                                            key={page?.href ?? entry.href}
                                        >
                                            <span>
                                                {page === null
                                                    ? t(
                                                          `navigation.items.${entry.label}`,
                                                      )
                                                    : nav(page.labelKey)}
                                                {page && (
                                                    <span className="ml-2 text-xs text-ink-muted">
                                                        {t(
                                                            `navigation.items.${entry.label}`,
                                                        )}
                                                    </span>
                                                )}
                                            </span>
                                            <ShortcutKeys
                                                keys={keys}
                                                separator={t(
                                                    'search.followedBy',
                                                )}
                                            />
                                        </div>
                                    ),
                            )}
                        </div>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}
