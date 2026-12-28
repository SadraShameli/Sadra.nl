import type { Seed } from '~/cli/base/seed-group';

import { accountingRulesSeed } from './accounting/rules';
import { deviceSeed } from './iot/device';
import { locationSeed } from './iot/location';
import { readingSeed } from './iot/reading';
import { recordingSeed } from './iot/recording';
import { sensorSeed } from './iot/sensor';
import { sensorsToDevicesSeed } from './iot/sensorsToDevices';
import { sensorUnitSeed } from './iot/sensorUnit';
import { exercisesSeed } from './lifting/exercises';
import { programsSeed } from './lifting/programs';
import { coverLettersSeed } from './resume/coverLetters';
import { cvsSeed } from './resume/cvs';

export const SEEDS: readonly Seed[] = [
    exercisesSeed,
    programsSeed,
    locationSeed,
    coverLettersSeed,
    cvsSeed,
    sensorUnitSeed,
    sensorSeed,
    deviceSeed,
    sensorsToDevicesSeed,
    readingSeed,
    recordingSeed,
    accountingRulesSeed,
];
