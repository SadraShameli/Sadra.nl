import type { FieldValues, Resolver } from 'react-hook-form';

export function lazyResolver<Values extends FieldValues>(
    load: () => Promise<Resolver<Values>>,
): Resolver<Values> {
    return async (values, context, options) => {
        const resolve = await loadedOrNull(load);
        return resolve === null
            ? { errors: {}, values }
            : resolve(values, context, options);
    };
}

async function loadedOrNull<Values extends FieldValues>(
    load: () => Promise<Resolver<Values>>,
): Promise<null | Resolver<Values>> {
    try {
        return await load();
    } catch {
        return null;
    }
}
