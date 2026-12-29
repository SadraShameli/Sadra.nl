'use client';

import { useTranslations } from 'next-intl';
import { useForm, useWatch } from 'react-hook-form';

import { AuthCard } from '~/app/[locale]/(auth)/_components/AuthCard';
import { AuthLink } from '~/app/[locale]/(auth)/_components/AuthLink';
import { withCurrentCallbackUrl } from '~/app/[locale]/(auth)/_components/callbackLinks';
import { OAuthButtons } from '~/app/[locale]/(auth)/_components/OAuthButtons';
import type { OAuthProvider } from '~/app/[locale]/(auth)/_components/OAuthProvider';
import { OrDivider } from '~/app/[locale]/(auth)/_components/OrDivider';
import { PasswordRules } from '~/app/[locale]/(auth)/_components/PasswordRules';
import { savePendingEmail } from '~/app/[locale]/(auth)/_components/pendingEmailStore';
import { SubmitButton } from '~/app/[locale]/(auth)/_components/SubmitButton';
import { useAuthAttempt } from '~/app/[locale]/(auth)/_components/useAuthAttempt';
import { useConfirmRecheck } from '~/app/[locale]/(auth)/_components/useConfirmRecheck';
import { useCaptcha } from '~/components/captcha/useCaptcha';
import { FormPasswordField, FormTextField } from '~/components/FormTextFields';
import { ObjectCardNotice } from '~/components/ObjectCardNotice';
import { MemberCard } from '~/components/objects';
import { useOnLeave } from '~/components/useOnLeave';
import { useTypedFieldChecks } from '~/components/useTypedFieldChecks';
import { askAuth } from '~/lib/auth/askAuth';
import { EmailLink } from '~/lib/auth/EmailLink';
import { isListedPasswordError } from '~/lib/auth/passwordRules';
import { useAuthErrorText } from '~/lib/auth/useAuthErrorText';
import { CaptchaAction, withCaptcha } from '~/lib/captcha/captcha';
import { Link, useRouter } from '~/lib/i18n/navigation';
import { useMailLinkPath } from '~/lib/i18n/useMailLinkPath';
import { lazyResolver } from '~/lib/lazyResolver';
import type { SignupInput } from '~/lib/schemas/auth';
import { currentCallbackUrl } from '~/lib/site/privateRoutes';
import { routes } from '~/lib/site/routes';

const signupResolver = lazyResolver<SignupInput>(async () => {
    const resolvers = await import('~/lib/schemas/visitorFormResolvers');
    return resolvers.signupResolver;
});

export function SignupForm({
    providers,
}: {
    readonly providers: readonly OAuthProvider[];
}) {
    const t = useTranslations('auth');
    const differ = useTranslations('errors.auth')('passwordsDiffer');
    const authErrorText = useAuthErrorText();
    const mailLinkPath = useMailLinkPath();
    const router = useRouter();
    const attempt = useAuthAttempt();
    const captcha = useCaptcha(CaptchaAction.SignUp);
    const form = useForm<SignupInput>({
        defaultValues: { confirm: '', email: '', name: '', password: '' },
        resolver: signupResolver,
    });
    const { control } = form;
    const [name, password] = useWatch({
        control,
        name: ['name', 'password'],
    });
    useConfirmRecheck(password, () => {
        if (form.getFieldState('confirm').invalid) void form.trigger('confirm');
    });
    const typedFieldChecks = useTypedFieldChecks(form);
    useOnLeave(() => {
        form.resetField('password');
        form.resetField('confirm');
        attempt.reset();
    });

    const signUp = (data: SignupInput) =>
        attempt.run(async () => {
            if (data.password !== data.confirm) return differ;
            const token = captcha.take();
            if (token === null) {
                attempt.refuse(null);
                return null;
            }
            const { error } = await askAuth((client) =>
                client.signUp.email({
                    callbackURL: mailLinkPath(currentCallbackUrl()),
                    email: data.email,
                    name: data.name,
                    password: data.password,
                    ...withCaptcha(token),
                }),
            );
            if (error) return authErrorText(error, t('signup.failed'));
            savePendingEmail({
                email: data.email,
                link: EmailLink.Verification,
                sentAt: Date.now(),
            });
            router.push(
                withCurrentCallbackUrl(routes.auth.verifyRequest, {
                    link: EmailLink.Verification,
                }),
            );
            return null;
        });

    return (
        <AuthCard
            footer={
                <>
                    {t.rich('signup.haveAccount', {
                        link: (chunks) => (
                            <AuthLink href={routes.auth.login}>
                                {chunks}
                            </AuthLink>
                        ),
                    })}
                </>
            }
            heading="signup"
            object={<MemberCard name={name} refusals={attempt.refusals} />}
            refusals={attempt.refusals}
        >
            <form
                className="app-auth__form"
                method="post"
                noValidate
                onSubmit={form.handleSubmit(signUp, () => attempt.refuse(null))}
                {...typedFieldChecks}
            >
                <FormTextField
                    autoComplete="name"
                    control={control}
                    label={t('fields.name')}
                    name="name"
                    placeholder={t('fields.namePlaceholder')}
                />
                <FormTextField
                    autoComplete="email"
                    control={control}
                    label={t('fields.email')}
                    name="email"
                    placeholder={t('fields.emailPlaceholder')}
                    type="email"
                />
                <FormPasswordField
                    autoComplete="new-password"
                    control={control}
                    label={t('fields.password')}
                    name="password"
                    requirements={{
                        covers: isListedPasswordError,
                        list: <PasswordRules password={password} />,
                    }}
                />
                <FormPasswordField
                    autoComplete="new-password"
                    control={control}
                    label={t('fields.confirmPassword')}
                    name="confirm"
                />
                {captcha.widget}
                <ObjectCardNotice>{attempt.failure}</ObjectCardNotice>
                <SubmitButton
                    isPending={attempt.isPending}
                    label={t('signup.submit')}
                    pendingLabel={t('signup.submitting')}
                />
                <p className="app-auth__terms">
                    {t.rich('signup.terms', {
                        privacy: (chunks) => (
                            <Link href={routes.legal.privacy}>{chunks}</Link>
                        ),
                        terms: (chunks) => (
                            <Link href={routes.legal.terms}>{chunks}</Link>
                        ),
                    })}
                </p>
            </form>
            {providers.length === 0 ? null : (
                <>
                    <OrDivider />
                    <OAuthButtons
                        onFailure={attempt.refuse}
                        onStart={attempt.reset}
                        providers={providers}
                    />
                </>
            )}
        </AuthCard>
    );
}
