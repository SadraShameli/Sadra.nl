'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
    AlertCircle,
    CheckCircle2,
    FileSpreadsheet,
    KeyRound,
    Landmark,
    Star,
    TriangleAlert,
    Wallet,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type ReactNode, useMemo, useState } from 'react';
import { useForm, useFormState, useWatch } from 'react-hook-form';
import { toast } from 'sonner';

import { StatusBadge, StatusBadgeTone } from '~/components/dashboard';
import { DetailList, DetailListLayout } from '~/components/DetailList';
import { FormDialog } from '~/components/FormDialog';
import { LoadNotice } from '~/components/LoadedContent';
import { LoadingStatus } from '~/components/LoadingStatus';
import {
    deleteRowAction,
    editRowAction,
    type RowAction,
    RowActionKind,
    RowActionsMenu,
} from '~/components/RowActionsMenu';
import { ToolPanel } from '~/components/ToolPanel';
import { Alert, AlertDescription } from '~/components/ui/alert';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '~/components/ui/dialog';
import { EmptyStatePanel } from '~/components/ui/empty-state';
import { Item, ItemMedia } from '~/components/ui/item';
import { Skeleton, SkeletonText } from '~/components/ui/skeleton';
import { Spinner } from '~/components/ui/spinner';
import {
    useDisplayDate,
    useDisplayDateTime,
} from '~/components/useDisplayDateTime';
import { useOnLeave } from '~/components/useOnLeave';
import type { CredentialKind } from '~/lib/accounting/credentials/CredentialKind';
import type { CredentialDescriptor } from '~/lib/accounting/credentials/index';
import {
    CredentialRegistry,
    CredentialRole,
    MetaFieldType,
} from '~/lib/accounting/credentials/index';
import { errorMessage } from '~/lib/errorMessage';
import { sentenceOf } from '~/lib/i18n/sentenceOf';
import {
    type CredentialUpdateInput,
    credentialUpdateSchemaFor,
} from '~/lib/schemas/accounting';
import { zodResolver } from '~/lib/zodResolver';
import { useTRPC } from '~/trpc/react';
import { usePendingInputs } from '~/trpc/usePendingInputs';

import { CredentialFormFields } from './CredentialFormFields';
import { DialogMode, useDialogSubmitLabels } from './dialogSubmitLabels';
import { toastError } from './toastError';

interface ConnectionTest {
    readonly detail: string;
    readonly isPassed: boolean;
}

type StoredCredential = {
    createdAt: Date | string;
    id: string;
    isActive: boolean;
    kind: CredentialKind;
    label: string;
    lastUsedAt: Date | null | string;
    meta: Record<string, unknown>;
};

const ROLE_ORDER: readonly CredentialRole[] = [
    CredentialRole.Accounting,
    CredentialRole.Transactions,
];

const PLACEHOLDER_ROWS: Readonly<Record<CredentialRole, readonly string[]>> = {
    [CredentialRole.Accounting]: ['first'],
    [CredentialRole.Transactions]: ['first', 'second'],
};

export function ConnectionsManager() {
    const t = useTranslations('accounting.connections.manager');
    const loads = useTranslations('accounting.labels.loads');
    const formatDate = useDisplayDate();
    const formatDateTime = useDisplayDateTime();
    const api = useTRPC();
    const queryClient = useQueryClient();
    const credentialsQ = useQuery(
        api.accounting.credentials.list.queryOptions(),
    );
    const testMut = useMutation(
        api.accounting.credentials.test.mutationOptions(),
    );
    const activated = usePendingInputs(api.accounting.credentials.setActive);
    const activationMutation = useMutation(
        api.accounting.credentials.setActive.mutationOptions({
            onError: toastError,
            onSuccess: () =>
                queryClient.invalidateQueries(
                    api.accounting.credentials.list.pathFilter(),
                ),
            scope: { id: 'accounting-active-connection' },
        }),
    );
    const deletionMutation = useMutation(
        api.accounting.credentials.delete.mutationOptions({
            onError: toastError,
            onSuccess: () =>
                Promise.all([
                    queryClient.invalidateQueries(
                        api.accounting.credentials.list.pathFilter(),
                    ),
                    queryClient.invalidateQueries(
                        api.accounting.runs.pathFilter(),
                    ),
                ]),
        }),
    );

    const [tests, setTests] = useState<ReadonlyMap<string, ConnectionTest>>(
        new Map(),
    );
    const [editing, setEditing] = useState<null | StoredCredential>(null);
    useOnLeave(() => setEditing(null));

    const grouped = useMemo(() => {
        const byRole: Record<CredentialRole, StoredCredential[]> = {
            accounting: [],
            transactions: [],
        };
        const credentials = credentialsQ.data ?? [];
        for (const c of credentials) {
            const role = CredentialRegistry.instance.get(c.kind)?.role;
            if (role) byRole[role].push(c);
        }
        return byRole;
    }, [credentialsQ.data]);

    const activate = (cred: StoredCredential) => {
        activationMutation.mutate(
            { id: cred.id },
            {
                onSuccess: () =>
                    toast.success(t('activated', { label: cred.label })),
            },
        );
    };

    const runTest = async ({ id }: StoredCredential) => {
        const show = (result: ConnectionTest) =>
            setTests((shown) => new Map(shown).set(id, result));
        try {
            const { detail, ok } = await testMut.mutateAsync({ id });
            show({ detail, isPassed: ok });
            if (ok)
                await queryClient.invalidateQueries(
                    api.accounting.credentials.list.pathFilter(),
                );
        } catch (error) {
            show({ detail: errorMessage(error), isPassed: false });
        }
    };

    const renderCard = (
        cred: StoredCredential,
        isActive: boolean,
        canSetActive: boolean,
    ) => {
        const descriptor = CredentialRegistry.instance.get(cred.kind);
        const isTesting = testMut.isPending && testMut.variables.id === cred.id;
        const test = tests.get(cred.id);
        const isDeleting =
            deletionMutation.isPending &&
            deletionMutation.variables.id === cred.id;
        const actions: RowAction[] = [
            ...(canSetActive && !isActive
                ? [
                      {
                          icon: Star,
                          kind: RowActionKind.Select,
                          label: t('setActive'),
                          onSelect: () => activate(cred),
                      } satisfies RowAction,
                  ]
                : []),
            ...(descriptor?.requiresSecret === false
                ? []
                : [
                      {
                          icon: CheckCircle2,
                          isDisabled: isTesting,
                          kind: RowActionKind.Select,
                          label: t('test'),
                          onSelect: () => void runTest(cred),
                      } satisfies RowAction,
                  ]),
            editRowAction(() => setEditing(cred), !descriptor),
            deleteRowAction({
                description: t('deleteDescription'),
                onDelete: () =>
                    deletionMutation.mutate(
                        { id: cred.id },
                        {
                            onSuccess: () => toast.success(t('deleted')),
                        },
                    ),
                title: t('deleteTitle', { label: cred.label }),
            }),
        ];
        return (
            <ConnectionRow
                icon={
                    descriptor?.role === CredentialRole.Accounting ? (
                        <Landmark aria-hidden />
                    ) : descriptor?.transactionSourceKind === 'file' ? (
                        <FileSpreadsheet aria-hidden />
                    ) : (
                        <Wallet aria-hidden />
                    )
                }
                added={formatDate(cred.createdAt)}
                lastUsed={
                    cred.lastUsedAt
                        ? formatDateTime(cred.lastUsedAt)
                        : t('neverUsed')
                }
                facts={
                    <ConnectionFacts
                        descriptor={descriptor}
                        kind={cred.kind}
                        name={cred.label}
                        meta={cred.meta}
                    />
                }
                key={cred.id}
                label={<bdi>{cred.label}</bdi>}
                menu={
                    <RowActionsMenu
                        actions={actions}
                        isPending={isDeleting}
                        label={cred.label}
                    />
                }
                status={
                    <>
                        <StatusBadge
                            tone={
                                isActive
                                    ? StatusBadgeTone.Attention
                                    : StatusBadgeTone.Quiet
                            }
                        >
                            {isActive && <CheckCircle2 aria-hidden />}
                            {t(isActive ? 'active' : 'inactive')}
                        </StatusBadge>
                        {isDeleting && <Spinner className="size-3" />}
                    </>
                }
                test={
                    !isTesting &&
                    test && (
                        <TestLine
                            icon={
                                test.isPassed ? (
                                    <CheckCircle2 aria-hidden />
                                ) : (
                                    <TriangleAlert aria-hidden />
                                )
                            }
                        >
                            {sentenceOf(
                                test.isPassed
                                    ? t('testPassed', {
                                          detail: test.detail,
                                      })
                                    : test.detail,
                            )}
                        </TestLine>
                    )
                }
                testing={
                    isTesting && (
                        <TestLine icon={<Spinner aria-hidden />}>
                            <LoadingStatus>{t('testing')}</LoadingStatus>
                            {t('testing')}
                        </TestLine>
                    )
                }
            />
        );
    };

    return (
        <div className="flex flex-col gap-6">
            <LoadNotice noun={loads('connections')} query={credentialsQ} />
            {credentialsQ.data?.length === 0 && (
                <EmptyStatePanel
                    description={t('emptyDescription')}
                    icon={KeyRound}
                    title={t('emptyTitle')}
                />
            )}

            {ROLE_ORDER.map((role) => {
                const group = grouped[role];
                if (!credentialsQ.isPending && group.length === 0) return null;
                const chosen = activated.findLast(({ id }) =>
                    group.some((c) => c.id === id),
                );
                const activeId =
                    chosen?.id ??
                    group.find((c) => c.isActive)?.id ??
                    group[0]?.id;
                return (
                    <ToolPanel
                        description={t(`sectionDescription.${role}`)}
                        key={role}
                        title={t(`sectionTitle.${role}`)}
                    >
                        <ul className="m-0 flex list-none flex-col p-0">
                            {credentialsQ.isPending &&
                                PLACEHOLDER_ROWS[role].map((row) => (
                                    <ConnectionRow
                                        icon={<Skeleton className="size-5" />}
                                        added={
                                            <SkeletonText className="w-20" />
                                        }
                                        lastUsed={
                                            <SkeletonText className="w-28" />
                                        }
                                        facts={
                                            <SkeletonText className="w-24" />
                                        }
                                        isPending
                                        key={row}
                                        label={<SkeletonText />}
                                        menu={
                                            <Skeleton className="size-8 rounded-full" />
                                        }
                                        status={
                                            <Badge className="h-5.5">
                                                <SkeletonText className="w-10" />
                                            </Badge>
                                        }
                                    />
                                ))}
                            {group.map((cred) =>
                                renderCard(
                                    cred,
                                    cred.id === activeId,
                                    group.length > 1,
                                ),
                            )}
                        </ul>
                    </ToolPanel>
                );
            })}

            <EditCredentialDialog
                credential={editing}
                onClose={() => setEditing(null)}
                onSaved={() =>
                    queryClient.invalidateQueries(api.accounting.pathFilter())
                }
            />
        </div>
    );
}

function ConnectionFacts({
    descriptor,
    name,
    kind,
    meta,
}: {
    readonly descriptor: CredentialDescriptor | undefined;
    readonly name: string;
    readonly kind: string;
    readonly meta: Record<string, unknown>;
}) {
    const t = useTranslations('accounting.connections.manager');
    const credentialText = useTranslations(
        'accounting.connections.credentials',
    );
    const settings = (descriptor?.metaFields ?? []).flatMap((field) => {
        const value = meta[field.key];
        const label = credentialText(field.labelKey);
        if (field.type === MetaFieldType.Boolean)
            return value === true ? [label] : [];
        const isKnown =
            (typeof value === 'string' || typeof value === 'number') &&
            value !== '' &&
            value !== field.defaultValue;
        return isKnown ? [t('metaValue', { label, value: String(value) })] : [];
    });
    return (
        <>
            {(settings.length === 0 || name !== descriptor?.label) && (
                <bdi>{descriptor?.label ?? kind}</bdi>
            )}
            {settings.map((setting) => (
                <Badge
                    key={setting}
                    variant="outline"
                    className="max-w-full rounded-md px-2.5 py-1 font-normal wrap-anywhere whitespace-normal text-ink-muted"
                >
                    <bdi>{setting}</bdi>
                </Badge>
            ))}
        </>
    );
}

function ConnectionRow({
    icon,
    added,
    lastUsed,
    facts,
    isPending = false,
    label,
    menu,
    status,
    test,
    testing,
}: {
    readonly icon: ReactNode;
    readonly added: ReactNode;
    readonly lastUsed: ReactNode;
    readonly facts: ReactNode;
    readonly isPending?: boolean;
    readonly label: ReactNode;
    readonly menu: ReactNode;
    readonly status: ReactNode;
    readonly test?: ReactNode;
    readonly testing?: ReactNode;
}) {
    const t = useTranslations('accounting.connections.manager');
    return (
        <Item
            asChild
            className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-3 rounded-none border-0 border-b border-line-faint px-0 py-5 first:pt-0 last:border-b-0 last:pb-0 lg:grid-cols-[auto_minmax(0,1fr)_minmax(20rem,42%)_auto] lg:gap-x-5"
        >
            <li aria-busy={isPending || undefined}>
                <ItemMedia
                    variant="icon"
                    className="size-10 rounded-full border-0 bg-muted text-ink-muted [&_svg]:size-5"
                >
                    {icon}
                </ItemMedia>
                <div className="flex min-w-0 flex-col gap-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                        <span className="min-w-0 font-medium wrap-anywhere text-ink">
                            {label}
                        </span>
                        {status}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-2 text-sm wrap-anywhere text-ink-muted">
                        {facts}
                    </div>
                </div>
                <DetailList
                    layout={DetailListLayout.Grid}
                    className="col-span-full row-start-2 min-w-0 grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3 tabular-nums md:pl-13 lg:col-span-1 lg:col-start-3 lg:row-start-1 lg:pl-0"
                    items={[
                        { id: 'added', label: t('added'), value: added },
                        {
                            id: 'lastUsed',
                            label: t('lastUsed'),
                            value: lastUsed,
                        },
                    ]}
                />
                <div className="col-start-3 row-start-1 max-md:pr-1 lg:col-start-4">
                    {menu}
                </div>
                {testing && (
                    <div className="col-span-full md:pl-13 lg:pl-15">
                        {testing}
                    </div>
                )}
                {!isPending && (
                    <div
                        className="col-span-full empty:hidden md:pl-13 lg:pl-15"
                        role="status"
                    >
                        {test}
                    </div>
                )}
            </li>
        </Item>
    );
}

function EditCredentialDialog({
    credential,
    onClose,
    onSaved,
}: {
    credential: null | StoredCredential;
    onClose: () => void;
    onSaved: () => Promise<void>;
}) {
    return (
        <Dialog
            onOpenChange={(o) => {
                if (!o) onClose();
            }}
            open={credential !== null}
        >
            {credential && (
                <EditCredentialForm
                    credential={credential}
                    onClose={onClose}
                    onSaved={onSaved}
                />
            )}
        </Dialog>
    );
}

function EditCredentialFields({
    credential,
    descriptor,
    onClose,
    onSaved,
}: {
    credential: StoredCredential;
    descriptor: CredentialDescriptor;
    onClose: () => void;
    onSaved: () => Promise<void>;
}) {
    const t = useTranslations('accounting.connections.manager');
    const submitLabels = useDialogSubmitLabels(DialogMode.Edit);
    const api = useTRPC();
    const updateMut = useMutation(
        api.accounting.credentials.update.mutationOptions({ gcTime: 0 }),
    );
    const form = useForm<CredentialUpdateInput>({
        defaultValues: {
            id: credential.id,
            label: credential.label,
            meta: credential.meta,
            secret: undefined,
        },
        resolver: zodResolver(credentialUpdateSchemaFor(credential.kind)),
    });
    const { errors } = useFormState({ control: form.control });
    const label = useWatch({ control: form.control, name: 'label' }) ?? '';
    const secret = useWatch({ control: form.control, name: 'secret' }) ?? '';
    const meta = useWatch({ control: form.control, name: 'meta' }) ?? {};

    const save = async (values: CredentialUpdateInput) => {
        const trimmedSecret = values.secret?.trim();
        try {
            await updateMut.mutateAsync({
                id: credential.id,
                label: values.label?.trim(),
                meta: values.meta,
                secret:
                    trimmedSecret && trimmedSecret.length > 0
                        ? trimmedSecret
                        : undefined,
            });
        } catch {
            return;
        }
        toast.success(t('updated'));
        onClose();
        await onSaved();
    };

    return (
        <FormDialog
            form={form}
            holdsSecret
            onCancel={onClose}
            onSubmit={save}
            pending={updateMut.isPending}
            title={t('editTitle')}
            {...submitLabels}
        >
            <CredentialFormFields
                credentialId={credential.id}
                descriptor={descriptor}
                errors={errors}
                label={label}
                meta={meta}
                onLabelChange={(v) =>
                    form.setValue('label', v, {
                        shouldDirty: true,
                        shouldValidate: true,
                    })
                }
                onMetaChange={(v) =>
                    form.setValue('meta', v, {
                        shouldDirty: true,
                        shouldValidate: true,
                    })
                }
                onSecretChange={(v) =>
                    form.setValue('secret', v, {
                        shouldDirty: true,
                        shouldValidate: true,
                    })
                }
                secret={secret}
            />

            {updateMut.error && (
                <Alert variant="destructive">
                    <AlertCircle className="size-4" />
                    <AlertDescription>
                        {updateMut.error.message}
                    </AlertDescription>
                </Alert>
            )}
        </FormDialog>
    );
}

function EditCredentialForm({
    credential,
    onClose,
    onSaved,
}: {
    credential: StoredCredential;
    onClose: () => void;
    onSaved: () => Promise<void>;
}) {
    const t = useTranslations('accounting.connections.manager');
    const descriptor = CredentialRegistry.instance.get(credential.kind);
    if (descriptor === undefined) {
        return (
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{t('editTitle')}</DialogTitle>
                </DialogHeader>
                <Alert variant="destructive">
                    <AlertCircle className="size-4" />
                    <AlertDescription>
                        {t('unknownKind', { kind: credential.kind })}
                    </AlertDescription>
                </Alert>
                <DialogFooter>
                    <Button onClick={onClose} variant="outline">
                        {t('close')}
                    </Button>
                </DialogFooter>
            </DialogContent>
        );
    }

    return (
        <EditCredentialFields
            credential={credential}
            descriptor={descriptor}
            onClose={onClose}
            onSaved={onSaved}
        />
    );
}

function TestLine({
    children,
    icon,
}: {
    readonly children: ReactNode;
    readonly icon: ReactNode;
}) {
    return (
        <div className="flex items-start gap-2 pt-1 text-sm text-pretty text-ink [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:shrink-0">
            {icon}
            <span className="min-w-0">{children}</span>
        </div>
    );
}
