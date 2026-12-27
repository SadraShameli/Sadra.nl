'use client';

import { useSyncExternalStore } from 'react';

import { LiveValue } from '~/lib/site/scroll/LiveValue';

interface IssuedDeviceToken {
    readonly deviceId: number;
    readonly token: string;
}

export const issuedDeviceToken = new LiveValue<IssuedDeviceToken | null>(null);

export function useIssuedDeviceToken(): IssuedDeviceToken | null {
    return useSyncExternalStore(subscribe, currentToken, noTokenOnServer);
}

function currentToken(): IssuedDeviceToken | null {
    return issuedDeviceToken.get();
}

function noTokenOnServer(): null {
    return null;
}

function subscribe(onChange: () => void): () => void {
    return issuedDeviceToken.subscribe(onChange);
}
