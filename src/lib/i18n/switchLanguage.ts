import type { Locale } from './Locale';

import { languageSwitchUrl } from './languageSwitchUrl';

export function switchLanguage(current: Locale, next: Locale): void {
    if (next === current) return;
    window.location.assign(languageSwitchUrl(window.location, next));
}
