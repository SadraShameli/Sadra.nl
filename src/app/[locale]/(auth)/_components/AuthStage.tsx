'use client';

import { type FocusEvent, type ReactNode, useEffect, useState } from 'react';

import { useShowBackdrop } from '~/components/atmosphere/backdropStore';
import { PageScrollbar } from '~/components/PageScrollbar';
import { PageMark, usePageMark } from '~/components/usePageMark';
import { Backdrop } from '~/lib/site/atmosphere/Backdrop';

import { preloadAuthForms } from './preloadAuthForms';

const ARRIVAL_MS = 2200;

export function AuthStage({ children }: { readonly children: ReactNode }) {
    useShowBackdrop(Backdrop.Leather);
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
            <PageScrollbar />
        </div>
    );
}

function preloadWithForm({ target }: FocusEvent): void {
    if (target.closest('form') !== null) void preloadAuthForms();
}
