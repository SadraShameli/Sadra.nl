import 'server-only';
import type { inferRouterInputs } from '@trpc/server';

import { cacheLife, cacheTag } from 'next/cache';

import { readForAll } from '~/server/api/readForAll';
import { type AppRouter, createCaller } from '~/server/api/root';
import { db } from '~/server/db';

import { IotCacheTag } from './iotCache';

type IotInputs = inferRouterInputs<AppRouter>;

const IOT_CACHE_PROFILE = 'minutes';
const REPORT_TAG = 'iot.cache';

export async function readPublicDevice(
    input: IotInputs['device']['getDevice'],
) {
    'use cache';
    cacheLife(IOT_CACHE_PROFILE);
    cacheTag(IotCacheTag.Registry);
    return readForAll(REPORT_TAG, () => publicCaller().device.getDevice(input));
}

export async function readPublicDeviceReadings(
    input: IotInputs['device']['getDeviceReadings'],
) {
    'use cache';
    cacheLife(IOT_CACHE_PROFILE);
    cacheTag(IotCacheTag.Registry, IotCacheTag.Readings);
    return readForAll(REPORT_TAG, () =>
        publicCaller().device.getDeviceReadings(input),
    );
}

export async function readPublicLocation(
    input: IotInputs['location']['getLocation'],
) {
    'use cache';
    cacheLife(IOT_CACHE_PROFILE);
    cacheTag(IotCacheTag.Registry);
    return readForAll(REPORT_TAG, () =>
        publicCaller().location.getLocation(input),
    );
}

export async function readPublicLocationDevices(
    input: IotInputs['location']['getLocationDevices'],
) {
    'use cache';
    cacheLife(IOT_CACHE_PROFILE);
    cacheTag(IotCacheTag.Registry);
    return readForAll(REPORT_TAG, () =>
        publicCaller().location.getLocationDevices(input),
    );
}

export async function readPublicLocationReadings(
    input: IotInputs['location']['getLocationReadings'],
) {
    'use cache';
    cacheLife(IOT_CACHE_PROFILE);
    cacheTag(IotCacheTag.Registry, IotCacheTag.Readings);
    return readForAll(REPORT_TAG, () =>
        publicCaller().location.getLocationReadings(input),
    );
}

export async function readPublicLocations() {
    'use cache';
    cacheLife(IOT_CACHE_PROFILE);
    cacheTag(IotCacheTag.Registry);
    return readForAll(REPORT_TAG, () => publicCaller().location.getLocations());
}

export async function readPublicSensor(
    input: IotInputs['sensor']['getSensor'],
) {
    'use cache';
    cacheLife(IOT_CACHE_PROFILE);
    cacheTag(IotCacheTag.Registry);
    return readForAll(REPORT_TAG, () => publicCaller().sensor.getSensor(input));
}

export async function readPublicSensors() {
    'use cache';
    cacheLife(IOT_CACHE_PROFILE);
    cacheTag(IotCacheTag.Registry);
    return readForAll(REPORT_TAG, () => publicCaller().sensor.getSensors());
}

function publicCaller() {
    return createCaller({ db, headers: new Headers(), session: null });
}
