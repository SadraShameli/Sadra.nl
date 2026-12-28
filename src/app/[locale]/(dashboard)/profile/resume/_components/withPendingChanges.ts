import type { TextContext } from '~/lib/i18n/Translator';
import { copyTitle, type ResumeTranslations } from '~/lib/resume';

interface PendingChanges {
    readonly deleted: readonly DocumentId[];
    readonly deletedLanguages: readonly DocumentId[];
    readonly duplicated: readonly DocumentId[];
}

interface DocumentId {
    readonly id: string;
}

export interface ShownDocument<Version> extends ResumeTranslations<Version> {
    readonly isPending: boolean;
}

export function withPendingChanges<
    Version extends { readonly id: string; readonly title: string },
>(
    text: Pick<TextContext<'resume.documents'>, 't'>,
    documents: readonly ResumeTranslations<Version>[],
    { deleted, deletedLanguages, duplicated }: PendingChanges,
): ShownDocument<Version>[] {
    const copies = duplicated.flatMap(({ id: copiedId }, index) =>
        documents
            .filter(({ versions }) =>
                versions.some(({ id }) => id === copiedId),
            )
            .map(({ id, versions }) => ({
                id: `${id}-copy-${index}`,
                isPending: true,
                versions: versions.map((version) => ({
                    ...version,
                    title: copyTitle(text, version.title),
                })),
            })),
    );
    const gone = new Set(deleted.map(({ id }) => id));
    const goneLanguages = new Set(deletedLanguages.map(({ id }) => id));
    const left = documents
        .filter(({ versions }) => versions.every(({ id }) => !gone.has(id)))
        .map(({ id, versions }) => ({
            id,
            isPending: false,
            versions: versions.filter(
                (version) => !goneLanguages.has(version.id),
            ),
        }))
        .filter(({ versions }) => versions.length > 0);
    return [...left, ...copies];
}
