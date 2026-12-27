import { pageLeave } from '~/components/pageLeave';

import { languageSwitchUrl } from './languageSwitchUrl';
import type { Locale } from './Locale';

export function switchLanguage(current: Locale, next: Locale): void {
    if (next === current) return;
    pageLeave.set(true);
    window.location.assign(languageSwitchUrl(window.location, next));
}
