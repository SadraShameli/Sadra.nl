import { expect, it } from 'vitest';
import { z } from 'zod';

import { plainIssueText } from '~/lib/plainIssueText';
import { zodResolver } from '~/lib/zodResolver';

it('gives every form in the browser the words of the site', async () => {
    expect(z.config().localeError).toBe(plainIssueText);
    const resolve = zodResolver(z.object({ email: z.email() }));
    const { errors } = await resolve({ email: 'nobody' }, undefined, {
        fields: {},
        shouldUseNativeValidation: false,
    });
    expect(errors.email?.message).toContain('validation.enterEmail');
});
