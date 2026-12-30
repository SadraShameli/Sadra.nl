'use client';

import {
    ChevronsUpDown,
    Keyboard,
    Languages,
    LogIn,
    LogOut,
    SunMoon,
    User,
    Users,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useTheme } from 'next-themes';
import type { ReactNode } from 'react';

import { BlockableLink } from '~/components/NavigationBlocker';
import { useIsOpenHere, useOpenedPart } from '~/components/openedPart';
import { Avatar, AvatarFallback } from '~/components/ui/avatar';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuPortal,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuSeparator,
    DropdownMenuSub,
    DropdownMenuSubContent,
    DropdownMenuSubTrigger,
    DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import { Kbd } from '~/components/ui/kbd';
import { SidebarMenuButton } from '~/components/ui/sidebar';
import { SkeletonText } from '~/components/ui/skeleton';
import { isAdminOrAbove } from '~/lib/auth/roles';
import { useSignOut } from '~/lib/auth/useSignOut';
import { LOCALES } from '~/lib/i18n/Locale';
import { localeName } from '~/lib/i18n/localeName';
import { usePathname } from '~/lib/i18n/navigation';
import { useSwitchLanguage } from '~/lib/i18n/useSwitchLanguage';
import { routes } from '~/lib/site/routes';
import { cn } from '~/lib/utilities';

import { useCharacterShortcuts } from './characterShortcuts';
import type { DashboardUser } from './DashboardUser';
import { VisitorButtons } from './VisitorButtons';

const ACCOUNT_ROW_CLASS =
    'h-auto gap-2.5 rounded-md p-2 max-[1200px]:in-data-[starting=true]:p-0 group-data-[collapsible=icon]:rounded-full group-data-[collapsible=icon]:p-0!';

export function DashboardAccountMenu({
    user,
    onHelp,
}: {
    readonly onHelp?: () => void;
    readonly user: DashboardUser | null;
}) {
    const t = useTranslations('profile.shell');
    const { isPending, label: signOutLabel, signOut } = useSignOut();
    const search = useTranslations('profile.search');
    const enabled = useCharacterShortcuts();
    const items = useTranslations('profile.navigation.items');
    const accountText = useTranslations('navigation.account');
    const menu = useOpenedPart();
    const isOpen = useIsOpenHere(menu, usePathname());
    if (user === null) {
        return (
            <>
                <SidebarMenuButton
                    asChild
                    className="hidden h-12 group-data-[collapsible=icon]:flex"
                    tooltip={accountText('logIn')}
                >
                    <BlockableLink href={routes.auth.login}>
                        <LogIn aria-hidden />
                        <span>{accountText('logIn')}</span>
                    </BlockableLink>
                </SidebarMenuButton>
                <div className="flex h-12 items-center group-data-[collapsible=icon]:hidden">
                    <VisitorButtons />
                </div>
            </>
        );
    }
    const displayName = user.name.trim();
    const name =
        displayName && displayName.toLowerCase() !== user.email.toLowerCase()
            ? displayName
            : t('account');
    return (
        <DropdownMenu onOpenChange={menu.setIsOpen} open={isOpen}>
            <DropdownMenuTrigger asChild>
                <SidebarMenuButton className={ACCOUNT_ROW_CLASS}>
                    <AccountRow
                        initial={name.charAt(0).toUpperCase()}
                        label={t('accountMenu', { name })}
                        name={name}
                    />
                </SidebarMenuButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent
                align="start"
                className="w-(--radix-dropdown-menu-trigger-width) min-w-60"
                side="top"
            >
                <DropdownMenuLabel className="flex items-center gap-2 py-2">
                    <Avatar className="size-8">
                        <AvatarFallback>
                            {name.charAt(0).toUpperCase()}
                        </AvatarFallback>
                    </Avatar>
                    <bdi className="min-w-0 truncate">{name}</bdi>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                    <BlockableLink href={routes.profile.account}>
                        <User aria-hidden />
                        {t('account')}
                    </BlockableLink>
                </DropdownMenuItem>
                {isAdminOrAbove(user.role) && (
                    <DropdownMenuItem asChild>
                        <BlockableLink href={routes.profile.users}>
                            <Users aria-hidden />
                            {items('users')}
                        </BlockableLink>
                    </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <Preferences />
                <DropdownMenuItem onSelect={onHelp}>
                    <Keyboard aria-hidden />
                    {search('shortcuts')}
                    {enabled && <Kbd className="ml-auto">?</Kbd>}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem disabled={isPending} onSelect={signOut}>
                    <LogOut aria-hidden />
                    {signOutLabel}
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

export function DashboardAccountMenuSkeleton() {
    return (
        <SidebarMenuButton
            aria-busy="true"
            asChild
            className={cn(ACCOUNT_ROW_CLASS, 'pointer-events-none')}
        >
            <div>
                <AccountRow
                    initial={null}
                    name={<SkeletonText className="w-24" />}
                />
            </div>
        </SidebarMenuButton>
    );
}

function AccountRow({
    initial,
    label,
    name,
}: {
    readonly initial: null | string;
    readonly label?: string;
    readonly name: ReactNode;
}) {
    return (
        <>
            <Avatar className="size-8 shrink-0">
                {label !== undefined && (
                    <span className="sr-only">{label}</span>
                )}
                <AvatarFallback
                    aria-hidden
                    className={cn(
                        'font-serif text-base',
                        initial === null ? 'bg-ink/10' : 'selected-pill',
                    )}
                >
                    {initial}
                </AvatarFallback>
            </Avatar>
            <bdi
                aria-hidden
                className="min-w-0 flex-1 truncate type-dashboard-detail font-semibold text-ink group-data-[collapsible=icon]:hidden"
            >
                {name}
            </bdi>
            <ChevronsUpDown
                aria-hidden
                className="text-ink-muted group-data-[collapsible=icon]:hidden"
            />
        </>
    );
}

function Preferences() {
    const locale = useLocale();
    const switchLanguage = useSwitchLanguage();
    const { theme, setTheme } = useTheme();
    const t = useTranslations('profile.search');
    const modes = ['system', 'light', 'dark'] as const;
    const mode = modes.find((value) => value === theme) ?? 'dark';
    return (
        <>
            <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                    <SunMoon aria-hidden />
                    {t('theme')}
                    <span className="flex-1 text-right text-ink-muted">
                        {t(mode)}
                    </span>
                </DropdownMenuSubTrigger>
                <DropdownMenuPortal>
                    <DropdownMenuSubContent>
                        <DropdownMenuRadioGroup
                            value={mode}
                            onValueChange={setTheme}
                        >
                            {modes.map((value) => (
                                <DropdownMenuRadioItem
                                    key={value}
                                    value={value}
                                >
                                    {t(value)}
                                </DropdownMenuRadioItem>
                            ))}
                        </DropdownMenuRadioGroup>
                    </DropdownMenuSubContent>
                </DropdownMenuPortal>
            </DropdownMenuSub>
            <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                    <Languages aria-hidden />
                    {t('language')}
                    <span className="flex-1 text-right text-ink-muted">
                        {localeName(locale)}
                    </span>
                </DropdownMenuSubTrigger>
                <DropdownMenuPortal>
                    <DropdownMenuSubContent>
                        <DropdownMenuRadioGroup value={locale}>
                            {LOCALES.map((value) => (
                                <DropdownMenuRadioItem
                                    key={value}
                                    value={value}
                                    lang={value}
                                    onSelect={() => switchLanguage(value)}
                                >
                                    {localeName(value)}
                                </DropdownMenuRadioItem>
                            ))}
                        </DropdownMenuRadioGroup>
                    </DropdownMenuSubContent>
                </DropdownMenuPortal>
            </DropdownMenuSub>
        </>
    );
}
