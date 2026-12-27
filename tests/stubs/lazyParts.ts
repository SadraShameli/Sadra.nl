import { act } from 'react';
import { vi } from 'vitest';

export async function lazyPartsLoaded(): Promise<void> {
    await act(async () => {
        await vi.dynamicImportSettled();
    });
}
