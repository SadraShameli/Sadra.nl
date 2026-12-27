'use client';

import { useTranslations } from 'next-intl';

import { subnavHref } from '~/app/[locale]/(app)/_components/routeSubnavLinks';
import { useIntentPrefetch } from '~/app/[locale]/(app)/_components/useIntentPrefetch';
import { BlockableLink } from '~/components/NavigationBlocker';
import { useIsOpenHere } from '~/components/openedPart';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import { SidebarMenuButton, SidebarMenuItem } from '~/components/ui/sidebar';
import { useHoverMenu } from '~/components/useHoverMenu';
import type { AppRoute } from '~/lib/i18n/AppRoute';
import { usePathname } from '~/lib/i18n/navigation';

import { useCalculatorQuery } from './calculatorQuery';
import { NAVIGATION_TEXT_CLASS } from './DashboardToolPages';
import type { DashboardItem } from './navigationItems';

export function FoldedTool({
    activePage,
    entry,
    isHere,
}: {
    readonly activePage: null | string;
    readonly entry: DashboardItem;
    readonly isHere: boolean;
}) {
    const label = useTranslations('profile.navigation.items')(entry.label);
    const navigation = useTranslations('navigation');
    const hover = useHoverMenu();
    const isOpen = useIsOpenHere(hover.opened, usePathname());
    const pages = entry.pages(useCalculatorQuery());
    const hasIndexPage = pages.some((page) => page.href === entry.href);
    return (
        <SidebarMenuItem>
            <DropdownMenu {...hover.menu} open={isOpen}>
                <DropdownMenuTrigger asChild {...hover.trigger}>
                    <SidebarMenuButton
                        aria-label={label}
                        className={NAVIGATION_TEXT_CLASS}
                        isActive={isHere}
                    >
                        <entry.icon aria-hidden />
                    </SidebarMenuButton>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                    align="start"
                    className="min-w-44"
                    side="right"
                    sideOffset={8}
                    {...hover.content}
                >
                    {hasIndexPage ? (
                        <DropdownMenuLabel>{label}</DropdownMenuLabel>
                    ) : (
                        <FoldedPage
                            href={entry.href}
                            isActive={isHere && activePage === null}
                            label={label}
                        />
                    )}
                    {pages.map((page) => (
                        <FoldedPage
                            href={subnavHref(page, '')}
                            isActive={page.href === activePage}
                            key={page.href}
                            label={navigation(page.labelKey)}
                        />
                    ))}
                </DropdownMenuContent>
            </DropdownMenu>
        </SidebarMenuItem>
    );
}

function FoldedPage({
    href,
    isActive,
    label,
}: {
    readonly href: AppRoute;
    readonly isActive: boolean;
    readonly label: string;
}) {
    const intent = useIntentPrefetch(href);
    return (
        <DropdownMenuItem
            asChild
            className="text-ink-muted aria-[current=page]:bg-accent aria-[current=page]:font-medium aria-[current=page]:text-ink"
        >
            <BlockableLink
                aria-current={isActive ? 'page' : undefined}
                href={href}
                {...intent}
            >
                {label}
            </BlockableLink>
        </DropdownMenuItem>
    );
}
