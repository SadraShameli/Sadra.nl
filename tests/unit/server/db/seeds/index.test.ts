import { describe, expect, it, vi } from 'vitest';

import { seedsNamed } from '~/cli/base/seed-group';
import { SEEDS } from '~/server/db/seeds';

vi.mock('~/environment', () => ({ environment: { NODE_ENV: 'test' } }));

function namesOf(...wanted: string[]): string[] {
    return seedsNamed(SEEDS, wanted).map(({ name }) => name);
}

describe('the seeds of the site', () => {
    it('run in an order that gives every row what it points to', () => {
        expect(SEEDS.map(({ name }) => name)).toEqual([
            'lifting:exercises',
            'lifting:programs',
            'iot:location',
            'resume:cover-letters',
            'resume:cvs',
            'iot:sensor_unit',
            'iot:sensor',
            'iot:device',
            'iot:sensors-to-devices',
            'iot:reading',
            'iot:recording',
            'accounting:rules',
        ]);
    });

    it('run one group in that same order', () => {
        expect(namesOf('iot')).toEqual([
            'iot:location',
            'iot:sensor_unit',
            'iot:sensor',
            'iot:device',
            'iot:sensors-to-devices',
            'iot:reading',
            'iot:recording',
        ]);
        expect(namesOf('resume', 'lifting')).toEqual([
            'lifting:exercises',
            'lifting:programs',
            'resume:cover-letters',
            'resume:cvs',
        ]);
    });

    it('reach the live site only with what it needs, never with samples', () => {
        const live = SEEDS.filter(({ isForLive }) => isForLive === true);

        expect(live.map(({ name }) => name)).toEqual([
            'lifting:exercises',
            'lifting:programs',
            'resume:cover-letters',
            'resume:cvs',
            'accounting:rules',
        ]);
    });

    it('run the booking rules alone by their name', () => {
        expect(namesOf('accounting:rules')).toEqual(['accounting:rules']);
    });
});
