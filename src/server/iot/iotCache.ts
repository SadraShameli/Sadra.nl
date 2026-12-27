import 'server-only';
import { revalidateTag } from 'next/cache';

export enum IotCacheTag {
    Readings = 'iot-readings',
    Registry = 'iot-registry',
}

export function expireIotReads(tag: IotCacheTag): void {
    revalidateTag(tag, { expire: 0 });
}

export function markIotReadingsStale(): void {
    revalidateTag(IotCacheTag.Readings, 'max');
}
