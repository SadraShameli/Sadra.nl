import { useTranslations } from 'next-intl';

export function ErrorNumber({ number }: { readonly number: null | string }) {
    const t = useTranslations('common.error');
    if (number === null) return null;
    return <p className="text-sm text-ink-muted">{t('number', { number })}</p>;
}
