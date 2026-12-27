'use client';

import { type ReactNode, useEffect, useState } from 'react';

import { useCoverAtmosphere } from '~/components/atmosphere/atmosphereCover';
import { PageMark, usePageMark } from '~/components/usePageMark';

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
        <div className="app-auth" data-arriving={isArriving}>
            {children}
        </div>
    );
}
