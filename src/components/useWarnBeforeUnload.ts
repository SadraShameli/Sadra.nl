import { useEffect } from 'react';

export function useWarnBeforeUnload(isNeeded: boolean): void {
    useEffect(() => {
        if (!isNeeded) return undefined;
        const warn = (event: BeforeUnloadEvent) => event.preventDefault();
        window.addEventListener('beforeunload', warn);
        return () => window.removeEventListener('beforeunload', warn);
    }, [isNeeded]);
}
