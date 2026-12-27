import { createTranslator } from 'use-intl/core';

import type { Locale } from './Locale';
import type { FullTextContext, MessageNamespace } from './Translator';

import { errorTextTranslator } from './ErrorText';
import { localeFormat } from './LocaleFormat';
import { type Messages, messagesIn } from './messages';

export function textIn<Namespace extends MessageNamespace>(
    locale: Locale,
    namespace: Namespace,
): FullTextContext<Namespace> {
    const messages = messagesIn(locale);
    return {
        format: localeFormat(locale),
        t: createTranslator<Messages, Namespace>({
            locale,
            messages,
            namespace,
        }),
        writeError: errorTextTranslator(locale, messages),
    };
}
