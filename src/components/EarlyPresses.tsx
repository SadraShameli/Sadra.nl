import {
    keepPresses,
    MISSING_PART_ID,
    PRESSES_READY,
} from '~/lib/site/keepPresses';

const SETTINGS = [PRESSES_READY, MISSING_PART_ID] as const satisfies Parameters<
    typeof keepPresses
>;

export function EarlyPresses() {
    return (
        <script
            dangerouslySetInnerHTML={{
                __html: `(${keepPresses.toString()})(...${JSON.stringify(SETTINGS)})`,
            }}
        />
    );
}
