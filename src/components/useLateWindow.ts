'use client';

import {
    type ComponentType,
    useEffect,
    useEffectEvent,
    useRef,
} from 'react';

import { useLoadedOnIntent } from '~/components/useLoadedOnIntent';

export function useLateWindow<Properties, Choice>(
    load: () => Promise<ComponentType<Properties>>,
    choice: Choice,
    choose: (choice: Choice) => void,
    none: Choice,
): ComponentType<Properties> | null {
    const { loadPart, needPart, Part } = useLoadedOnIntent(load);
    const asked = useRef(choice);
    const isAsked = choice !== none;
    const prepare = useEffectEvent(() => {
        if (!isAsked) {
            loadPart();
            return;
        }
        asked.current = choice;
        needPart((isShown) => choose(isShown ? asked.current : none));
    });
    useEffect(() => prepare(), [isAsked]);
    return Part;
}
