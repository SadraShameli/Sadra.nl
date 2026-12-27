import 'server-only';
import { getLocale, getTranslations } from 'next-intl/server';

import type { FullTextContext, MessageNamespace } from './Translator';

import { errorTextIn } from './errorTextIn';
import { localeFormat } from './LocaleFormat';

export async function serverText<Namespace extends MessageNamespace>(
    namespace: Namespace,
): Promise<FullTextContext<Namespace>> {
    const locale = await getLocale();
    return {
        format: localeFormat(locale),
        t: await getTranslations({ locale, namespace }),
        writeError: errorTextIn(locale),
    };
}
