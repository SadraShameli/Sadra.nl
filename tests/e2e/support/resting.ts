import { expect } from '@playwright/test';

export async function resting(read: () => Promise<number>): Promise<number> {
    let position = NaN;
    await expect(async () => {
        const previous = position;
        position = await read();
        expect(Math.abs(position - previous)).toBeLessThan(0.5);
    }).toPass({ intervals: [150], timeout: 10_000 });
    return position;
}
