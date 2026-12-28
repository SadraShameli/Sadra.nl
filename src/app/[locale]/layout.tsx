import '~/styles/styles.css';
import '~/styles/site.css';

import type { Metadata, Viewport } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getMessages } from 'next-intl/server';
import { Suspense } from 'react';

import { INITIAL_HEADER_HEIGHT } from '~/app/[locale]/(app)/_components/headerHeight';
import { EarlyPresses } from '~/components/EarlyPresses';
import { LeavingPage } from '~/components/LeavingPage';
import { MeshBackground } from '~/components/MeshBackground';
import { MissingPartNotice } from '~/components/MissingPartNotice';
import { PhotoFades } from '~/components/PhotoFades';
import { PressesReady } from '~/components/PressesReady';
import { SiteThemeProvider } from '~/components/SiteThemeProvider';
import { Toaster } from '~/components/ui/sonner';
import { WaitStatus } from '~/components/WaitStatus';
import { geist, geistMono } from '~/fonts';
import { type Locale, LOCALES } from '~/lib/i18n/Locale';
import { sharedCatalog } from '~/lib/i18n/messageScope';
import { serverText } from '~/lib/i18n/serverText';
import { siteContent } from '~/lib/site/content';
import { tabTitle } from '~/lib/site/tabTitle';
import { THEME_BACKGROUND_COLOR } from '~/lib/site/themeColor';
import { getPublicSiteOrigin } from '~/lib/site/url';
import { cn } from '~/lib/utilities';

export const viewport: Viewport = {
    themeColor: THEME_BACKGROUND_COLOR,
};

const siteOrigin = getPublicSiteOrigin();

export async function generateMetadata(): Promise<Metadata> {
    const { t } = await serverText('site.identity');
    const description = t('description', { name: siteContent.manifest.name });
    return {
        description,
        metadataBase: new URL(siteOrigin),
        openGraph: {
            description,
            siteName: siteContent.manifest.name,
            title: siteContent.metaTitle,
            type: 'website',
        },
        title: {
            default: siteContent.metaTitle,
            template: tabTitle('%s'),
        },
        twitter: {
            card: 'summary_large_image',
            description,
            title: siteContent.metaTitle,
        },
    };
}

export function generateStaticParams(): { locale: Locale }[] {
    return LOCALES.map((locale) => ({ locale }));
}

export default async function RootLayout({
    children,
}: LayoutProps<'/[locale]'>) {
    const locale = await getLocale();
    return (
        <html
            className={cn(
                'scroll-smooth antialiased',
                INITIAL_HEADER_HEIGHT,
                geist.variable,
                geistMono.variable,
            )}
            data-scroll-behavior="smooth"
            lang={locale}
            suppressHydrationWarning
        >
            <body className={cn('app-shell', 'flex min-h-screen flex-col')}>
                <MissingPartNotice />
                <EarlyPresses />
                <PhotoFades />
                <SiteThemeProvider>
                    <MeshBackground />
                    <NextIntlClientProvider
                        locale={locale}
                        messages={sharedCatalog(await getMessages())}
                    >
                        <WaitStatus />
                        <Suspense fallback={null}>
                            <LeavingPage />
                        </Suspense>
                        {children}
                        <Toaster position="bottom-center" />
                    </NextIntlClientProvider>
                </SiteThemeProvider>
                <PressesReady />
            </body>
        </html>
    );
}
