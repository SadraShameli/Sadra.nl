import { act, Activity } from 'react';
import { createRoot } from 'react-dom/client';
import { useController, useForm, useFormState } from 'react-hook-form';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useOnLeave } from '~/components/useOnLeave';
import { useTypedFieldChecks } from '~/components/useTypedFieldChecks';

import {
    inputNamed,
    render,
    settle,
    typeInto,
    unmountAll,
} from '~tests/unit/app/auth/authScreen';

const MISSING = 'Enter your name.';

async function leaveField(): Promise<void> {
    await act(async () => {
        inputNamed('name').dispatchEvent(
            new FocusEvent('focusout', { bubbles: true }),
        );
        await settle();
    });
}

function NameForm() {
    const form = useForm({ defaultValues: { name: '' } });
    const { errors } = useFormState({ control: form.control });
    return (
        <form {...useTypedFieldChecks(form)}>
            <input
                {...form.register('name', {
                    validate: (name) => name.length > 2 || MISSING,
                })}
            />
            <p>{errors.name?.message}</p>
        </form>
    );
}

function shownError(): null | string | undefined {
    return document.querySelector('p')?.textContent;
}

beforeEach(async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    await render(<NameForm />);
});

afterEach(async () => {
    await unmountAll();
    vi.unstubAllGlobals();
});

describe('checks of the fields a visitor typed in', () => {
    it('says nothing about a field that is only passed', async () => {
        await leaveField();
        expect(shownError()).toBe('');
    });

    it('checks a field on leaving it after typing and clears the error while it is repaired', async () => {
        await typeInto('name', 'Jo');
        expect(shownError()).toBe('');
        await leaveField();
        expect(shownError()).toBe(MISSING);
        await typeInto('name', 'John');
        expect(shownError()).toBe('');
    });
});

function FilledForm() {
    const form = useForm({ defaultValues: { name: '' } });
    const { name } = form.watch();
    const checks = useTypedFieldChecks(form);
    return (
        <form
            {...checks}
            ref={(element) => {
                const field = element?.querySelector('input');
                if (field && name === '') field.value = 'Nora';
                checks.ref.current = element;
            }}
        >
            <input name="name" />
            <p>{name}</p>
        </form>
    );
}

it('takes over what was typed before the code arrived', async () => {
    await unmountAll();
    await render(<FilledForm />);
    expect(shownError()).toBe('Nora');
});

function PasswordForm() {
    const form = useForm({ defaultValues: { name: '' } });
    const { field, fieldState } = useController({
        control: form.control,
        name: 'name',
        rules: { required: MISSING },
    });
    useOnLeave(() => form.reset());
    return (
        <form {...useTypedFieldChecks(form)}>
            <input {...field} />
            <p>{fieldState.error?.message ?? field.value}</p>
        </form>
    );
}

it('leaves a field empty that was emptied when the page was left', async () => {
    await unmountAll();
    const container = document.createElement('div');
    document.body.append(container);
    const root = createRoot(container);
    const show = (mode: 'hidden' | 'visible') =>
        act(async () => {
            root.render(
                <Activity mode={mode}>
                    <PasswordForm />
                </Activity>,
            );
            await settle();
        });
    await show('visible');
    await typeInto('name', 'secret');
    expect(shownError()).toBe('secret');
    await show('hidden');
    await show('visible');
    await leaveField();
    expect(shownError()).toBe('');
    act(() => root.unmount());
    container.remove();
});
