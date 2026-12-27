import 'server-only';

import type * as serverSentry from '~/lib/observability/server-sentry';

import { hideFiguresAt } from '~/lib/observability/figures';

type Reports = typeof serverSentry;

const told = new WeakSet<Error>();

export async function asNobody<Result>(
    work: () => Promise<Result> | Result,
): Promise<Result> {
    if (!process.env.NEXT_PUBLIC_SENTRY_DSN) return work();
    const { forNobody } = await import('~/lib/observability/server-sentry');
    return forNobody(work);
}

export function nameMember(id: string): Promise<void> {
    return withReports(({ nameVisitor }) => {
        nameVisitor(id);
    });
}

export function reportToSentry(error: unknown, tag: string): void {
    if (error instanceof Error) {
        if (causesOf(error).some((cause) => told.has(cause))) return;
        told.add(error);
    }
    hideFiguresAt(error, tag);
    void withReports(({ reportCaught }) => {
        reportCaught(error, tag);
    });
}

function causesOf(error: Error): readonly Error[] {
    const causes: Error[] = [];
    let cause = error.cause;
    while (cause instanceof Error && !causes.includes(cause)) {
        causes.push(cause);
        cause = cause.cause;
    }
    return causes;
}

async function withReports(use: (reports: Reports) => void): Promise<void> {
    if (!process.env.NEXT_PUBLIC_SENTRY_DSN) return;
    use(await import('~/lib/observability/server-sentry'));
}
