import type {
    FieldPath,
    FieldPathValue,
    FieldValues,
    UseFormReturn,
} from 'react-hook-form';

import { type RefObject, type SyntheticEvent, useEffect, useRef } from 'react';

interface TypedFieldChecks {
    readonly onBlur: (event: SyntheticEvent<HTMLFormElement>) => void;
    readonly onChange: (event: SyntheticEvent<HTMLFormElement>) => void;
    readonly ref: RefObject<HTMLFormElement | null>;
}

export function useTypedFieldChecks<
    TFieldValues extends FieldValues,
    TTransformedValues,
>({
    getFieldState,
    getValues,
    setValue,
    trigger,
}: UseFormReturn<TFieldValues, unknown, TTransformedValues>): TypedFieldChecks {
    const form = useRef<HTMLFormElement>(null);
    const hasTakenOver = useRef(false);
    const typed = useRef(new Set<FieldPath<TFieldValues>>());
    useEffect(() => {
        if (hasTakenOver.current) return;
        hasTakenOver.current = true;
        for (const field of form.current?.elements ?? []) {
            if (!isTextField(field) || field.value === '') continue;
            const name = nameIn(getValues(), field.name);
            if (name === undefined || getValues(name) !== '') continue;
            setValue(
                name,
                field.value as FieldPathValue<TFieldValues, typeof name>,
                { shouldDirty: true },
            );
            typed.current.add(name);
        }
    }, [getValues, setValue]);
    useEffect(() => {
        const names = typed.current;
        return () => {
            names.clear();
        };
    }, []);
    const fieldOf = ({ target }: SyntheticEvent<HTMLFormElement>) =>
        isTextField(target) ? nameIn(getValues(), target.name) : undefined;
    return {
        onBlur: (event) => {
            const name = fieldOf(event);
            if (name !== undefined && typed.current.delete(name))
                void trigger(name);
        },
        onChange: (event) => {
            const name = fieldOf(event);
            if (name === undefined) return;
            typed.current.add(name);
            if (getFieldState(name).invalid) void trigger(name);
        },
        ref: form,
    };
}

function isTextField(
    target: EventTarget,
): target is HTMLInputElement | HTMLTextAreaElement {
    return (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement
    );
}

function nameIn<TFieldValues extends FieldValues>(
    values: TFieldValues,
    wanted: string,
): FieldPath<TFieldValues> | undefined {
    return Object.keys(values).find(
        (name): name is FieldPath<TFieldValues> => name === wanted,
    );
}
