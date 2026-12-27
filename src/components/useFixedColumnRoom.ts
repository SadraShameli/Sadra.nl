'use client';

import { type RefObject, useEffect } from 'react';

const FIXED_HEADS = 'th[data-fixed-at]';

export function useFixedColumnRoom(
    scrollerReference: RefObject<HTMLElement | null>,
    isScrollable: boolean,
): void {
    useEffect(() => {
        const scroller = scrollerReference.current;
        if (scroller === null || !isScrollable) return undefined;
        const heads = [...scroller.querySelectorAll<HTMLElement>(FIXED_HEADS)];
        const names = heads.map(
            ({ dataset }) => `--bars-${dataset.fixedAt ?? ''}`,
        );
        const observer = new ResizeObserver(() => {
            for (const [index, head] of heads.entries()) {
                scroller.style.setProperty(
                    names[index] ?? '',
                    `${String(head.offsetWidth)}px`,
                );
            }
        });
        for (const head of heads) observer.observe(head);
        return () => {
            observer.disconnect();
            for (const name of names) scroller.style.removeProperty(name);
        };
    }, [isScrollable, scrollerReference]);
}
