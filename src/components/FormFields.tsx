'use client';

import type {
    Control,
    FieldPath,
    FieldPathByValue,
    FieldPathValue,
    FieldValues,
} from 'react-hook-form';

import { type FieldTexts, FormControlField } from '~/components/FormTextFields';
import { NumberInput } from '~/components/TypedNumberInput';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '~/components/ui/select';

export {
    FormControlField,
    FormPasswordField,
    FormTextField,
} from '~/components/FormTextFields';

export interface FormSelectOption<TValue> {
    readonly label: string;
    readonly value: TValue;
}

export function FormNumberField<
    TFieldValues extends FieldValues,
    TTransformedValues,
>({
    control,
    isDisabled = false,
    isInteger = false,
    label,
    name,
    onValueChange,
    placeholder,
    scale = 1,
    ...texts
}: FieldTexts & {
    control: Control<TFieldValues, unknown, TTransformedValues>;
    isDisabled?: boolean;
    isInteger?: boolean;
    label: string;
    name: FieldPathByValue<TFieldValues, null | number | undefined>;
    onValueChange?: (value: number) => void;
    placeholder?: string | undefined;
    scale?: number;
}) {
    return (
        <FormControlField
            control={control}
            isDisabled={isDisabled}
            label={label}
            name={name}
            {...texts}
        >
            {({ describedBy: describedById, field, id, isInvalid }) => (
                <NumberInput
                    aria-describedby={describedById}
                    aria-invalid={isInvalid}
                    disabled={isDisabled}
                    id={id}
                    inputMode={isInteger ? 'numeric' : 'decimal'}
                    name={field.name}
                    onBlur={field.onBlur}
                    onChange={(value) => {
                        field.onChange(value);
                        onValueChange?.(value);
                    }}
                    placeholder={placeholder}
                    ref={field.ref}
                    scale={scale}
                    value={typeof field.value === 'number' ? field.value : NaN}
                />
            )}
        </FormControlField>
    );
}

export function FormSelectField<
    TFieldValues extends FieldValues,
    TName extends FieldPath<TFieldValues>,
    TTransformedValues,
>({
    control,
    isDisabled = false,
    keyOf,
    label,
    name,
    onValueChange,
    options,
    placeholder,
    ...texts
}: FieldTexts & {
    control: Control<TFieldValues, unknown, TTransformedValues>;
    isDisabled?: boolean;
    keyOf: (value: FieldPathValue<TFieldValues, TName>) => string;
    label: string;
    name: TName;
    onValueChange?: (value: FieldPathValue<TFieldValues, TName>) => void;
    options: readonly FormSelectOption<FieldPathValue<TFieldValues, TName>>[];
    placeholder?: string;
}) {
    return (
        <FormControlField
            control={control}
            isDisabled={isDisabled}
            label={label}
            name={name}
            {...texts}
        >
            {({ describedBy: describedById, field, id, isInvalid }) => (
                <Select
                    disabled={isDisabled}
                    onValueChange={(key) => {
                        const option = options.find(
                            (candidate) => keyOf(candidate.value) === key,
                        );
                        if (option === undefined) return;
                        field.onChange(option.value);
                        onValueChange?.(option.value);
                    }}
                    value={keyOf(field.value)}
                >
                    <SelectTrigger
                        aria-describedby={describedById}
                        aria-invalid={isInvalid}
                        id={id}
                        onBlur={field.onBlur}
                        ref={field.ref}
                    >
                        <SelectValue placeholder={placeholder}>
                            <bdi>
                                {
                                    options.find(
                                        (candidate) =>
                                            keyOf(candidate.value) ===
                                            keyOf(field.value),
                                    )?.label
                                }
                            </bdi>
                        </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                        {options.map((option) => (
                            <SelectItem
                                key={keyOf(option.value)}
                                value={keyOf(option.value)}
                            >
                                {option.label}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            )}
        </FormControlField>
    );
}
