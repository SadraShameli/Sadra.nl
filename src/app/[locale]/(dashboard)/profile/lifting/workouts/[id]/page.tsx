import type { Metadata } from 'next';

import { cache, Suspense } from 'react';

import { PENDING_WORKOUT } from '~/app/[locale]/(dashboard)/profile/lifting/_components/pendingRecords';
import { WorkoutDetailView } from '~/app/[locale]/(dashboard)/profile/lifting/_components/WorkoutDetail';
import { PageTransition } from '~/components/PageTransition';
import { PendingPage } from '~/components/PendingPage';
import { requireSessionUser } from '~/lib/auth/guards';
import { serverText } from '~/lib/i18n/serverText';
import { workoutName } from '~/lib/lifting/workout-name';
import { loginRedirectFor } from '~/lib/site/privateRoutes';
import { routes } from '~/lib/site/routes';
import { loadOrNotFound, routeIdOrNotFound } from '~/trpc/loadOrNotFound';
import { HydrateClient, load, prefetch, trpc } from '~/trpc/server';

const loadWorkout = cache((id: string) =>
    loadOrNotFound(() =>
        load(
            trpc.lifting.workout.get.queryOptions({
                id: routeIdOrNotFound(id),
            }),
        ),
    ),
);

export async function generateMetadata({
    params,
}: PageProps<'/[locale]/profile/lifting/workouts/[id]'>): Promise<Metadata> {
    const { id } = await params;
    await requireSessionUser(loginRedirectFor(routes.lifting.workout(id)));
    const { t } = await serverText('lifting');
    return {
        description: t('pages.workout.metaDescription'),
        title: workoutName({ t }, await loadWorkout(id)),
    };
}

export default function LiftingWorkoutDetailPage({
    params,
}: PageProps<'/[locale]/profile/lifting/workouts/[id]'>) {
    return (
        <PageTransition>
            <Suspense
                fallback={
                    <PendingPage>
                        <WorkoutDetailView initial={PENDING_WORKOUT} />
                    </PendingPage>
                }
            >
                <LiftingWorkoutDetailContent params={params} />
            </Suspense>
        </PageTransition>
    );
}

async function LiftingWorkoutDetailContent({
    params,
}: Pick<PageProps<'/[locale]/profile/lifting/workouts/[id]'>, 'params'>) {
    const { id } = await params;
    await requireSessionUser(loginRedirectFor(routes.lifting.workout(id)));
    const [workout] = await Promise.all([
        loadWorkout(id),
        prefetch(trpc.lifting.settings.get.queryOptions()),
    ]);
    return (
        <HydrateClient>
            <WorkoutDetailView initial={workout} />
        </HydrateClient>
    );
}
