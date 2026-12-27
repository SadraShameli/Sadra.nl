'use client';

import {
    type Dispatch,
    type SetStateAction,
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react';

import { useOnLeave } from '~/components/useOnLeave';
import { currentPathname } from '~/lib/i18n/currentPathname';

export interface OpenedPart {
    readonly openedAt: null | string;
    readonly setIsOpen: (isOpen: boolean) => void;
    readonly setOpenedAt: Dispatch<SetStateAction<null | string>>;
}

export function useIsOpenHere(
    { openedAt, setOpenedAt }: Pick<OpenedPart, 'openedAt' | 'setOpenedAt'>,
    pathname: null | string,
): boolean {
    const lastPathname = useRef(openedAt ?? pathname);
    useEffect(() => {
        const left = lastPathname.current;
        lastPathname.current = pathname;
        if (left !== pathname)
            setOpenedAt((place) => (place === left ? null : place));
    }, [pathname, setOpenedAt]);
    return openedAt !== null && openedAt === pathname;
}

export function useOpenedPart(): OpenedPart {
    const [openedAt, setOpenedAt] = useState<null | string>(null);
    useOnLeave(() => setOpenedAt(null));
    const setIsOpen = useCallback(
        (isOpen: boolean) => setOpenedAt(isOpen ? currentPathname() : null),
        [],
    );
    return useMemo(
        () => ({ openedAt, setIsOpen, setOpenedAt }),
        [openedAt, setIsOpen],
    );
}
