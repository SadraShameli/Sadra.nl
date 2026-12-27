'use client';

import { useTranslations } from 'next-intl';
import { type ComponentType, useCallback, useState } from 'react';
import { toast } from 'sonner';

import { SectionErrorScope } from '~/components/SectionError';
import { reportError } from '~/lib/observability/browserReports';

export function useDialogOnDemand<Properties>(
    load: () => Promise<ComponentType<Properties>>,
) {
    const t = useTranslations('common.error');
    const [Dialog, setDialog] = useState<ComponentType<Properties> | null>(
        null,
    );
    const demand = useCallback(async (): Promise<boolean> => {
        try {
            const loaded = await load();
            setDialog(() => loaded);
            return true;
        } catch (error) {
            reportError(error);
            toast.error(t('sectionLead', { scope: SectionErrorScope.Panel }));
            return false;
        }
    }, [load, t]);
    return { demand, Dialog };
}
