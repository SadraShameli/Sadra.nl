import { everyAddressWord } from '~/lib/i18n/addressWords';
import { Locale } from '~/lib/i18n/Locale';

const ONLY_FOR_PROGRAMS = [
    'api',
    'auth',
    'device',
    'health',
    'location',
    'missing',
    'monitoring',
    'opengraph-image',
    'pdf',
    'post',
    'reading',
    'recording',
    'run',
    'sensor',
    'trpc',
] as const;

export const CHOICES = {
    addressWords: [
        ...Object.values(Locale),
        ...everyAddressWord(),
        ...ONLY_FOR_PROGRAMS,
    ],
    hasWords: true,
} as const;
