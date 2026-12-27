import type { lastErrorText } from '~/lib/i18n/messages/en/lastError';
import type { Translated } from '~/lib/i18n/messages/Translated';

export const dutchLastErrorText: Translated<typeof lastErrorText> = {
    heading: { before: 'Er ging iets', emphasis: 'mis.' },
    number: 'Foutnummer: {number}',
    tryAgain: 'Opnieuw proberen',
    waitForConnection: 'Wachten op verbinding…',
};
