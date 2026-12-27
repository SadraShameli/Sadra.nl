import 'server-only';
import { environment } from '~/environment';
import { captureError, logger } from '~/lib/observability/logger';
import { asNobody } from '~/lib/observability/serverReports';
import { SITE_OWNER_NAME } from '~/lib/site/content';
import { getPublicSiteOrigin } from '~/lib/site/url';
import { db } from '~/server/db';

import { lettermintSettings, type LettermintSettings } from './lettermint';
import { keepSending, type MailNews } from './mail-sender';
import { MAIL_RULES } from './rules';

const DEFAULT_ADDRESS = 'noreply@sadra.nl';
const HOW_TO_READ = 'email show';
const TAG = 'email';
const WAITING =
    'What waits is shown by the command "email list", its text by "email show".';

export function mailSettings(): LettermintSettings | null {
    const { EMAIL_FROM, LETTERMINT_PROJECT_TOKEN, LETTERMINT_URL, NODE_ENV } =
        environment;
    return lettermintSettings({
        EMAIL_FROM: senderOf(EMAIL_FROM),
        LETTERMINT_PROJECT_TOKEN,
        LETTERMINT_URL,
        NODE_ENV: isPublicSite() ? NODE_ENV : 'development',
    });
}

export function senderOf(sender = DEFAULT_ADDRESS): string {
    return sender.includes('<') ? sender : `${SITE_OWNER_NAME} <${sender}>`;
}

export function startMail(): void {
    const settings = mailSettings();
    if (settings === null) {
        if (environment.NODE_ENV === 'production' && isPublicSite()) {
            tell({
                isSerious: true,
                line: 'No mail is sent: LETTERMINT_PROJECT_TOKEN is missing.',
            });
        }
        return;
    }
    void asNobody(() =>
        keepSending({ db, rules: MAIL_RULES, settings, tell }, (error) => {
            captureError(error, { tag: TAG });
        }),
    );
}

function isPublicSite(): boolean {
    return getPublicSiteOrigin().startsWith('https://');
}

function tell({ isSerious, line }: MailNews): void {
    if (isSerious) {
        const text = line.includes(HOW_TO_READ) ? line : `${line} ${WAITING}`;
        captureError(new Error(text), { tag: TAG });
    } else logger.info(line);
}
