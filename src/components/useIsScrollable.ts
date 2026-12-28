'use client';

import { type RefCallback, useCallback, useState } from 'react';

export function useIsScrollable(): readonly [
    boolean,
    RefCallback<HTMLElement>,
] {
    const [isScrollable, setIsScrollable] = useState(false);
    const watch = useCallback((element: HTMLElement | null) => {
        if (element === null) return undefined;
        const observer = new ResizeObserver(() => {
            const { clientHeight, clientWidth, scrollHeight, scrollWidth } =
                element;
            setIsScrollable(
                scrollWidth > clientWidth + 1 ||
                    scrollHeight > clientHeight + 1,
            );
        });
        for (const part of [element, ...element.children])
            observer.observe(part);
        return () => observer.disconnect();
    }, []);
    return [isScrollable, watch];
}
