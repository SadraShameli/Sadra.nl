'use client';

import { UserRound } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type KeyboardEvent, type PointerEvent, useId, useRef } from 'react';

import { Button } from '~/components/ui/button';
import { useHoverMenu } from '~/components/useHoverMenu';
import { useLoadedOnIntent } from '~/components/useLoadedOnIntent';

const OPENING_KEY = 'ArrowDown';
const TOGGLE_KEYS: ReadonlySet<string> = new Set([' ', 'Enter']);

export function AccountMenu({ signedIn }: { readonly signedIn: boolean }) {
    const t = useTranslations('navigation.account');
    const id = useId();
    const place = useRef<HTMLSpanElement>(null);
    const isLeftBehind = useRef(false);
    const {
        content,
        menu,
        opened,
        trigger: {
            onPointerDown: pressHover,
            onPointerEnter,
            onPointerLeave,
            ref: button,
        },
    } = useHoverMenu();
    const { loadPart, needPart, Part: Panel } = useLoadedOnIntent(loadPanel);
    const isOpen = menu.open === true;
    const isShown = isOpen && Panel !== null;
    const close = () => menu.onOpenChange?.(false);
    const setIsOpen = (next: boolean) => {
        if (next) needPart(close);
        menu.onOpenChange?.(next);
    };

    const onPointerDown = (event: PointerEvent<HTMLButtonElement>) => {
        pressHover?.(event);
        if (event.defaultPrevented && isOpen && !isShown) needPart(close);
        if (event.defaultPrevented || event.button !== 0 || event.ctrlKey)
            return;
        if (!isShown) event.preventDefault();
        setIsOpen(!isShown);
    };

    const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
        const isToggle = TOGGLE_KEYS.has(event.key);
        if (!isToggle && event.key !== OPENING_KEY) return;
        event.preventDefault();
        setIsOpen(isToggle ? !isShown : true);
    };

    return (
        <span className="relative flex" ref={place}>
            <Button
                aria-busy={isOpen && !isShown}
                aria-controls={isShown ? id : undefined}
                aria-expanded={isShown}
                aria-haspopup="menu"
                aria-label={t('menu')}
                className="app-shell__account-menu aria-busy:opacity-60 data-[state=open]:bg-surface-high data-[state=open]:text-ink"
                data-state={isShown ? 'open' : 'closed'}
                onBlur={() => {
                    if (isOpen && !isShown) close();
                }}
                onFocus={loadPart}
                onKeyDown={onKeyDown}
                onPointerDown={onPointerDown}
                onPointerEnter={(event) => {
                    loadPart();
                    onPointerEnter?.(event);
                }}
                onPointerLeave={onPointerLeave}
                ref={button}
                size="icon-tap"
                type="button"
                variant="capsule"
            >
                <UserRound aria-hidden strokeWidth={1.6} />
            </Button>
            {Panel === null ? null : (
                <Panel
                    content={{
                        ...content,
                        onCloseAutoFocus: (event) => {
                            const wasLeftBehind = isLeftBehind.current;
                            isLeftBehind.current = false;
                            content.onCloseAutoFocus?.(event);
                            if (event.defaultPrevented) return;
                            event.preventDefault();
                            if (!wasLeftBehind)
                                place.current?.querySelector('button')?.focus();
                        },
                        onInteractOutside: (event) => {
                            content.onInteractOutside?.(event);
                            isLeftBehind.current = !event.defaultPrevented;
                        },
                    }}
                    id={id}
                    menu={menu}
                    opened={opened}
                    signedIn={signedIn}
                />
            )}
        </span>
    );
}

async function loadPanel() {
    const { AccountMenuPanel } = await import('./AccountMenuPanel');
    return AccountMenuPanel;
}
