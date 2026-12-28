import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
    createFakeDatabase,
    FakeDatabaseError,
} from '~tests/unit/server/fakeDatabase';

import { locationRouter } from '~/server/api/routers/iot/location';
import { readingRouter } from '~/server/api/routers/iot/reading';
import { sensorRouter } from '~/server/api/routers/iot/sensor';
import { createCallerFactory, createTRPCRouter } from '~/server/api/trpc';
import { IotCacheTag } from '~/server/iot/iotCache';

const { revalidateTag } = vi.hoisted(() => ({ revalidateTag: vi.fn() }));

vi.mock('next/cache', () => ({ revalidateTag }));
vi.mock('~/environment', () => ({ environment: { NODE_ENV: 'test' } }));
vi.mock('~/server/db', () => ({ db: {} }));
vi.mock('~/lib/auth/server', () => ({
    auth: { api: { getSession: vi.fn() } },
}));
vi.mock('~/lib/email', () => ({}));
vi.mock('~/lib/notify', () => ({ scheduleFanOut: vi.fn() }));

const ADMIN = {
    user: { email: 'admin@x.test', id: 'admin-1', role: 'admin' },
};
const AT_ONCE = { expire: 0 };

function adminCaller(respond: () => never[] = () => []) {
    return createCallerFactory(
        createTRPCRouter({
            location: locationRouter,
            reading: readingRouter,
            sensor: sensorRouter,
        }),
    )({
        db: createFakeDatabase(respond).database,
        headers: new Headers(),
        session: ADMIN as never,
    });
}

beforeEach(() => {
    revalidateTag.mockReset();
});

describe('the public sensor cache after a change by an admin', () => {
    it('drops the cached readings at once when a reading is deleted', async () => {
        await adminCaller().reading.delete({ id: 5 });
        expect(revalidateTag).toHaveBeenCalledExactlyOnceWith(
            IotCacheTag.Readings,
            AT_ONCE,
        );
    });

    it('drops the cached places and devices at once when a location is deleted', async () => {
        await adminCaller().location.delete({ id: 5 });
        expect(revalidateTag).toHaveBeenCalledExactlyOnceWith(
            IotCacheTag.Registry,
            AT_ONCE,
        );
    });

    it('drops the cached devices at once when a device gets other sensors', async () => {
        await adminCaller().sensor.setDeviceSensors({
            deviceId: 5,
            sensorIds: [1],
        });
        expect(revalidateTag).toHaveBeenCalledExactlyOnceWith(
            IotCacheTag.Registry,
            AT_ONCE,
        );
    });

    it('keeps the cache when the change is refused', async () => {
        const caller = adminCaller(() => {
            throw new FakeDatabaseError('23503', 'sadranl_reading_fk');
        });
        await expect(caller.location.delete({ id: 5 })).rejects.toThrow();
        expect(revalidateTag).not.toHaveBeenCalled();
    });
});
