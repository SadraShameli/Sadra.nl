import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useMemo } from 'react';
import { toast } from 'sonner';

import { USER_PROGRAM_STATUS } from '~/lib/lifting/types';
import { type RouterInputs, type RouterOutputs, useTRPC } from '~/trpc/react';
import { usePendingInputs } from '~/trpc/usePendingInputs';

export type Enrollment = MyPrograms['enrollments'][number];

export type ListedProgram = MyPrograms['owned'][number];

export type Program = RouterOutputs['lifting']['program']['get'];

type EnrollmentUpdate = RouterInputs['lifting']['program']['updateEnrollment'];

type MyPrograms = RouterOutputs['lifting']['program']['listMine'];

const ENROLLMENT_SCOPE = { id: 'lifting.enrollments' } as const;

export function enrollmentIn(
    enrollments: readonly Enrollment[],
    programId: string,
): Enrollment | undefined {
    const inProgram = enrollments.filter(
        (enrollment) => enrollment.programId === programId,
    );
    return (
        inProgram.find(({ status }) => status === USER_PROGRAM_STATUS.ACTIVE) ??
        inProgram.find(({ status }) => status === USER_PROGRAM_STATUS.PAUSED) ??
        inProgram[0]
    );
}

export function useEnrollment(programId: string) {
    const { enrollments, mine } = useMyPrograms();
    return { enrollment: enrollmentIn(enrollments, programId), mine };
}

export function useMyPrograms() {
    const { program } = useTRPC().lifting;
    const mine = useQuery(program.listMine.queryOptions());
    const deleted = usePendingInputs(program.deleteCustom);
    const left = usePendingInputs(program.unenroll);
    const updated = usePendingInputs(program.updateEnrollment);
    const enrollments = useMemo(
        () =>
            updated.reduce(
                enrollmentsAfter,
                (mine.data?.enrollments ?? []).filter(
                    (enrollment) =>
                        !left.some(({ id }) => id === enrollment.id),
                ),
            ),
        [left, mine.data, updated],
    );
    const owned = useMemo(
        () =>
            (mine.data?.owned ?? []).filter(
                (own) => !deleted.some(({ id }) => id === own.id),
            ),
        [deleted, mine.data],
    );
    return { enrollments, mine, owned };
}

export function useProgramActions() {
    type ProgramToast =
        | 'programs.advanced'
        | 'programs.completed'
        | 'programs.deleted'
        | 'programs.enrolledToast'
        | 'programs.maxes.saved'
        | 'programs.paused'
        | 'programs.resumed'
        | 'programs.unenrolled';
    const t = useTranslations('lifting');
    const { program } = useTRPC().lifting;
    const queryClient = useQueryClient();
    const updateOptions = (
        toastOf: (input: EnrollmentUpdate) => ProgramToast,
    ) =>
        program.updateEnrollment.mutationOptions({
            onError: (error) => {
                reportFailure(error);
                void queryClient.invalidateQueries(
                    program.listMine.pathFilter(),
                );
            },
            onSuccess: (_data, input) => {
                toast.success(t(toastOf(input)));
                return queryClient.invalidateQueries(
                    program.listMine.pathFilter(),
                );
            },
            scope: ENROLLMENT_SCOPE,
        });
    const reportSuccess = (key: ProgramToast) => () => {
        toast.success(t(key));
        return queryClient.invalidateQueries(program.pathFilter());
    };
    return {
        advance: useMutation(
            updateOptions(({ status }) =>
                status === USER_PROGRAM_STATUS.COMPLETED
                    ? 'programs.completed'
                    : 'programs.advanced',
            ),
        ),
        enroll: useMutation(
            program.enroll.mutationOptions({
                onError: reportFailure,
                onSuccess: reportSuccess('programs.enrolledToast'),
                scope: ENROLLMENT_SCOPE,
            }),
        ),
        pause: useMutation(updateOptions(() => 'programs.paused')),
        remove: useMutation(
            program.deleteCustom.mutationOptions({
                onError: reportFailure,
                onSuccess: reportSuccess('programs.deleted'),
            }),
        ),
        resume: useMutation(updateOptions(() => 'programs.resumed')),
        saveMaxes: useMutation(updateOptions(() => 'programs.maxes.saved')),
        unenroll: useMutation(
            program.unenroll.mutationOptions({
                onError: reportFailure,
                onSuccess: reportSuccess('programs.unenrolled'),
                scope: ENROLLMENT_SCOPE,
            }),
        ),
    };
}

function enrollmentsAfter(
    enrollments: readonly Enrollment[],
    { currentDay, currentWeek, id, status }: EnrollmentUpdate,
): Enrollment[] {
    return enrollments.map((enrollment) => {
        if (enrollment.id === id)
            return {
                ...enrollment,
                currentDay: currentDay ?? enrollment.currentDay,
                currentWeek: currentWeek ?? enrollment.currentWeek,
                status: status ?? enrollment.status,
            };
        return status === USER_PROGRAM_STATUS.ACTIVE &&
            enrollment.status === USER_PROGRAM_STATUS.ACTIVE
            ? { ...enrollment, status: USER_PROGRAM_STATUS.PAUSED }
            : enrollment;
    });
}

function reportFailure(error: { readonly message: string }): void {
    toast.error(error.message);
}
