'use client';

import { ChevronDown } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { type KeyboardEvent, useId, useRef } from 'react';

import { useOpenedPart } from '~/components/openedPart';
import { Button } from '~/components/ui/button';
import { useLoadedOnIntent } from '~/components/useLoadedOnIntent';
import { localeName } from '~/lib/i18n/localeName';
import { cn } from '~/lib/utilities';

const OPENING_KEY = 'ArrowDown';

export function LanguagePicker({ className }: { readonly className?: string }) {
    const t = useTranslations('common.languagePicker');
    const locale = useLocale();
    const id = useId();
    const button = useRef<HTMLButtonElement>(null);
    const isLeftBehind = useRef(false);
    const opened = useOpenedPart();
    const { openedAt, setIsOpen } = opened;
    const isOpen = openedAt !== null;
    const { loadPart, needPart, Part: Menu } = useLoadedOnIntent(loadMenu);
    const isShown = isOpen && Menu !== null;
    const label = t('current', {
        code: locale.toUpperCase(),
        language: localeName(locale),
    });

    const change = (next: boolean) => {
        if (next) needPart(setIsOpen);
        setIsOpen(next);
    };

    const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
        if (event.key !== OPENING_KEY) return;
        event.preventDefault();
        change(true);
    };

    return (
        <span className="relative inline-flex">
            <Button
                aria-busy={isOpen && !isShown}
                aria-controls={isShown ? id : undefined}
                aria-expanded={isShown}
                aria-haspopup="menu"
                aria-label={label}
                className={cn(
                    'group h-11 gap-1 px-2 aria-busy:opacity-60 md:px-3',
                    className,
                )}
                data-state={isShown ? 'open' : 'closed'}
                onBlur={() => {
                    if (!isShown) setIsOpen(false);
                }}
                onClick={() => change(!isShown)}
                onFocus={loadPart}
                onKeyDown={onKeyDown}
                onPointerEnter={loadPart}
                ref={button}
                type="button"
                variant="capsule"
            >
                <span className="uppercase">{locale}</span>
                <ChevronDown
                    aria-hidden
                    className="size-3.5 transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none"
                    strokeWidth={1.6}
                />
            </Button>
            {Menu === null ? null : (
                <Menu
                    content={{
                        'aria-label': label,
                        'aria-labelledby': undefined,
                        onCloseAutoFocus: (event) => {
                            event.preventDefault();
                            if (!isLeftBehind.current) button.current?.focus();
                            isLeftBehind.current = false;
                        },
                        onInteractOutside: (event) => {
                            const isOnButton =
                                event.target instanceof Node &&
                                button.current?.contains(event.target) === true;
                            if (isOnButton) event.preventDefault();
                            isLeftBehind.current = !isOnButton;
                        },
                    }}
                    id={id}
                    opened={opened}
                />
            )}
        </span>
    );
}

async function loadMenu() {
    const { LanguageMenu } = await import('./LanguageMenu');
    return LanguageMenu;
}
