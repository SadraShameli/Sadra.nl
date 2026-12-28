'use client';

import { useTranslations } from 'next-intl';
import { type ComponentType, useRef, useState } from 'react';
import { toast } from 'sonner';

import { isWriting } from '~/components/isWriting';
import { useTryAgain } from '~/components/useTryAgain';
import { currentPathname } from '~/lib/i18n/currentPathname';

type Show = (isShown: boolean) => void;

type LoadPart<Properties> = () => Promise<ComponentType<Properties>>;

interface FailedAsk {
    readonly pathname: string;
    readonly show: Show;
}

interface LoadedOnIntent<Properties> {
    readonly loadPart: () => void;
    readonly needPart: (show: Show, isStillWanted?: () => boolean) => void;
    readonly Part: ComponentType<Properties> | null;
}

export function useLoadedOnIntent<Properties>(
    load: LoadPart<Properties>,
): LoadedOnIntent<Properties> {
    const t = useTranslations('common');
    const [Part, setPart] = useState<ComponentType<Properties> | null>(null);
    const failedAsk = useRef<FailedAsk | null>(null);

    const isLoaded = async (): Promise<boolean> => {
        const loaded = Part ?? (await partOrNull(load));
        if (loaded === null) return false;
        setPart(() => loaded);
        return true;
    };

    const loadAndShow = async () => {
        const ask = failedAsk.current;
        const isStillWanted = () =>
            ask?.pathname === currentPathname() && !isWriting();
        if (Part !== null || !isStillWanted()) return;
        const isHere = await isLoaded();
        if (!isStillWanted()) return;
        if (isHere) ask?.show(true);
        else window.location.reload();
    };

    const { isWaiting, tryAgain } = useTryAgain(() => void loadAndShow());

    const needPart = async (show: Show, isStillWanted: () => boolean) => {
        const isWaited = Part === null;
        if ((await isLoaded()) || (await isLoaded())) {
            if (isWaited && !isStillWanted()) show(false);
            return;
        }
        show(false);
        failedAsk.current = { pathname: currentPathname(), show };
        toast.error(t('error.globalTitle'), {
            action: {
                label: t('actions.tryAgain'),
                onClick: () => {
                    tryAgain();
                    if (!isWaiting && !navigator.onLine)
                        toast.info(t('actions.waitForConnection'));
                },
            },
        });
    };

    return {
        loadPart: () => void isLoaded(),
        needPart: (show, isStillWanted = always) =>
            void needPart(show, isStillWanted),
        Part,
    };
}

function always(): boolean {
    return true;
}

async function partOrNull<Properties>(
    load: LoadPart<Properties>,
): Promise<ComponentType<Properties> | null> {
    try {
        return await load();
    } catch (error) {
        reportError(error);
        return null;
    }
}
