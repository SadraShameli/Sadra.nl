import { type ComponentType, useEffect, useState } from 'react';

import type { EmphasisHeading } from '~/lib/site/content';

import { StatusCode, StatusScreen } from '~/components/StatusScreen';

const POWERED_MS = 1400;

export interface ErrorScreenProperties {
    readonly errorNumber: null | string;
    readonly heading: EmphasisHeading;
    readonly lead: string;
    readonly object: ComponentType<{ readonly isPowered: boolean }>;
    readonly retry: () => void;
}

export function ErrorScreen({
    errorNumber,
    heading,
    lead,
    object: PoweredObject,
    retry,
}: ErrorScreenProperties) {
    const { isPowered, start } = usePoweredRetry(retry);

    return (
        <StatusScreen
            code={StatusCode.ServerError}
            errorNumber={errorNumber}
            heading={heading}
            lead={lead}
            object={<PoweredObject isPowered={isPowered} />}
            retry={start}
        />
    );
}

function usePoweredRetry(retry: () => void) {
    const [isPowered, setIsPowered] = useState(false);

    useEffect(() => {
        if (!isPowered) return undefined;
        const timer = setTimeout(() => setIsPowered(false), POWERED_MS);
        return () => clearTimeout(timer);
    }, [isPowered]);

    const start = () => {
        setIsPowered(true);
        retry();
    };

    return { isPowered, start };
}
