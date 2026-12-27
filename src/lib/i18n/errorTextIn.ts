import type { Locale } from './Locale';

import { errorTextTranslator, type TranslateErrorText } from './ErrorText';
import { messagesIn } from './messages';

export function errorTextIn(locale: Locale): TranslateErrorText {
    return errorTextTranslator(locale, messagesIn(locale));
}
