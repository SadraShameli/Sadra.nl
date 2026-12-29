'use client';

import { Send } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect } from 'react';
import { type UseFormReturn, useFormState } from 'react-hook-form';

import { useCaptcha } from '~/components/captcha/useCaptcha';
import { FormControlField, FormTextField } from '~/components/FormTextFields';
import { useBlockNavigationWhile } from '~/components/NavigationBlocker';
import { ObjectCardNotice } from '~/components/ObjectCardNotice';
import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import { Spinner } from '~/components/ui/spinner';
import { Textarea } from '~/components/ui/textarea';
import { useOnDiscard } from '~/components/useOnDiscard';
import { useTypedFieldChecks } from '~/components/useTypedFieldChecks';
import { CaptchaAction } from '~/lib/captcha/captcha';
import type { ContactInput } from '~/lib/schemas/contact';

import { preloadMessageForm } from './useSendMessage';

export function ContactForm({
    failure,
    form,
    isPending,
    onRefuse,
    onSend,
    startsAtMessage,
}: {
    readonly failure: null | string;
    readonly form: UseFormReturn<ContactInput>;
    readonly isPending: boolean;
    readonly onRefuse: () => void;
    readonly onSend: (input: ContactInput) => void;
    readonly startsAtMessage: boolean;
}) {
    const t = useTranslations('site.contact');
    const { control, handleSubmit, register, reset, setFocus } = form;
    const { isDirty } = useFormState({ control });
    useBlockNavigationWhile(isDirty);
    useOnDiscard(() => reset());
    const typedFieldChecks = useTypedFieldChecks(form);
    const captcha = useCaptcha(CaptchaAction.Contact);

    useEffect(() => {
        if (startsAtMessage) setFocus('message');
    }, [setFocus, startsAtMessage]);

    const submit = handleSubmit((input) => {
        if (isPending) return;
        const token = captcha.take();
        if (token === null) onRefuse();
        else onSend(token === '' ? input : { ...input, captcha: token });
    }, onRefuse);

    return (
        <form
            className="contact-form"
            method="post"
            noValidate
            onFocus={() => void preloadMessageForm()}
            onSubmit={submit}
            {...typedFieldChecks}
        >
            <div className="contact-form__sender object-card__rise">
                <FormTextField
                    autoComplete="name"
                    control={control}
                    label={t('name')}
                    name="name"
                    placeholder={t('namePlaceholder')}
                />
                <FormTextField
                    autoComplete="email"
                    control={control}
                    label={t('email')}
                    name="email"
                    placeholder={t('emailPlaceholder')}
                    type="email"
                />
            </div>
            <div className="object-card__rise">
                <FormControlField
                    control={control}
                    label={t('message')}
                    name="message"
                >
                    {({ describedBy, field, id, isInvalid }) => (
                        <Textarea
                            aria-describedby={describedBy}
                            aria-invalid={isInvalid}
                            autoComplete="off"
                            id={id}
                            placeholder={t('messagePlaceholder')}
                            {...field}
                        />
                    )}
                </FormControlField>
            </div>
            <div
                aria-hidden="true"
                className="pointer-events-none absolute -left-2499.75 size-0 overflow-hidden"
            >
                <Label>
                    {t('leaveEmpty')}
                    <Input
                        autoComplete="off"
                        tabIndex={-1}
                        type="text"
                        {...register('honeypot')}
                    />
                </Label>
            </div>
            {captcha.widget}
            <ObjectCardNotice>{failure}</ObjectCardNotice>
            <Button
                aria-disabled={isPending}
                className="object-card__rise"
                type="submit"
            >
                {isPending ? <Spinner aria-hidden /> : <Send aria-hidden />}
                {t(isPending ? 'sending' : 'send')}
            </Button>
        </form>
    );
}
