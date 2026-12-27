import { zodResolver } from '@hookform/resolvers/zod';
import { config } from 'zod';

import { plainIssueText } from '~/lib/plainIssueText';
import {
    emailCodeInputSchema,
    forgotPasswordInputSchema,
    loginInputSchema,
    resetPasswordInputSchema,
    signupInputSchema,
} from '~/lib/schemas/auth';
import { contactInputSchema } from '~/lib/schemas/contact';

config({ localeError: plainIssueText });

export const contactResolver = zodResolver(contactInputSchema);

export const emailCodeResolver = zodResolver(emailCodeInputSchema);

export const forgotPasswordResolver = zodResolver(forgotPasswordInputSchema);

export const loginResolver = zodResolver(loginInputSchema);

export const resetPasswordResolver = zodResolver(resetPasswordInputSchema);

export const signupResolver = zodResolver(signupInputSchema);
