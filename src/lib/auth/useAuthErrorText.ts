'use client';

import { useTranslations } from 'next-intl';
import { useCallback } from 'react';

import { AuthErrorCode } from '~/lib/auth/AuthErrorCode';
import { sentenceOf } from '~/lib/i18n/sentenceOf';
import { parseEnum } from '~/lib/utilities';

const TOO_MANY_REQUESTS = 429;

interface AuthClientError {
    readonly code?: string | undefined;
    readonly status?: number;
}

type AuthErrorTranslator = (error: AuthClientError, fallback: string) => string;

export function useAuthErrorText(): AuthErrorTranslator {
    const t = useTranslations('errors.auth');
    return useCallback(
        ({ code, status }, fallback) => {
            const known = parseEnum(AuthErrorCode, code ?? null);
            if (known !== null) return sentenceOf(t(`codes.${known}`));
            return status === TOO_MANY_REQUESTS
                ? t('tooManyRequests')
                : fallback;
        },
        [t],
    );
}
