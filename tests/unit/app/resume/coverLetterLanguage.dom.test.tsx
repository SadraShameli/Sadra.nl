import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { settle } from '~tests/unit/app/auth/authScreen';
import { isDialogOpen, submitDialog } from '~tests/unit/components/formDialog';
import {
    type LeavablePage,
    openLeavablePage,
} from '~tests/unit/components/leavablePage';
import { chooseRowAction } from '~tests/unit/components/rowActionsMenu';

import { CoverLetters } from '~/app/[locale]/(dashboard)/profile/resume/_components/CoverLetters';
import { plainRichTextDocument } from '~/lib/schemas/richText';

const harness = vi.hoisted(() => ({
    addLanguage: vi.fn<() => Promise<unknown>>(),
    letters: [] as unknown[],
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock('~/trpc/react', () => {
    const mutation = (
        name: string,
        mutationFn: () => Promise<unknown> = () => Promise.resolve([]),
    ) => ({
        mutationKey: () => [name],
        mutationOptions: (options: object = {}) => ({
            ...options,
            mutationFn,
            mutationKey: [name],
        }),
    });
    return {
        useTRPC: () => ({
            resume: {
                coverLetters: {
                    addLanguage: mutation('addLanguage', harness.addLanguage),
                    create: mutation('create'),
                    delete: mutation('delete'),
                    deleteLanguage: mutation('deleteLanguage'),
                    duplicate: mutation('duplicate'),
                    list: {
                        pathFilter: () => ({ queryKey: ['letters'] }),
                        queryOptions: () => ({
                            initialData: harness.letters,
                            queryFn: () => Promise.resolve(harness.letters),
                            queryKey: ['letters'],
                        }),
                    },
                    update: mutation('update'),
                },
            },
        }),
    };
});

const LETTER = {
    body: plainRichTextDocument('Hello'),
    company: 'Acme',
    id: 'letter',
    locale: 'en',
    title: 'Backend role',
};

let answer: PromiseWithResolvers<unknown>;
let page: LeavablePage;

async function receiveLetter(): Promise<void> {
    await act(async () => {
        answer.resolve({ ...LETTER, id: 'dutch', locale: 'nl' });
        await settle();
    });
}

beforeEach(async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    harness.letters = [{ id: 'group', versions: [LETTER] }];
    answer = Promise.withResolvers();
    harness.addLanguage.mockReturnValue(answer.promise);
    const client = new QueryClient();
    page = await openLeavablePage(
        () => <CoverLetters resumeName="sadra" />,
        (shown) => (
            <QueryClientProvider client={client}>{shown}</QueryClientProvider>
        ),
    );
    chooseRowAction('Backend role', 'Add language');
    await submitDialog('Add language', settle);
    expect(harness.addLanguage).toHaveBeenCalledOnce();
    expect(isDialogOpen()).toBe(false);
});

afterEach(() => {
    page.close();
    vi.clearAllMocks();
    vi.unstubAllGlobals();
});

it('opens the letter in its new language', async () => {
    await receiveLetter();
    expect(isDialogOpen()).toBe(true);
});

it('opens no window when the page was left before the answer', async () => {
    await page.leave();
    await receiveLetter();
    await page.show();
    expect(isDialogOpen()).toBe(false);
});
