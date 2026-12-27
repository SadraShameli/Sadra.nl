import type { Locale } from '~/lib/i18n/Locale';
import type { CvInput } from '~/lib/schemas/resume';

import { defaultCvSections } from '~/lib/resume';
import { plainRichTextDocument } from '~/lib/schemas/richText';

export function emptyCv(locale: Locale): CvInput {
    return {
        document: {
            headline: '',
            sections: defaultCvSections(locale),
            summary: plainRichTextDocument(''),
        },
        locale,
        title: '',
    };
}
