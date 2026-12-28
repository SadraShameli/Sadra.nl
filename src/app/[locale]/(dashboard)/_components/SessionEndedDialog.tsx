'use client';

import { useTranslations } from 'next-intl';
import { useRef } from 'react';

import {
    AlertDialog,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '~/components/ui/alert-dialog';
import { Button } from '~/components/ui/button';
import { returnFocus } from '~/lib/auth/pageCover';
import { Link } from '~/lib/i18n/navigation';
import { routes } from '~/lib/site/routes';

export function SessionEndedDialog({
    onDiscard,
}: {
    readonly onDiscard: () => void;
}) {
    const t = useTranslations('profile.shell.loginEnded');
    const logIn = useRef<HTMLAnchorElement>(null);
    return (
        <AlertDialog open>
            <AlertDialogContent
                className="visible"
                onCloseAutoFocus={(event) => {
                    event.preventDefault();
                    returnFocus();
                }}
                onOpenAutoFocus={(event) => {
                    event.preventDefault();
                    logIn.current?.focus();
                }}
            >
                <AlertDialogHeader>
                    <AlertDialogTitle>{t('title')}</AlertDialogTitle>
                    <AlertDialogDescription>
                        {t('description')}
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel onClick={onDiscard}>
                        {t('discard')}
                    </AlertDialogCancel>
                    <Button asChild>
                        <Link
                            href={routes.auth.login}
                            ref={logIn}
                            target="_blank"
                        >
                            {t('logIn')}
                        </Link>
                    </Button>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
