import { Suspense } from 'react';

import Navbar from './Navbar';
import { NavMenuId } from './navigation/navMenus';
import { RootAccountingEntry } from './navigation/RootNavigationEntries';
import { SessionAccountMenu } from './SessionAccountMenu';

export function SiteHeader() {
    return (
        <Navbar
            accountMenu={<SessionAccountMenu />}
            menuExtras={{
                [NavMenuId.Tools]: (
                    <Suspense fallback={null}>
                        <RootAccountingEntry />
                    </Suspense>
                ),
            }}
        />
    );
}
