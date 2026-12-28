import { config } from 'zod';

import { plainIssueText } from '~/lib/plainIssueText';

if (typeof window !== 'undefined') config({ localeError: plainIssueText });
