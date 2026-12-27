import { useLayoutEffect } from 'react';

export enum PageMark {
    Auth = 'auth',
    Dashboard = 'dashboard',
    OwnScrollbar = 'ownScrollbar',
    SaveBar = 'saveBar',
    SectionRail = 'sectionRail',
}

export function usePageMark(mark: null | PageMark): void {
    useLayoutEffect(() => {
        if (mark === null) return undefined;
        const { dataset } = document.documentElement;
        dataset[mark] = 'true';
        return () => {
            dataset[mark] = 'false';
        };
    }, [mark]);
}
