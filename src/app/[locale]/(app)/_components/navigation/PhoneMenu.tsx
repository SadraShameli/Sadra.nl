import { useTranslations } from 'next-intl';
import {
    type KeyboardEvent,
    type ReactNode,
    type RefObject,
    useEffect,
    useRef,
    useState,
} from 'react';

import {
    Accordion,
    AccordionItem,
    AccordionTrigger,
} from '~/components/ui/accordion';
import {
    Popover,
    PopoverAnchor,
    PopoverContent,
} from '~/components/ui/popover';
import { quietSurroundings } from '~/lib/site/quietSurroundings';
import { cn } from '~/lib/utilities';

import type { NavMenuId } from './navMenus';

import { PhoneMenuPanel } from './NavMenuPanels';
import { NAV_MENU_SCROLL_CLASS } from './navMenuStyle';
import { clickedLink, returnToSection } from './sectionClick';
import { NAV_MENUS } from './siteNavigation';

const CONTROLS = 'a[href], button';

const PHONE_MENU_ROW_CLASS = 'px-4 py-3 text-base font-medium text-ink';

export interface PhoneMenuProperties {
    readonly bar: RefObject<HTMLElement | null>;
    readonly extras: Readonly<Partial<Record<NavMenuId, ReactNode>>>;
    readonly id: string;
    readonly isOpen: boolean;
    readonly onOpenChange: (isOpen: boolean) => void;
    readonly toggle: RefObject<HTMLElement | null>;
}

export function PhoneMenu({
    bar,
    extras,
    id,
    isOpen,
    onOpenChange,
    toggle,
}: PhoneMenuProperties) {
    const t = useTranslations('navigation');
    const isLeftBehind = useRef(false);
    const [menu, setMenu] = useState<HTMLElement | null>(null);

    useEffect(() => {
        if (!isOpen || menu === null || toggle.current === null)
            return undefined;
        return quietSurroundings([menu, toggle.current]);
    }, [isOpen, menu, toggle]);

    const passToToggle = (event: KeyboardEvent<HTMLElement>) => {
        if (event.key !== 'Tab') return;
        const controls = [
            ...event.currentTarget.querySelectorAll<HTMLElement>(CONTROLS),
        ].filter((control) => control.checkVisibility());
        const edge = event.shiftKey ? controls[0] : controls.at(-1);
        if (document.activeElement !== edge) return;
        event.preventDefault();
        toggle.current?.focus();
    };

    return (
        <Popover onOpenChange={onOpenChange} open={isOpen}>
            <PopoverAnchor virtualRef={bar} />
            <PopoverContent
                aria-label={t('menu.main')}
                className={cn(
                    'w-(--radix-popper-anchor-width) rounded-4xl border bg-ground p-2',
                    NAV_MENU_SCROLL_CLASS,
                )}
                id={id}
                onClick={(event) => {
                    const link = clickedLink(event);
                    if (link === null) return;
                    returnToSection(link);
                    onOpenChange(false);
                }}
                onCloseAutoFocus={(event) => {
                    event.preventDefault();
                    if (!isLeftBehind.current) toggle.current?.focus();
                    isLeftBehind.current = false;
                }}
                onInteractOutside={(event) => {
                    const { target } = event;
                    if (
                        target instanceof Node &&
                        toggle.current?.contains(target)
                    )
                        event.preventDefault();
                    else isLeftBehind.current = true;
                }}
                onKeyDown={passToToggle}
                ref={setMenu}
                sideOffset={12}
            >
                <Accordion collapsible type="single">
                    {NAV_MENUS.map((item) => (
                        <AccordionItem
                            className="border-line"
                            key={item.id}
                            value={item.id}
                        >
                            <AccordionTrigger
                                className={cn(
                                    PHONE_MENU_ROW_CLASS,
                                    'hover:no-underline',
                                )}
                            >
                                {t(item.labelKey)}
                            </AccordionTrigger>
                            <PhoneMenuPanel
                                extra={extras[item.id]}
                                menu={item}
                            />
                        </AccordionItem>
                    ))}
                </Accordion>
            </PopoverContent>
        </Popover>
    );
}
