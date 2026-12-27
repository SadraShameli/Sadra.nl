import { NextIntlClientProvider, useTranslations } from 'next-intl';

import type { Locale } from '~/lib/i18n/Locale';

import { ErrorScreen } from '~/components/ErrorScreen';
import { MeshBackground } from '~/components/MeshBackground';
import { Candle } from '~/components/objects';
import { SiteThemeProvider } from '~/components/SiteThemeProvider';
import { shellMessagesIn } from '~/lib/i18n/messages/shell';

export interface GlobalErrorScreenProperties {
    readonly errorNumber: null | string;
    readonly locale: Locale;
    readonly retry: () => void;
}

export default function GlobalErrorScreen({
    errorNumber,
    locale,
    retry,
}: GlobalErrorScreenProperties) {
    return (
        <NextIntlClientProvider
            locale={locale}
            messages={shellMessagesIn(locale)}
        >
            <GlobalErrorNotice errorNumber={errorNumber} retry={retry} />
        </NextIntlClientProvider>
    );
}

function GlobalErrorNotice({
    errorNumber,
    retry,
}: Omit<GlobalErrorScreenProperties, 'locale'>) {
    const t = useTranslations('common.error');
    return (
        <>
            <title>{t('globalTitle')}</title>
            <SiteThemeProvider>
                <MeshBackground />
                <ErrorScreen
                    errorNumber={errorNumber}
                    heading={{
                        before: t('globalHeading.before'),
                        emphasis: t('globalHeading.emphasis'),
                    }}
                    lead={t('globalLead')}
                    object={Candle}
                    retry={retry}
                />
            </SiteThemeProvider>
        </>
    );
}
