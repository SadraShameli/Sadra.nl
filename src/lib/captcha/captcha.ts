import { EmailLink } from '~/lib/auth/EmailLink';

export enum CaptchaAction {
    Contact = 'contact',
    EmailLink = 'email-link',
    PasswordReset = 'password-reset',
    SignIn = 'sign-in',
    SignUp = 'sign-up',
    VerificationEmail = 'verification-email',
}

export const CAPTCHA_ACTION_OF_LINK = {
    [EmailLink.PasswordReset]: CaptchaAction.PasswordReset,
    [EmailLink.SignIn]: CaptchaAction.EmailLink,
    [EmailLink.Verification]: CaptchaAction.VerificationEmail,
} as const;

export const CAPTCHA_HEADER = 'x-captcha-response';
export const TURNSTILE_ORIGIN = 'https://challenges.cloudflare.com';

// Without keys there is no token, and the request goes out as it always did.
export function withCaptcha(token: string) {
    return token === ''
        ? {}
        : { fetchOptions: { headers: { [CAPTCHA_HEADER]: token } } };
}
