'use client';

import { type FocusEvent, type ReactNode, useEffect, useState } from 'react';

import { useCoverAtmosphere } from '~/components/atmosphere/atmosphereCover';
import { PageMark, usePageMark } from '~/components/usePageMark';

import { preloadAuthForms } from './preloadAuthForms';

const ARRIVAL_MS = 2200;

export function AuthStage({ children }: { readonly children: ReactNode }) {
    useCoverAtmosphere();
    usePageMark(PageMark.Auth);
    const [isArriving, setIsArriving] = useState(true);

    useEffect(() => {
        const timer = setTimeout(() => setIsArriving(false), ARRIVAL_MS);
        return () => clearTimeout(timer);
    }, []);

    return (
        <div
            className="app-auth"
            data-arriving={isArriving}
            onFocus={preloadWithForm}
        >
            {children}
        </div>
    );
}

function preloadWithForm({ target }: FocusEvent): void {
    if (target.closest('form') !== null) void preloadAuthForms();
}
