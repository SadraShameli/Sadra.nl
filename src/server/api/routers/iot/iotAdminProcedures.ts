import { adminProcedure } from '~/server/api/trpc';
import { expireIotReads, IotCacheTag } from '~/server/iot/iotCache';

export const readingsAdminProcedure = expiring(IotCacheTag.Readings);

export const registryAdminProcedure = expiring(IotCacheTag.Registry);

function expiring(tag: IotCacheTag) {
    return adminProcedure.use(async ({ next }) => {
        const result = await next();
        if (result.ok) expireIotReads(tag);
        return result;
    });
}
