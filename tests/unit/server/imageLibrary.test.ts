import { beforeEach, expect, it, vi } from 'vitest';

import { captureError } from '~/lib/observability/logger';
import { checkImageLibrary } from '~/server/imageLibrary';

vi.mock('~/lib/observability/logger', () => ({ captureError: vi.fn() }));

beforeEach(() => {
    vi.resetModules();
    vi.mocked(captureError).mockClear();
});

it('stays silent when the image library loads', async () => {
    vi.doMock('sharp', () => ({ default: vi.fn() }));
    await checkImageLibrary();
    expect(captureError).not.toHaveBeenCalled();
});

it('reports an image library that does not load', async () => {
    vi.doMock('sharp', () => {
        throw new Error('ERR_DLOPEN_FAILED');
    });
    await checkImageLibrary();
    expect(captureError).toHaveBeenCalledWith(expect.any(Error), {
        tag: 'images',
    });
});
