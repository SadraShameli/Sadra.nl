import { Suspense } from 'react';

import { AccountMenu } from './AccountMenu';
import Navbar from './Navbar';
import { NavMenuId } from './navigation/navMenus';
import { RootAccountingEntry } from './navigation/RootNavigationEntries';
import { SessionAccountMenu } from './SessionAccountMenu';

export function SiteHeader() {
    return (
        <Navbar
            accountMenu={
                <Suspense fallback={<AccountMenu signedIn={false} />}>
                    <SessionAccountMenu />
                </Suspense>
            }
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
