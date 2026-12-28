import { createContext, use } from 'react';

export const PagePending = createContext(false);

export function useIsPagePending(): boolean {
    return use(PagePending);
}
