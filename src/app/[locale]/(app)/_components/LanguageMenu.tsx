import type { ComponentProps } from 'react';

import { useLocale } from 'next-intl';

import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import { LOCALES } from '~/lib/i18n/Locale';
import { localeName } from '~/lib/i18n/localeName';
import { useSwitchLanguage } from '~/lib/i18n/useSwitchLanguage';

export interface LanguageMenuProperties {
    readonly content: ComponentProps<typeof DropdownMenuContent>;
    readonly id: string;
    readonly isOpen: boolean;
    readonly onOpenChange: (isOpen: boolean) => void;
}

export function LanguageMenu({
    content,
    id,
    isOpen,
    onOpenChange,
}: LanguageMenuProperties) {
    const locale = useLocale();
    const switchLanguage = useSwitchLanguage();
    return (
        <DropdownMenu modal={false} onOpenChange={onOpenChange} open={isOpen}>
            <DropdownMenuTrigger asChild>
                <span
                    aria-hidden
                    className="pointer-events-none absolute inset-0"
                    tabIndex={-1}
                />
            </DropdownMenuTrigger>
            <DropdownMenuContent
                align="end"
                id={id}
                sideOffset={12}
                {...content}
            >
                <DropdownMenuRadioGroup value={locale}>
                    {LOCALES.map((option) => (
                        <DropdownMenuRadioItem
                            key={option}
                            lang={option}
                            onSelect={() => switchLanguage(option)}
                            value={option}
                        >
                            {localeName(option)}
                        </DropdownMenuRadioItem>
                    ))}
                </DropdownMenuRadioGroup>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
