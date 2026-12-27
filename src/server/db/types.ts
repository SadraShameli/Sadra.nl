import { customType } from 'drizzle-orm/pg-core';

export const bytea = customType<{
    data: Buffer;
    default: false;
    notNull: false;
}>({
    dataType() {
        return 'bytea';
    },
});
