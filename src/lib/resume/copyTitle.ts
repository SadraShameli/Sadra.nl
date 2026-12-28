import type { TextContext } from '~/lib/i18n/Translator';
import { RESUME_TITLE_MAX } from '~/lib/schemas/resume';

export function copyTitle(
    { t }: Pick<TextContext<'resume.documents'>, 't'>,
    title: string,
): string {
    const suffix = ` ${t('copySuffix')}`;
    const room = RESUME_TITLE_MAX - suffix.length;
    let base = '';
    for (const character of title) {
        if (base.length + character.length > room) break;
        base += character;
    }
    return `${base.trimEnd()}${suffix}`;
}
