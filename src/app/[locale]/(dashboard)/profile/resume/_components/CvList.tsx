'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus } from 'lucide-react';
import { useLocale } from 'next-intl';
import { toast } from 'sonner';

import { LoadedContent } from '~/components/LoadedContent';
import { linkRowAction } from '~/components/RowActionsMenu';
import { ToolPanel } from '~/components/ToolPanel';
import { Button } from '~/components/ui/button';
import { Link, useRouter } from '~/lib/i18n/navigation';
import { useText } from '~/lib/i18n/useText';
import { ResumePdfKind } from '~/lib/resume';
import { routes } from '~/lib/site/routes';
import { useTRPC } from '~/trpc/react';
import { usePendingInputs } from '~/trpc/usePendingInputs';

import {
    deleteDocumentRowActions,
    duplicateRowAction,
    ResumeDocumentList,
    ResumePdfParameter,
} from './ResumeDocumentList';
import { withPendingChanges } from './withPendingChanges';

export function CvList({ resumeName }: { resumeName: string }) {
    const api = useTRPC();
    const router = useRouter();
    const queryClient = useQueryClient();
    const locale = useLocale();
    const text = useText('resume');
    const { t } = text;
    const documentText = useText('resume.documents');
    const cvsQuery = useQuery(api.resume.cvs.list.queryOptions());
    const refresh = () =>
        queryClient.invalidateQueries(api.resume.cvs.list.pathFilter());
    const mutationError = {
        onError: (error: { message: string }) => toast.error(error.message),
    };
    const languageAdditionMutation = useMutation(
        api.resume.cvs.addLanguage.mutationOptions({
            ...mutationError,
            onSuccess: () => void refresh(),
        }),
    );
    const duplicateMutation = useMutation(
        api.resume.cvs.duplicate.mutationOptions({
            ...mutationError,
            onSuccess: ([cv]) => {
                if (cv !== undefined) {
                    toast.success(t('documents.copied', { title: cv.title }));
                }
                return refresh();
            },
        }),
    );
    const deletionMutation = useMutation(
        api.resume.cvs.delete.mutationOptions({
            ...mutationError,
            onSuccess: refresh,
        }),
    );
    const languageDeletionMutation = useMutation(
        api.resume.cvs.deleteLanguage.mutationOptions({
            ...mutationError,
            onSuccess: refresh,
        }),
    );
    const deleted = usePendingInputs(api.resume.cvs.delete);
    const deletedLanguages = usePendingInputs(api.resume.cvs.deleteLanguage);
    const duplicated = usePendingInputs(api.resume.cvs.duplicate);
    const cvs = withPendingChanges(documentText, cvsQuery.data ?? [], {
        deleted,
        deletedLanguages,
        duplicated,
    });

    return (
        <ToolPanel
            actions={
                <Button asChild size="sm">
                    <Link href={routes.resume.cvNew}>
                        <Plus />
                        {t('cvs.new')}
                    </Link>
                </Button>
            }
            title={t('cvs.title')}
        >
            <LoadedContent noun={t('cvs.noun')} query={cvsQuery}>
                <ResumeDocumentList
                    emptyTitle={t('cvs.emptyTitle')}
                    isAddingLanguage={languageAdditionMutation.isPending}
                    isLoading={cvsQuery.isPending}
                    items={cvs.map(({ id, isPending, versions }) => ({
                        actionsOf: ({
                            languageAddition,
                            version,
                            versions: rowVersions,
                        }) => [
                            ...(version.isReadable
                                ? [
                                      linkRowAction({
                                          href: routes.resume.cv(version.id),
                                          icon: Pencil,
                                          label: t('cvs.edit'),
                                      }),
                                  ]
                                : []),
                            ...(languageAddition === null
                                ? []
                                : [languageAddition]),
                            ...(version.isReadable
                                ? [
                                      duplicateRowAction(text, () =>
                                          duplicateMutation.mutate({
                                              id: version.id,
                                          }),
                                      ),
                                  ]
                                : []),
                            ...deleteDocumentRowActions(text, {
                                kind: ResumePdfKind.Cv,
                                onDelete: () =>
                                    deletionMutation.mutate({ id: version.id }),
                                onDeleteLanguage: () =>
                                    languageDeletionMutation.mutate({
                                        id: version.id,
                                    }),
                                version,
                                versions: rowVersions,
                            }),
                        ],
                        id,
                        isPending,
                        versions: versions.map((cv) => ({
                            id: cv.id,
                            isReadable: cv.document !== null,
                            locale: cv.locale,
                            subtitle: cv.document?.headline ?? null,
                            title: cv.title,
                        })),
                    }))}
                    locale={locale}
                    onAddLanguage={(id, locale) =>
                        languageAdditionMutation.mutate(
                            { id, locale },
                            {
                                onSuccess: (cv) =>
                                    router.push(routes.resume.cv(cv.id)),
                            },
                        )
                    }
                    parameter={ResumePdfParameter.Cv}
                    resumeName={resumeName}
                />
            </LoadedContent>
        </ToolPanel>
    );
}
