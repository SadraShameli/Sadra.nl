'use client';

import { useQueryClient } from '@tanstack/react-query';
import { type ComponentProps, useId, useState, useTransition } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { ProfileFormFooter } from '~/app/[locale]/(dashboard)/profile/_components/ProfileFormFooter';
import { USERS_QUERY_KEY } from '~/app/[locale]/(dashboard)/profile/_components/userList';
import { FormPasswordField } from '~/components/FormFields';
import { useBlockNavigationWhile } from '~/components/NavigationBlocker';
import { PanelSubheading } from '~/components/PanelSubheading';
import { useIsPagePending } from '~/components/PendingPage';
import { ToolPanel } from '~/components/ToolPanel';
import { Button } from '~/components/ui/button';
import {
    Field,
    FieldDescription,
    FieldError,
    FieldLabel,
    FieldRow,
} from '~/components/ui/field';
import { Input } from '~/components/ui/input';
import { SkeletonText } from '~/components/ui/skeleton';
import { useOnLeave } from '~/components/useOnLeave';
import { accountNameFor } from '~/lib/auth/accountName';
import { authClient } from '~/lib/auth/client';
import { useAuthErrorText } from '~/lib/auth/useAuthErrorText';
import { useRouter } from '~/lib/i18n/navigation';
import type { MessageKey } from '~/lib/i18n/Translator';
import { useMailLinkPath } from '~/lib/i18n/useMailLinkPath';
import { useText } from '~/lib/i18n/useText';
import {
    type UpdateAccountInput,
    updateAccountInputSchema,
} from '~/lib/schemas/auth';
import { routes } from '~/lib/site/routes';
import { zodResolver } from '~/lib/zodResolver';
import { useTRPC } from '~/trpc/react';

const EMPTY_PASSWORDS = { confirm: '', current: '', password: '' } as const;
const PASSWORD_FIELDS = ['confirm', 'current', 'password'] as const;

interface AccountChange {
    readonly isChanged: boolean;
    readonly part: AccountPart;
    readonly run: (data: UpdateAccountInput) => Promise<null | string>;
}

type AccountPart = MessageKey<'profile.account.parts'>;

const ACCOUNT_ROW_CLASS = 'max-w-xs md:max-w-[41rem]';

export function AccountDetailsForm({
    currentName,
    email,
    hasPassword,
}: {
    readonly currentName: string;
    readonly email: null | string;
    readonly hasPassword: boolean;
}) {
    const { format, t } = useText('profile.account');
    const authErrorText = useAuthErrorText();
    const mailLinkPath = useMailLinkPath();
    const router = useRouter();
    const api = useTRPC();
    const queryClient = useQueryClient();
    const formId = useId();
    const [pending, startTransition] = useTransition();
    const [saved, setSaved] = useState({
        email: email ?? '',
        name: currentName.trim(),
    });
    const form = useForm<UpdateAccountInput>({
        defaultValues: {
            ...EMPTY_PASSWORDS,
            email: email ?? '',
            name: accountNameFor({ email: email ?? '', name: currentName }),
        },
        mode: 'onTouched',
        resolver: zodResolver(updateAccountInputSchema),
    });

    useBlockNavigationWhile(form.formState.isDirty);
    const forgetPasswords = () => {
        for (const field of PASSWORD_FIELDS) {
            form.resetField(field, { defaultValue: '' });
        }
    };
    useOnLeave(forgetPasswords);
    const savePassword = async (data: UpdateAccountInput) => {
        const { error } = await authClient.changePassword({
            currentPassword: data.current,
            newPassword: data.password,
            revokeOtherSessions: true,
        });
        if (error) return authErrorText(error, t('passwordFailed'));
        forgetPasswords();
        void queryClient.invalidateQueries(api.user.sessions.list.pathFilter());
        return null;
    };

    const saveName = async ({ name }: UpdateAccountInput) => {
        const { error } = await authClient.updateUser({ name });
        if (error) return authErrorText(error, t('nameFailed'));
        setSaved((current) => ({ ...current, name }));
        void queryClient.invalidateQueries({ queryKey: USERS_QUERY_KEY });
        form.resetField('name', { defaultValue: name });
        return null;
    };

    const requestEmail = async ({ email: newEmail }: UpdateAccountInput) => {
        if (newEmail.toLowerCase() === email?.toLowerCase()) {
            return t('emailUnchanged');
        }
        const { error } = await authClient.changeEmail({
            callbackURL: mailLinkPath(routes.profile.account),
            newEmail,
        });
        if (error) return authErrorText(error, t('emailFailed'));
        setSaved((current) => ({ ...current, email: newEmail }));
        form.resetField('email', { defaultValue: newEmail });
        toast.info(t('approvalSent'));
        return null;
    };

    const save = (data: UpdateAccountInput) => {
        const candidates: readonly AccountChange[] = [
            {
                isChanged: data.password !== '',
                part: 'password',
                run: savePassword,
            },
            {
                isChanged: data.name !== saved.name,
                part: 'name',
                run: saveName,
            },
            {
                isChanged: data.email !== saved.email,
                part: 'email',
                run: requestEmail,
            },
        ];
        const changes = candidates.filter(({ isChanged }) => isChanged);
        if (changes.length === 0) {
            toast.info(t('noChanges'));
            return;
        }
        startTransition(async () => {
            const done: AccountPart[] = [];
            for (const { part, run } of changes) {
                const failure = await run(data);
                if (failure !== null) {
                    if (done.length === 0) {
                        toast.error(failure);
                        return;
                    }
                    const parts = done.map((saved) => t(`parts.${saved}`));
                    toast.error(failure, {
                        description: t('partlySaved', {
                            count: done.length,
                            parts: format.conjunctionList(parts),
                        }),
                    });
                    const { data: session } = await authClient.getSession();
                    if (session !== null) router.refresh();
                    return;
                }
                done.push(part);
            }
            toast.success(t('saved'));
            form.reset({ ...data, ...EMPTY_PASSWORDS });
            router.refresh();
        });
    };

    const sendSetPasswordEmail = () => {
        if (!email) return;
        startTransition(async () => {
            const result = await authClient.requestPasswordReset({
                email,
                redirectTo: mailLinkPath(routes.auth.resetPassword),
            });
            if (result.error) {
                toast.error(
                    authErrorText(result.error, t('setPasswordFailed')),
                );
                return;
            }
            toast.success(t('setPasswordSent'));
        });
    };

    return (
        <form
            className="app-profile__account-form min-w-0"
            method="post"
            noValidate
            onSubmit={form.handleSubmit(save)}
        >
            <ToolPanel
                className="gap-4"
                contentClassName="gap-4"
                description={t('emailHint')}
                title={t('profile')}
            >
                <FieldRow className={ACCOUNT_ROW_CLASS}>
                    <Controller
                        control={form.control}
                        name="name"
                        render={({ field, fieldState }) => (
                            <Field data-invalid={fieldState.invalid}>
                                <FieldLabel htmlFor={`${formId}-name`}>
                                    {t('displayName')}
                                </FieldLabel>
                                <AccountInput
                                    aria-invalid={fieldState.invalid}
                                    autoComplete="name"
                                    id={`${formId}-name`}
                                    placeholder={t('displayNamePlaceholder')}
                                    {...field}
                                />
                                <FieldError errors={[fieldState.error]} />
                            </Field>
                        )}
                    />
                    <Controller
                        control={form.control}
                        name="email"
                        render={({ field, fieldState }) => (
                            <Field data-invalid={fieldState.invalid}>
                                <FieldLabel htmlFor={`${formId}-email`}>
                                    {t('email')}
                                </FieldLabel>
                                <AccountInput
                                    aria-invalid={fieldState.invalid}
                                    autoComplete="email"
                                    id={`${formId}-email`}
                                    placeholder={t('emailPlaceholder')}
                                    type="email"
                                    {...field}
                                />
                                <FieldError errors={[fieldState.error]} />
                            </Field>
                        )}
                    />
                </FieldRow>
                <div className="flex flex-col gap-4 border-t border-line pt-4">
                    <div>
                        <PanelSubheading>{t('password')}</PanelSubheading>
                        {hasPassword && (
                            <p className="m-0 mt-1.5 text-sm text-ink-muted">
                                {t('passwordHint')}
                            </p>
                        )}
                    </div>
                    {hasPassword ? (
                        <div className="flex flex-col gap-4">
                            <FieldRow className={ACCOUNT_ROW_CLASS}>
                                <FormPasswordField
                                    autoComplete="current-password"
                                    control={form.control}
                                    label={t('currentPassword')}
                                    name="current"
                                />
                            </FieldRow>
                            <FieldRow className={ACCOUNT_ROW_CLASS}>
                                <FormPasswordField
                                    autoComplete="new-password"
                                    control={form.control}
                                    label={t('newPassword')}
                                    name="password"
                                />
                                <FormPasswordField
                                    autoComplete="new-password"
                                    control={form.control}
                                    label={t('confirmPassword')}
                                    name="confirm"
                                />
                            </FieldRow>
                        </div>
                    ) : (
                        <FieldDescription>
                            {email ? (
                                <>
                                    {t('noPassword')}{' '}
                                    <Button
                                        className="h-auto p-0 align-baseline"
                                        disabled={pending}
                                        onClick={sendSetPasswordEmail}
                                        type="button"
                                        variant="link"
                                    >
                                        {t('setPassword')}
                                    </Button>
                                </>
                            ) : (
                                t('addEmailFirst')
                            )}
                        </FieldDescription>
                    )}
                </div>
                <div className="border-t border-line pt-4">
                    <ProfileFormFooter
                        isDirty={form.formState.isDirty}
                        isPending={pending}
                        onCancel={() => form.reset()}
                    />
                </div>
            </ToolPanel>
        </form>
    );
}

function AccountInput({ placeholder, ...properties }: ComponentProps<'input'>) {
    const isPending = useIsPagePending();
    return (
        <div className="relative">
            <Input
                {...properties}
                placeholder={isPending ? undefined : placeholder}
            />
            {isPending && (
                <span className="absolute inset-y-0 left-3 flex items-center">
                    <SkeletonText className="w-32" />
                </span>
            )}
        </div>
    );
}
