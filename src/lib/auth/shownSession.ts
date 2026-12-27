import 'server-only';

import type { Session } from '~/lib/auth/server';
import type { ShownSession } from '~/lib/auth/useSessionCheck';

import { SESSION_UPDATE_INTERVAL_SECONDS } from '~/lib/auth/server';

export function shownSessionOf(current: null | Session): ShownSession {
    return current === null
        ? { refreshAt: null, userId: null }
        : {
              refreshAt:
                  current.session.updatedAt.getTime() +
                  SESSION_UPDATE_INTERVAL_SECONDS * 1000,
              userId: current.user.id,
          };
}
