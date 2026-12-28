'use client';

import { type ComponentType, useEffect, useEffectEvent, useRef } from 'react';

import { isWriting } from '~/components/isWriting';
import { useLoadedOnIntent } from '~/components/useLoadedOnIntent';

interface LatePart<Properties> {
    readonly Part: ComponentType<Properties> | null;
}

export function useLateWindow<Properties, Choice>(
    load: () => Promise<ComponentType<Properties>>,
    choice: Choice,
    choose: (choice: Choice) => void,
    none: Choice,
): LatePart<Properties> {
    const { loadPart, needPart, Part } = useLoadedOnIntent(load);
    const asked = useRef(choice);
    const isAsked = choice !== none;
    const prepare = useEffectEvent(() => {
        if (!isAsked) {
            loadPart();
            return;
        }
        needPart(
            (isShown) => choose(isShown ? asked.current : none),
            () => !isWriting(),
        );
    });
    useEffect(() => {
        if (choice !== none) asked.current = choice;
    }, [choice, none]);
    useEffect(() => prepare(), [isAsked]);
    return { Part };
}
