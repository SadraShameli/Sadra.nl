'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useTheme } from 'next-themes';
import Script from 'next/script';
import { type ReactNode, useEffect, useRef, useState } from 'react';

import { type CaptchaAction, TURNSTILE_ORIGIN } from '~/lib/captcha/captcha';

const SCRIPT = `${TURNSTILE_ORIGIN}/turnstile/v0/api.js?render=explicit`;
const NARROWEST_FLEXIBLE_PX = 300;

interface Turnstile {
    remove(widget: string): void;
    render(place: HTMLElement, settings: object): string;
    reset(widget: string): void;
}

declare global {
    interface Window {
        turnstile?: Turnstile;
    }
}

export interface Captcha {
    /** The token for one request, `''` without keys, or null while unsolved. */
    readonly take: () => null | string;
    readonly widget: ReactNode;
}

export function useCaptcha(action: CaptchaAction): Captcha {
    const siteKey = process.env.TURNSTILE_SITE_KEY ?? '';
    const t = useTranslations('errors.captcha');
    const language = useLocale();
    const theme = useTheme().resolvedTheme === 'dark' ? 'dark' : 'light';
    const [place, setPlace] = useState<HTMLDivElement | null>(null);
    const [isLoaded, setIsLoaded] = useState(false);
    const [problem, setProblem] = useState<'notDone' | 'notLoaded' | null>(
        null,
    );
    const token = useRef<null | string>(null);
    const widgetId = useRef<null | string>(null);
    const loaded = () => setIsLoaded(true);
    const failed = () => setProblem('notLoaded');

    useEffect(() => {
        const turnstile = window.turnstile;
        if (place === null || !isLoaded || turnstile === undefined) return;
        const id = turnstile.render(place, {
            action,
            callback: (solved: string) => {
                token.current = solved;
                setProblem(null);
            },
            'error-callback': () => {
                token.current = null;
                setProblem('notLoaded');
                return true;
            },
            'expired-callback': () => {
                token.current = null;
            },
            language,
            'response-field': false,
            sitekey: siteKey,
            size:
                place.clientWidth < NARROWEST_FLEXIBLE_PX
                    ? 'compact'
                    : 'flexible',
            theme,
        });
        widgetId.current = id;
        return () => {
            turnstile.remove(id);
            token.current = null;
            widgetId.current = null;
        };
    }, [action, isLoaded, language, place, siteKey, theme]);

    const take = (): null | string => {
        if (siteKey === '') return '';
        const solved = token.current;
        if (solved === null) {
            setProblem((known) => known ?? 'notDone');
            return null;
        }
        // A token works once.
        token.current = null;
        if (widgetId.current !== null) {
            window.turnstile?.reset(widgetId.current);
        }
        return solved;
    };

    return {
        take,
        widget:
            siteKey === '' ? null : (
                <div className="flex w-full flex-col gap-2">
                    <Script
                        onError={failed}
                        onLoad={loaded}
                        onReady={loaded}
                        src={SCRIPT}
                    />
                    <div className="min-h-16.25 w-full" ref={setPlace} />
                    {problem === null ? null : (
                        <p className="text-sm text-destructive" role="alert">
                            {t(problem)}
                        </p>
                    )}
                </div>
            ),
    };
}
