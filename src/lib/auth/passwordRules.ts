import { PASSWORD_LENGTH } from '~/lib/auth/passwordLength';
import { errorText } from '~/lib/i18n/ErrorText';

export enum PasswordRuleName {
    Digit = 'digit',
    Length = 'length',
    Lowercase = 'lowercase',
    Uppercase = 'uppercase',
}

interface PasswordRule {
    readonly error: string;
    readonly isMet: (password: string) => boolean;
    readonly name: PasswordRuleName;
}

export const PASSWORD_RULES: readonly PasswordRule[] = [
    {
        error: errorText('auth.passwordTooShort', { min: PASSWORD_LENGTH.min }),
        isMet: (password) => password.length >= PASSWORD_LENGTH.min,
        name: PasswordRuleName.Length,
    },
    {
        error: errorText('auth.passwordLowercase'),
        isMet: (password) => /[a-z]/.test(password),
        name: PasswordRuleName.Lowercase,
    },
    {
        error: errorText('auth.passwordUppercase'),
        isMet: (password) => /[A-Z]/.test(password),
        name: PasswordRuleName.Uppercase,
    },
    {
        error: errorText('auth.passwordDigit'),
        isMet: (password) => /\d/.test(password),
        name: PasswordRuleName.Digit,
    },
];

const EASY_TO_GUESS_BELOW = 2;

export async function isHardToGuess(password: string): Promise<boolean> {
    const { default: zxcvbn } = await import('zxcvbn');
    return (
        zxcvbn(password.slice(0, PASSWORD_LENGTH.max)).score >=
        EASY_TO_GUESS_BELOW
    );
}

const LISTED_PASSWORD_ERRORS: ReadonlySet<string> = new Set(
    PASSWORD_RULES.map(({ error }) => error),
);

export function isListedPasswordError(error: string): boolean {
    return LISTED_PASSWORD_ERRORS.has(error);
}
