'use client';

import { useTranslations } from 'next-intl';
import type { ComponentProps } from 'react';

import { Button } from '~/components/ui/button';
import { useTryAgain } from '~/components/useTryAgain';

type TryAgainButtonProperties = Omit<
    ComponentProps<typeof Button>,
    'asChild' | 'children' | 'onClick' | 'type'
> & { readonly onTryAgain: () => void };

export function TryAgainButton({
    onTryAgain,
    ...properties
}: TryAgainButtonProperties) {
    const t = useTranslations('common.actions');
    const { isWaiting, tryAgain } = useTryAgain(onTryAgain);
    return (
        <Button {...properties} onClick={tryAgain} type="button">
            {t(isWaiting ? 'waitForConnection' : 'tryAgain')}
        </Button>
    );
}
