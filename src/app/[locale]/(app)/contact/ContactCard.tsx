'use client';

import { useEffect, useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';

import type { ContactInput } from '~/lib/schemas/contact';

import { ObjectCard, ObjectCardSize } from '~/components/ObjectCard';
import { Letter, LetterState } from '~/components/objects';
import { Button } from '~/components/ui/button';
import { useOnLeave } from '~/components/useOnLeave';
import { useText } from '~/lib/i18n/useText';
import { lazyResolver } from '~/lib/lazyResolver';

import { ContactForm } from './ContactForm';
import { useSendMessage } from './useSendMessage';

enum ContactStep {
    Rewriting = 'rewriting',
    Sent = 'sent',
    Writing = 'writing',
}

const contactResolver = lazyResolver<ContactInput>(async () => {
    const resolvers = await import('~/lib/schemas/visitorFormResolvers');
    return resolvers.contactResolver;
});

export function ContactCard() {
    const { t, writeError } = useText('site.contact');
    const title = useRef<HTMLHeadingElement>(null);
    const [step, setStep] = useState(ContactStep.Writing);
    const [refusals, setRefusals] = useState(0);
    const form = useForm<ContactInput>({
        defaultValues: { email: '', honeypot: '', message: '', name: '' },
        resolver: contactResolver,
    });
    const message = useWatch({ control: form.control, name: 'message' });
    const refuse = () => setRefusals((count) => count + 1);
    const { failure, forgetFailure, isPending, send } = useSendMessage({
        onRefused: refuse,
        onSent: () => setStep(ContactStep.Sent),
    });
    const isSent = step === ContactStep.Sent;
    const heading = isSent ? 'sentHeading' : 'heading';

    useEffect(() => {
        if (isSent) title.current?.focus();
    }, [isSent]);

    const startOver = (next: ContactStep) => {
        form.reset({ ...form.getValues(), message: '' });
        forgetFailure();
        setStep(next);
    };
    useOnLeave(() => {
        if (isSent) startOver(ContactStep.Writing);
        else forgetFailure();
    });

    return (
        <ObjectCard
            heading={{
                before: t(`${heading}.before`),
                emphasis: t(`${heading}.emphasis`),
            }}
            lead={t(isSent ? 'sent' : 'lead')}
            object={
                <Letter
                    message={message}
                    refusals={refusals}
                    state={isSent ? LetterState.Sealed : LetterState.Open}
                />
            }
            size={ObjectCardSize.Slim}
            titleReference={title}
        >
            {isSent ? (
                <Button
                    className="object-card__rise"
                    onClick={() => startOver(ContactStep.Rewriting)}
                    type="button"
                    variant="outline"
                >
                    {t('writeAnother')}
                </Button>
            ) : (
                <ContactForm
                    failure={failure === null ? null : writeError(failure)}
                    form={form}
                    isPending={isPending}
                    onRefuse={refuse}
                    onSend={send}
                    startsAtMessage={step === ContactStep.Rewriting}
                />
            )}
        </ObjectCard>
    );
}
