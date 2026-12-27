import { LiveValue } from '~/lib/site/scroll/LiveValue';

import { uncoverPage } from './pageCover';

export const endedLogin = new LiveValue(false);

export function letGoOfEndedLogin(): void {
    if (!endedLogin.get()) return;
    endedLogin.set(false);
    uncoverPage();
}
