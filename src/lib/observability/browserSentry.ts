import { init } from '@sentry/nextjs';

import {
    sentryBaseOptions,
    sentryTunnel,
} from '~/lib/observability/SentryOptions';

init({
    dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
    tunnel: sentryTunnel,
    ...sentryBaseOptions({ nodeEnvironment: process.env.NODE_ENV }),
});

export { captureException, captureRouterTransitionStart } from '@sentry/nextjs';
