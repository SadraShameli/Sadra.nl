import '~/lib/zodResolver';

import { expect, it } from 'vitest';
import { z } from 'zod';

import { plainIssueText } from '~/lib/plainIssueText';

it('leaves the words of the server alone, which its answers are read by', () => {
    expect(z.email().safeParse('nobody').error?.issues[0]?.message).toMatch(
        /^Invalid/u,
    );
    expect(z.config().localeError).not.toBe(plainIssueText);
});
