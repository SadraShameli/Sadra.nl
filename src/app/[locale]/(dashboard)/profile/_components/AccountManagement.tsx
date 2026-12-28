'use client';

import { useQuery } from '@tanstack/react-query';
import { Plus, UserCog, Users } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { sortByText } from '~/app/[locale]/(dashboard)/profile/_components/ProfileTable';
import {
    DashboardActions,
    StatusBadge,
    StatusBadgeTone,
} from '~/components/dashboard';
import { DisplayDate } from '~/components/DisplayDate';
import { FormDialog } from '~/components/FormDialog';
import { FormTextField } from '~/components/FormFields';
import { LoadedContent } from '~/components/LoadedContent';
import {
    deleteRowAction,
    type RowAction,
    RowActionKind,
    rowActionsColumn,
} from '~/components/RowActionsMenu';
import { Button } from '~/components/ui/button';
import { Card, CardContent } from '~/components/ui/card';
import { ConfirmTone } from '~/components/ui/confirm-dialog';
import {
    DataTable,
    type DataTableColumn,
    DataTableColumnKind,
    DataTableFilterFunction,
    hasActiveTableFilter,
} from '~/components/ui/data-table';
import { DataTableFacetSelect } from '~/components/ui/data-table-facet-select';
import { Dialog } from '~/components/ui/dialog';
import { EmptyState, NoMatchesState } from '~/components/ui/empty-state';
import { Field, FieldError, FieldLabel } from '~/components/ui/field';
import { Input } from '~/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '~/components/ui/select';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '~/components/ui/tooltip';
import { useOnLeave } from '~/components/useOnLeave';
import { accountLabel } from '~/lib/auth/accountName';
import { authClient } from '~/lib/auth/client';
import { resolveRole, ROLE, type Role } from '~/lib/auth/roles';
import { useAuthErrorText } from '~/lib/auth/useAuthErrorText';
import { useText } from '~/lib/i18n/useText';
import {
    type AdminUserCreateInput,
    adminUserCreateInputSchema,
} from '~/lib/schemas/auth';
import { zodResolver } from '~/lib/zodResolver';

import { type UserRow, USERS_PAGE_SIZE, USERS_QUERY_KEY } from './userList';

const USERS_QUERY = {
    queryFn: loadUsers,
    queryKey: USERS_QUERY_KEY,
} as const;

const NOBODY: ReadonlySet<string> = new Set();

const ROLE_TONE: Readonly<Record<Role, StatusBadgeTone>> = {
    admin: StatusBadgeTone.Quiet,
    root: StatusBadgeTone.Attention,
    user: StatusBadgeTone.Neutral,
};

interface AccountChange {
    readonly done: string;
    readonly failed: string;
    readonly run: () => Promise<{
        readonly error: null | Parameters<
            ReturnType<typeof useAuthErrorText>
        >[0];
    }>;
}

class UserListError extends Error {
    constructor(message = 'Could not load users') {
        super(message);
        this.name = 'UserListError';
    }
}

export function AccountManagement({ callerRole }: { callerRole: Role }) {
    const { format, t } = useText('profile.users');
    const authErrorText = useAuthErrorText();
    const isRoot = callerRole === 'root';
    const users = useQuery(USERS_QUERY);
    const { refetch } = users;
    const rows = useMemo(() => users.data ?? [], [users.data]);
    const [changing, setChanging] = useState(NOBODY);
    const [isCreating, setIsCreating] = useState(false);
    const [isCreateOpen, setIsCreateOpen] = useState(false);
    useOnLeave(() => setIsCreateOpen(false));

    const change = useCallback(
        async (
            userId: string,
            { done, failed, run }: AccountChange,
        ): Promise<void> => {
            const changed = new Set([userId]);
            setChanging((current) => current.union(changed));
            try {
                const { error } = await run();
                if (error) {
                    toast.error(authErrorText(error, failed));
                    return;
                }
                toast.success(done);
                await refetch();
            } finally {
                setChanging((current) => current.difference(changed));
            }
        },
        [authErrorText, refetch],
    );

    const onCreate = async (values: AdminUserCreateInput) => {
        setIsCreating(true);
        try {
            const { error } = await authClient.admin.createUser({
                email: values.email,
                name: values.name,
                password: values.password,
                role: values.role,
            });
            if (error) {
                toast.error(authErrorText(error, t('createFailed')));
                return;
            }
        } finally {
            setIsCreating(false);
        }
        toast.success(t('created'));
        setIsCreateOpen(false);
        await refetch();
    };

    const columns = useMemo<DataTableColumn<UserRow>[]>(
        () => [
            {
                accessorFn: accountLabel,
                cell: ({ row }) => (
                    <span className="font-medium text-foreground">
                        <bdi>{accountLabel(row.original)}</bdi>
                    </span>
                ),
                header: t('name'),
                id: 'name',
                meta: { isRowHeader: true },
            },
            {
                accessorKey: 'email',
                cell: ({ row }) => (
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <span className="block max-w-72 truncate text-ink-muted table-cards:max-w-none">
                                {row.original.email}
                            </span>
                        </TooltipTrigger>
                        <TooltipContent>{row.original.email}</TooltipContent>
                    </Tooltip>
                ),
                header: t('email'),
                meta: { isLongText: false },
            },
            {
                accessorFn: (user) =>
                    t(`roles.${resolveRole(null, user.role)}`),
                cell: ({ row }) => (
                    <RoleBadge role={row.original.role ?? 'user'} />
                ),
                filterFn: DataTableFilterFunction.Equals,
                header: t('role'),
                id: 'role',
                sortFn: sortByText(format),
            },
            {
                accessorKey: 'createdAt',
                cell: ({ row }) => (
                    <span className="text-ink-muted">
                        <DisplayDate value={row.original.createdAt} />
                    </span>
                ),
                header: t('joined'),
                meta: { kind: DataTableColumnKind.Date },
            },
            rowActionsColumn<UserRow>({
                actionsOf: (user) => {
                    const role = user.role ?? ROLE.USER;
                    const nextRole =
                        role === ROLE.ADMIN ? ROLE.USER : ROLE.ADMIN;
                    const canChangeRole = isRoot && role !== ROLE.ROOT;
                    const canDelete =
                        role !== ROLE.ROOT && (isRoot || role === ROLE.USER);
                    return [
                        ...(canChangeRole
                            ? [
                                  {
                                      confirm: {
                                          confirmLabel: t('changeRole', {
                                              role: t(`roles.${nextRole}`),
                                          }),
                                          description: t(
                                              `roleEffects.${nextRole}`,
                                          ),
                                          title: t('changeRoleTitle', {
                                              name: accountLabel(user),
                                              role: t(`roles.${nextRole}`),
                                          }),
                                          tone: ConfirmTone.Default,
                                      },
                                      icon: UserCog,
                                      kind: RowActionKind.Select,
                                      label: t('changeRole', {
                                          role: t(`roles.${nextRole}`),
                                      }),
                                      onSelect: () =>
                                          void change(user.id, {
                                              done: t('roleUpdated'),
                                              failed: t('roleFailed'),
                                              run: () =>
                                                  authClient.admin.setRole({
                                                      role: nextRole,
                                                      userId: user.id,
                                                  }),
                                          }),
                                  } satisfies RowAction,
                              ]
                            : []),
                        ...(canDelete
                            ? [
                                  deleteRowAction({
                                      description: t('deleteDescription'),
                                      onDelete: () =>
                                          void change(user.id, {
                                              done: t('deleted'),
                                              failed: t('deleteFailed'),
                                              run: () =>
                                                  authClient.admin.removeUser({
                                                      userId: user.id,
                                                  }),
                                          }),
                                      title: t('deleteTitle', {
                                          name: accountLabel(user),
                                      }),
                                  }),
                              ]
                            : []),
                    ];
                },
                isPendingOf: ({ id }) => changing.has(id),
                labelOf: accountLabel,
            }),
        ],
        [change, changing, format, isRoot, t],
    );

    return (
        <>
            {isRoot && (
                <DashboardActions>
                    <Button onClick={() => setIsCreateOpen(true)}>
                        <Plus className="size-4" /> {t('new')}
                    </Button>
                </DashboardActions>
            )}
            <Card>
                <CardContent>
                    <LoadedContent noun={t('noun')} query={users}>
                        <DataTable
                            columns={columns}
                            data={rows}
                            emptyState={(table) =>
                                hasActiveTableFilter(table) ? (
                                    <NoMatchesState
                                        icon={Users}
                                        noun={t('noun')}
                                    />
                                ) : (
                                    <EmptyState
                                        icon={Users}
                                        title={t('emptyTitle')}
                                    />
                                )
                            }
                            filterPlaceholder={t('search')}
                            headerActions={(table) => (
                                <DataTableFacetSelect
                                    column={table.getColumn('role')}
                                    placeholder={t('allRoles')}
                                />
                            )}
                            initialSorting={[{ desc: false, id: 'name' }]}
                            isLoading={users.isPending}
                            rowId={(r) => r.id}
                        />
                    </LoadedContent>
                </CardContent>
            </Card>

            {isRoot && (
                <CreateUserDialog
                    onClose={() => setIsCreateOpen(false)}
                    onSubmit={onCreate}
                    open={isCreateOpen}
                    pending={isCreating}
                />
            )}
        </>
    );
}

function CreateUserDialog({
    onClose,
    onSubmit,
    open,
    pending,
}: {
    onClose: () => void;
    onSubmit: (values: AdminUserCreateInput) => Promise<unknown>;
    open: boolean;
    pending: boolean;
}) {
    const t = useTranslations('profile.users');
    const form = useForm<AdminUserCreateInput>({
        defaultValues: { email: '', name: '', password: '', role: 'user' },
        mode: 'onTouched',
        resolver: zodResolver(adminUserCreateInputSchema),
    });
    const formId = useId();

    useEffect(() => {
        if (!open) {
            form.reset({ email: '', name: '', password: '', role: 'user' });
        }
    }, [open, form]);

    return (
        <Dialog
            onOpenChange={(o) => {
                if (!o) onClose();
            }}
            open={open}
        >
            <FormDialog
                form={form}
                holdsSecret
                onCancel={onClose}
                onSubmit={onSubmit}
                pending={pending}
                pendingLabel={t('creating')}
                submitLabel={t('create')}
                title={t('createTitle')}
            >
                <FormTextField
                    control={form.control}
                    label={t('name')}
                    name="name"
                />
                <Controller
                    control={form.control}
                    name="email"
                    render={({ field, fieldState }) => (
                        <Field data-invalid={fieldState.invalid}>
                            <FieldLabel htmlFor={`${formId}-email`}>
                                {t('email')}
                            </FieldLabel>
                            <Input
                                aria-invalid={fieldState.invalid}
                                autoComplete="off"
                                id={`${formId}-email`}
                                type="email"
                                {...field}
                            />
                            <FieldError errors={[fieldState.error]} />
                        </Field>
                    )}
                />
                <Controller
                    control={form.control}
                    name="password"
                    render={({ field, fieldState }) => (
                        <Field data-invalid={fieldState.invalid}>
                            <FieldLabel htmlFor={`${formId}-password`}>
                                {t('password')}
                            </FieldLabel>
                            <Input
                                aria-invalid={fieldState.invalid}
                                autoComplete="new-password"
                                id={`${formId}-password`}
                                type="password"
                                {...field}
                            />
                            <FieldError errors={[fieldState.error]} />
                        </Field>
                    )}
                />
                <Controller
                    control={form.control}
                    name="role"
                    render={({ field, fieldState }) => (
                        <Field data-invalid={fieldState.invalid}>
                            <FieldLabel htmlFor={`${formId}-role`}>
                                {t('role')}
                            </FieldLabel>
                            <Select
                                onValueChange={field.onChange}
                                value={field.value}
                            >
                                <SelectTrigger
                                    aria-invalid={fieldState.invalid}
                                    id={`${formId}-role`}
                                >
                                    <SelectValue>
                                        {t(`roles.${field.value}`)}
                                    </SelectValue>
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="user">
                                        {t('roles.user')}
                                    </SelectItem>
                                    <SelectItem value="admin">
                                        {t('roles.admin')}
                                    </SelectItem>
                                </SelectContent>
                            </Select>
                            <FieldError errors={[fieldState.error]} />
                        </Field>
                    )}
                />
            </FormDialog>
        </Dialog>
    );
}

async function loadUsers(): Promise<UserRow[]> {
    const { total, users } = await loadUsersFrom(0);
    const pageCount = Math.ceil(total / USERS_PAGE_SIZE);
    const otherPages = await Promise.all(
        Array.from({ length: Math.max(0, pageCount - 1) }, (_, index) =>
            loadUsersFrom((index + 1) * USERS_PAGE_SIZE),
        ),
    );
    return [...users, ...otherPages.flatMap((page) => page.users)];
}

async function loadUsersFrom(offset: number) {
    const { data, error } = await authClient.admin.listUsers({
        query: {
            limit: USERS_PAGE_SIZE,
            offset,
            sortBy: 'email',
            sortDirection: 'asc',
        },
    });
    if (error) throw new UserListError(error.message);
    return data;
}

function RoleBadge({ role }: { role: string }) {
    const t = useTranslations('profile.users.roles');
    const resolved = resolveRole(null, role);
    return <StatusBadge tone={ROLE_TONE[resolved]}>{t(resolved)}</StatusBadge>;
}
