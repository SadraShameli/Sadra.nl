'use client';

import { type RefObject, useEffect, useState } from 'react';

import { useDoesMediaMatch } from '~/components/useDoesMediaMatch';
import { useIsReducedMotion } from '~/components/useIsReducedMotion';
import { LiveValue } from '~/lib/site/scroll/LiveValue';
import { PAGE_SCROLL, scrolledShare } from '~/lib/site/scroll/PageScroll';

const FLAT_STAGE_QUERY =
    '(width >= 560px) and (height < 560px) and (aspect-ratio >= 9 / 10)';

export enum FlatStage {
    Rests = 'rests',
    Scrolls = 'scrolls',
}

export interface StageProgress {
    readonly exact: LiveValue<number>;
    readonly isStill: boolean;
}

export function useStageProgress(
    target: RefObject<HTMLElement | null>,
    restingAt: number,
    startsAt = 0,
    flatStage = FlatStage.Scrolls,
): StageProgress {
    const isStill = useIsReducedMotion();
    const isFlat = useDoesMediaMatch(FLAT_STAGE_QUERY);
    const isResting = isStill || (isFlat && flatStage === FlatStage.Rests);
    const [resting] = useState(() => new LiveValue(restingAt));
    const scrolled = useScrolledShare(target, startsAt);
    return { exact: isResting ? resting : scrolled, isStill };
}

function useScrolledShare(
    target: RefObject<HTMLElement | null>,
    startsAt: number,
): LiveValue<number> {
    const [share] = useState(() => new LiveValue(0));
    useEffect(
        () =>
            PAGE_SCROLL.follow(() => {
                const next =
                    target.current === null
                        ? share.get()
                        : scrolledShare(
                              target.current.getBoundingClientRect(),
                              document.documentElement.clientHeight,
                              startsAt,
                          );
                return () => share.set(next);
            }),
        [share, startsAt, target],
    );
    return share;
}
