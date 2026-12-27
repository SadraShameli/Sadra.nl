import { localStorageOrNull } from '~/lib/browserStorage';

export const SCENARIO_CLAIM_PREFIX = 'propCalc.scenarios.imported.v1:';

export function dropScenarioClaims(): void {
    const storage = localStorageOrNull();
    if (storage === null) return;
    for (const key of Object.keys(storage)) {
        if (key.startsWith(SCENARIO_CLAIM_PREFIX)) storage.removeItem(key);
    }
}
