import type { ReactNode } from 'react';

import { LoadingStatus } from '~/components/LoadingStatus';
import { PagePending } from '~/components/pagePending';

export { useIsPagePending } from '~/components/pagePending';

export function PendingPage({ children }: { readonly children: ReactNode }) {
    return (
        <PagePending value>
            <LoadingStatus>Loading</LoadingStatus>
            <div aria-busy="true" data-slot="pending-page" inert>
                {children}
            </div>
        </PagePending>
    );
}
