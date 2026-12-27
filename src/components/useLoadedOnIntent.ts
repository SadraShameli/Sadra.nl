'use client';

import { useTranslations } from 'next-intl';
import { type ComponentType, useState } from 'react';
import { toast } from 'sonner';

import { useTryAgain } from '~/components/useTryAgain';

type LoadPart<Properties> = () => Promise<ComponentType<Properties>>;

interface LoadedOnIntent<Properties> {
    readonly loadPart: () => void;
    readonly needPart: (onMissing: () => void) => void;
    readonly Part: ComponentType<Properties> | null;
}

export function useLoadedOnIntent<Properties>(
    load: LoadPart<Properties>,
): LoadedOnIntent<Properties> {
    const t = useTranslations('common');
    const [Part, setPart] = useState<ComponentType<Properties> | null>(null);

    const isLoaded = async (): Promise<boolean> => {
        const loaded = Part ?? (await partOrNull(load));
        if (loaded === null) return false;
        setPart(() => loaded);
        return true;
    };

    const loadOrReload = async () => {
        if (!(await isLoaded())) window.location.reload();
    };

    const { tryAgain } = useTryAgain(() => void loadOrReload());

    const needPart = async (onMissing: () => void) => {
        if ((await isLoaded()) || (await isLoaded())) return;
        onMissing();
        toast.error(t('error.globalTitle'), {
            action: {
                label: t('actions.tryAgain'),
                onClick: () => {
                    tryAgain();
                    if (!navigator.onLine)
                        toast.info(t('actions.waitForConnection'));
                },
            },
        });
    };

    return {
        loadPart: () => void isLoaded(),
        needPart: (onMissing) => void needPart(onMissing),
        Part,
    };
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
