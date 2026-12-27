import { localStorageOrNull } from '~/lib/browserStorage';

const LAST_PERSON_KEY = 'auth.lastPerson.v1';
const NOBODY = '';

export function isSomebodyElseKnown(userId: null | string): boolean {
    const known = localStorageOrNull()?.getItem(LAST_PERSON_KEY) ?? null;
    return known !== null && known !== (userId ?? NOBODY);
}

export function onOtherTabPerson(
    listener: () => void,
    signal: AbortSignal,
): void {
    window.addEventListener(
        'storage',
        ({ key }) => {
            if (key === LAST_PERSON_KEY) listener();
        },
        { signal },
    );
}

export function rememberPerson(userId: null | string): void {
    try {
        localStorageOrNull()?.setItem(LAST_PERSON_KEY, userId ?? NOBODY);
    } catch {
        return;
    }
}
