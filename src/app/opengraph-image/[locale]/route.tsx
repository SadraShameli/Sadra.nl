import { notFound } from 'next/navigation';

import { isLocale, type Locale, LOCALES } from '~/lib/i18n/Locale';
import { brandCardImage } from '~/lib/site/brandImage';

export function generateStaticParams(): { locale: Locale }[] {
    return LOCALES.map((locale) => ({ locale }));
}

export async function GET(
    _request: Request,
    { params }: RouteContext<'/opengraph-image/[locale]'>,
) {
    const { locale } = await params;
    if (!isLocale(locale)) notFound();
    return brandCardImage(locale);
}
