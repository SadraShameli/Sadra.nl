'use client';

import { useTranslations } from 'next-intl';
import { useForm, type UseFormReturn, useWatch } from 'react-hook-form';

import type { ForgotPasswordInput } from '~/lib/schemas/auth';

import { FormTextField } from '~/components/FormTextFields';
import { ObjectCardNotice } from '~/components/ObjectCardNotice';
import { useOnLeave } from '~/components/useOnLeave';
import { useTypedFieldChecks } from '~/components/useTypedFieldChecks';
import { lazyResolver } from '~/lib/lazyResolver';

import type { PendingLink } from './pendingEmail';

import { SubmitButton } from './SubmitButton';
import { type AuthAttempt, useAuthAttempt } from './useAuthAttempt';
import { useSendEmailLink } from './useSendEmailLink';

const forgotPasswordResolver = lazyResolver<ForgotPasswordInput>(async () => {
    const resolvers = await import('~/lib/schemas/visitorFormResolvers');
    return resolvers.forgotPasswordResolver;
});

export interface EmailRequest {
    readonly attempt: AuthAttempt;
    readonly email: string;
    readonly form: UseFormReturn<ForgotPasswordInput>;
    readonly send: (input: ForgotPasswordInput) => void;
}

export function EmailRequestForm({
    label,
    pendingLabel,
    request: { attempt, form, send },
}: {
    readonly label: string;
    readonly pendingLabel: string;
    readonly request: EmailRequest;
}) {
    const t = useTranslations('auth.fields');
    const typedFieldChecks = useTypedFieldChecks(form);
    return (
        <form
            className="app-auth__form"
            method="post"
            noValidate
            onSubmit={form.handleSubmit(send, () => attempt.refuse(null))}
            {...typedFieldChecks}
        >
            <FormTextField
                autoComplete="email"
                control={form.control}
                label={t('email')}
                name="email"
                placeholder={t('emailPlaceholder')}
                type="email"
            />
            <ObjectCardNotice>{attempt.failure}</ObjectCardNotice>
            <SubmitButton
                isPending={attempt.isPending}
                label={label}
                pendingLabel={pendingLabel}
            />
        </form>
    );
}

export function useEmailRequest(
    link: PendingLink,
    onSent?: () => void,
): EmailRequest {
    const attempt = useAuthAttempt();
    const sendEmailLink = useSendEmailLink();
    const form = useForm<ForgotPasswordInput>({
        defaultValues: { email: '' },
        resolver: forgotPasswordResolver,
    });
    const email = useWatch({ control: form.control, name: 'email' });
    useOnLeave(attempt.reset);
    return {
        attempt,
        email,
        form,
        send: (input) =>
            attempt.run(async () => {
                const failure = await sendEmailLink(link, input.email);
                if (failure === null) onSent?.();
                return failure;
            }),
    };
}
