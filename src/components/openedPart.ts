'use client';

import {
    type Dispatch,
    type SetStateAction,
    useCallback,
    useEffect,
    useMemo,
    useState,
} from 'react';

import { isPageOnTheWay, onPageSettled } from '~/components/pageLeave';
import { useOnLeave } from '~/components/useOnLeave';
import { currentPathname } from '~/lib/i18n/currentPathname';

export interface OpenedPart {
    readonly openedAt: null | OpenedPlace;
    readonly setIsOpen: (isOpen: boolean) => void;
    readonly setOpenedAt: Dispatch<SetStateAction<null | OpenedPlace>>;
}

interface OpenedPlace {
    readonly isForNextPage: boolean;
    readonly pathname: string;
}

export function useIsOpenHere(
    { openedAt, setOpenedAt }: Pick<OpenedPart, 'openedAt' | 'setOpenedAt'>,
    pathname: null | string,
): boolean {
    useEffect(() => {
        setOpenedAt((place) => {
            const settled = settledPlace(place);
            return settled?.isForNextPage === true ||
                settled?.pathname === pathname
                ? settled
                : null;
        });
    }, [pathname, setOpenedAt]);
    useEffect(
        () => onPageSettled(() => setOpenedAt(settledPlace)),
        [setOpenedAt],
    );
    return (
        openedAt !== null &&
        (openedAt.isForNextPage || openedAt.pathname === pathname)
    );
}

export function useOpenedPart(): OpenedPart {
    const [openedAt, setOpenedAt] = useState<null | OpenedPlace>(null);
    useOnLeave(() => setOpenedAt(null));
    const setIsOpen = useCallback(
        (isOpen: boolean) =>
            setOpenedAt(
                isOpen
                    ? {
                          isForNextPage: isPageOnTheWay(),
                          pathname: currentPathname(),
                      }
                    : null,
            ),
        [],
    );
    return useMemo(
        () => ({ openedAt, setIsOpen, setOpenedAt }),
        [openedAt, setIsOpen],
    );
}

function settledPlace(place: null | OpenedPlace): null | OpenedPlace {
    return place?.isForNextPage === true && !isPageOnTheWay()
        ? { isForNextPage: false, pathname: currentPathname() }
        : place;
}
