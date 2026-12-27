import { keepPresses, PRESSES_READY } from '~/lib/site/keepPresses';

export function EarlyPresses() {
    return (
        <script
            dangerouslySetInnerHTML={{
                __html: `(${keepPresses.toString()})(${JSON.stringify(PRESSES_READY)})`,
            }}
        />
    );
}
