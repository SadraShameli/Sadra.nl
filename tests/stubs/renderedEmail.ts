import type { EmailMessage } from '~/lib/email/message';

import { renderMail } from '~/server/email/render-mail';

export async function htmlOf(email: EmailMessage): Promise<string> {
    const { html } = await renderMail(email.content());
    return html;
}

export async function textOf(email: EmailMessage): Promise<string> {
    const { text } = await renderMail(email.content());
    return text;
}
