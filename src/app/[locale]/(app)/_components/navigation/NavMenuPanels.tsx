'use client';

import { type ReactNode, useState } from 'react';

import { AccordionContent } from '~/components/ui/accordion';
import { cn } from '~/lib/utilities';

import type { NavMenuId } from './navMenus';
import type { NavEntry, NavMenu } from './siteNavigation';

import { NavMenuEntry } from './NavMenuEntry';
import { NavMenuLinkRow } from './NavMenuLinkRow';
import { NAV_PANEL_CLASS } from './navMenuStyle';
import { NavSelectionContext } from './navSelection';
import { navMenuOf } from './siteNavigation';
import { NavEntryView } from './StreamedNavEntry';

interface NavMenuPanelProperties {
    readonly extra: ReactNode;
    readonly menu: NavMenu;
}

export function DesktopMenuPanel({
    extra,
    id,
}: Pick<NavMenuPanelProperties, 'extra'> & { readonly id: NavMenuId }) {
    const menu = navMenuOf(id);
    if (menu.entries.some(({ links }) => links.length > 0))
        return <PagesPanel extra={extra} menu={menu} />;
    return (
        <div className={cn(NAV_PANEL_CLASS, 'grid')}>
            <ul className="m-0 grid list-none auto-rows-fr grid-cols-2 gap-1 p-2.5">
                {menu.entries.map((entry) => (
                    <NavMenuLinkRow entry={entry} key={entry.id} />
                ))}
            </ul>
        </div>
    );
}

export function PhoneMenuPanel({ extra, menu }: NavMenuPanelProperties) {
    return (
        <AccordionContent className="grid grid-cols-[1fr_1fr] gap-2 px-2">
            {menu.entries.map((entry) => (
                <NavMenuEntry entry={entry} key={entry.id} />
            ))}
            <NavEntryView value={entryOf}>{extra}</NavEntryView>
        </AccordionContent>
    );
}

function PagesPanel({ extra, menu }: NavMenuPanelProperties) {
    const [activeId, setActiveId] = useState(menu.entries[0].id);
    return (
        <NavSelectionContext value={{ activeId, select: setActiveId }}>
            <div className={NAV_PANEL_CLASS}>
                <ul className="relative m-0 grid min-h-55 list-none grid-cols-[16.5rem_minmax(0,1fr)] grid-rows-[repeat(5,auto)_1fr] p-0 py-2.5 before:absolute before:inset-y-0 before:left-66 before:border-l before:border-line">
                    {menu.entries.map((entry) => (
                        <NavMenuEntry entry={entry} key={entry.id} />
                    ))}
                    <NavEntryView value={entryOf}>
                        {extra}
                    </NavEntryView>
                </ul>
            </div>
        </NavSelectionContext>
    );
}

function entryOf(entry: NavEntry) {
    return <NavMenuEntry entry={entry} />;
}
