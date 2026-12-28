import { mkdtemp, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createFakeDatabase } from '~tests/unit/server/fakeDatabase';

import { assertRunsOnVolume } from '~/server/db/databaseVolume';

let changedAt = 0;
let folder = '';

beforeAll(async () => {
    folder = await mkdtemp(path.join(tmpdir(), 'database-volume-'));
    changedAt = Math.floor((await stat(folder)).ctimeMs / 1000);
});

afterAll(async () => {
    await rm(folder, { recursive: true });
});

function check(rows: { changedAt: string }[]): Promise<void> {
    const { database } = createFakeDatabase(() => rows);
    return assertRunsOnVolume(database as never, folder);
}

describe('assertRunsOnVolume', () => {
    it('accepts the folder the database itself stands in', async () => {
        await expect(
            check([{ changedAt: String(changedAt) }]),
        ).resolves.toBeUndefined();
    });

    it('refuses an empty volume and a copy, which are other folders', async () => {
        await expect(
            check([{ changedAt: String(changedAt - 60) }]),
        ).rejects.toThrow('Moving the live server');
    });

    it('refuses when the database says nothing', async () => {
        await expect(check([])).rejects.toThrow('Moving the live server');
    });
});
