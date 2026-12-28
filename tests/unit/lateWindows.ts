import { act } from 'react';
import { vi } from 'vitest';

export async function lateWindows(): Promise<void> {
    await act(() => vi.dynamicImportSettled());
}
