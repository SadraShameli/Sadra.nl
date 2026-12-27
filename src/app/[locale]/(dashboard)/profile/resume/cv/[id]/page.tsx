import type { Metadata } from 'next';

import { cache, Suspense } from 'react';

import {
    CvEditorPage,
    PendingCvEditorPage,
} from '~/app/[locale]/(dashboard)/profile/resume/_components/cvEditor/CvEditorPage';
import { resumeEditorFormat } from '~/app/[locale]/(dashboard)/profile/resume/_components/resumeEditorFormat';
import { ContentOwnerMark } from '~/lib/auth/ContentOwnerMark';
import { requireRootUser } from '~/lib/auth/guards';
import { serverText } from '~/lib/i18n/serverText';
import { loginRedirectFor } from '~/lib/site/privateRoutes';
import { routes } from '~/lib/site/routes';
import { loadOrNotFound, routeIdOrNotFound } from '~/trpc/loadOrNotFound';
import { caller } from '~/trpc/server';

type EditCvPageProperties = PageProps<'/[locale]/profile/resume/cv/[id]'>;

export default function EditCvPage({ params }: EditCvPageProperties) {
    return (
        <Suspense fallback={<PendingCvEditorPage />}>
            <EditCvContent params={params} />
        </Suspense>
    );
}

export async function generateMetadata({
    params,
}: EditCvPageProperties): Promise<Metadata> {
    const { id } = await params;
    await requireRootUser(loginRedirectFor(routes.resume.cv(id)));
    const { title } = await loadCv(id);
    return { title };
}

const loadCv = cache((id: string) =>
    loadOrNotFound(() => caller.resume.cvs.get({ id: routeIdOrNotFound(id) })),
);

async function EditCvContent({ params }: Pick<EditCvPageProperties, 'params'>) {
    const { id } = await params;
    const user = await requireRootUser(loginRedirectFor(routes.resume.cv(id)));
    const cv = await loadCv(id);
    const { format, t } = await serverText('resume.editor');
    const language = resumeEditorFormat(format.locale).format.languageName(
        cv.locale,
    );
    return (
        <>
            <ContentOwnerMark userId={user.id} />
            <CvEditorPage
                cvId={cv.id}
                initial={{
                    document: cv.document,
                    locale: cv.locale,
                    title: cv.title,
                }}
                lead={t('version', { language })}
                title={cv.title}
            />
        </>
    );
}
