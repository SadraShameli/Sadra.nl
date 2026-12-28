import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { placesOf } from '~/lib/observability/scrub';
import { reportWorkerCrashes } from '~/lib/observability/workerCrashes';

const OWN = 'https://site.example.test/_next/static/chunks/worker.js';
const heard = vi.fn<(event: ErrorEvent) => void>();
const reported = vi.fn<(error: unknown) => void>();

beforeEach(() => {
    vi.stubGlobal('reportError', reported);
});

afterEach(() => {
    window.removeEventListener('error', heard);
    vi.unstubAllGlobals();
    vi.resetAllMocks();
});

function crash(filename: string, error: Error | null = null): void {
    window.dispatchEvent(
        new ErrorEvent('error', {
            colno: 7,
            error,
            filename,
            lineno: 3,
            message: 'Uncaught RangeError: got 950',
        }),
    );
}

it('names the place of a crash that came without its error, once', () => {
    reportWorkerCrashes();
    window.addEventListener('error', heard);
    crash(OWN);

    expect(heard).not.toHaveBeenCalled();
    expect(reported).toHaveBeenCalledOnce();
    const [error] = reported.mock.calls[0] ?? [];
    expect(error).toBeInstanceOf(Error);
    expect(placesOf(error)).toHaveLength(1);
    expect(placesOf(error)[0]).toContain(`${OWN}:3:7`);

    crash('https://other.example.test/ext.js');
    crash(OWN, new Error('of the page'));
    expect(heard).toHaveBeenCalledTimes(2);
    expect(reported).toHaveBeenCalledOnce();
});
