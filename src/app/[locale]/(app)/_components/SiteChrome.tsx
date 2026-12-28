import type { ReactNode } from 'react';

import { cn } from '~/lib/utilities';

import Footer from './Footer';
import { UNDER_HEADER } from './headerHeight';
import { MAIN_CONTENT_ID } from './mainContent';
import { SiteHeader } from './SiteHeader';

export function SiteChrome({ children }: { readonly children: ReactNode }) {
    return (
        <>
            <SiteHeader />
            <div
                className={cn('flex flex-1 flex-col', UNDER_HEADER)}
                id={MAIN_CONTENT_ID}
            >
                {children}
            </div>
            <Footer />
        </>
    );
}
