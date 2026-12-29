import type { Instrumentation } from 'next';

import { hideFiguresAt } from '~/lib/observability/figures';

const LONGEST_POSTING_ENDS_WITHIN_MS = 55_000;

export const onRequestError: Instrumentation.onRequestError = async (
    ...failure
) => {
    if (
        process.env.NEXT_RUNTIME !== 'nodejs' ||
        !process.env.NEXT_PUBLIC_SENTRY_DSN
    ) {
        return;
    }
    const [error, , { routePath }] = failure;
    hideFiguresAt(error, routePath);
    const { reportRequestError } =
        await import('~/lib/observability/server-sentry');
    await reportRequestError(...failure);
};

export async function register(): Promise<void> {
    if (process.env.NEXT_RUNTIME !== 'nodejs') return;
    const { endWithoutWaiting } = await import('~/server/stopping');
    endWithoutWaiting(LONGEST_POSTING_ENDS_WITHIN_MS);
    if (process.env.NEXT_PUBLIC_SENTRY_DSN) {
        const { startServerReports } =
            await import('~/lib/observability/server-sentry');
        const { addressOfVisitor } =
            await import('~/lib/observability/visitorAddress');
        startServerReports(
            process.env.NEXT_PUBLIC_SENTRY_DSN,
            addressOfVisitor,
        );
    }
    const { checkImageLibrary } = await import('~/server/imageLibrary');
    void checkImageLibrary();
    const { startMail } = await import('~/server/email/mail');
    startMail();
    const { startHousekeeping } = await import('~/server/housekeeping');
    startHousekeeping();
}
