'use client';

import {
    createContext,
    Fragment,
    type ReactNode,
    useContext,
    useState,
    useSyncExternalStore,
} from 'react';

import { useRouter } from '~/lib/i18n/navigation';

import { onDiscard } from './pageVisit';

const FIRST_ROUND = 0;

const EndVisit = createContext<() => void>(() => undefined);

export function FreshVisit({ children }: { readonly children: ReactNode }) {
    const { bfcacheId } = useRouter();
    const [{ current, end, subscribe }] = useState(visitRounds);
    const round = useSyncExternalStore(subscribe, current, firstRound);
    return (
        <EndVisit value={end}>
            <Fragment key={`${bfcacheId}${round}`}>{children}</Fragment>
        </EndVisit>
    );
}

export function useEndVisit(): () => void {
    return useContext(EndVisit);
}

function firstRound(): number {
    return FIRST_ROUND;
}

function visitRounds() {
    let hasEnded = false;
    let round = FIRST_ROUND;
    const end = () => {
        hasEnded = true;
    };
    return {
        current: () => round,
        end,
        subscribe: (onChange: () => void) => {
            if (hasEnded) {
                hasEnded = false;
                round += 1;
                onChange();
            }
            return onDiscard(end);
        },
    };
}
