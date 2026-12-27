import { useTranslations } from 'next-intl';

import { LoadingStatus } from '~/components/LoadingStatus';
import { Spinner } from '~/components/ui/spinner';

export function ComputingIndicator() {
    const t = useTranslations('common.status');
    return (
        <span
            aria-busy="true"
            className="inline-flex items-center gap-1.5 text-xs text-ink-muted"
            data-slot="computing-indicator"
        >
            <LoadingStatus>{t('computing')}</LoadingStatus>
            <Spinner aria-hidden className="size-3.5" />
            <span className="max-md:sr-only">{t('computing')}</span>
        </span>
    );
}
