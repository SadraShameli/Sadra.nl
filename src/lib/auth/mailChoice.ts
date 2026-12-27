import { AsyncLocalStorage } from 'node:async_hooks';

import type { EmailKind } from '~/lib/email/EmailKind';

const request = new AsyncLocalStorage<{ kind: EmailKind | null }>();

export function chooseMailKind(kind: EmailKind): void {
    const store = request.getStore();
    if (store !== undefined) store.kind = kind;
}

export function chosenMailKind(): EmailKind | null {
    return request.getStore()?.kind ?? null;
}

export function withMailChoice<Result>(answer: () => Result): Result {
    return request.run({ kind: null }, answer);
}
