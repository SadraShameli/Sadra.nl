import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import type { CvInput } from '~/lib/schemas/resume';

import { CvEditor } from '~/app/[locale]/(dashboard)/profile/resume/_components/cvEditor/CvEditor';
import { FreshVisit } from '~/components/FreshVisit';
import { NavigationBlockerProvider } from '~/components/NavigationBlocker';
import { Locale } from '~/lib/i18n/Locale';
import { defaultCvSections } from '~/lib/resume';
import { plainRichTextDocument } from '~/lib/schemas/richText';

import { submitForm } from '~tests/unit/app/auth/authScreen';
import { typeInto } from '~tests/unit/components/formDialog';
import {
    type LeavablePage,
    openLeavablePage,
} from '~tests/unit/components/leavablePage';

interface SavedCv extends CvInput {
    readonly id: string;
}

interface SaveOptions {
    readonly onSuccess: (cv: SavedCv) => Promise<void> | void;
}

const router = vi.hoisted(() => ({
    push: vi.fn(),
    refresh: vi.fn(),
    replace: vi.fn(),
}));

vi.mock('sonner', () => ({
    toast: { dismiss: vi.fn(), error: vi.fn(), success: vi.fn() },
}));
vi.mock('next/navigation', () => ({ useRouter: () => router }));
vi.mock('~/trpc/react', async () => {
    const { trpcDoubleReact } = await import('~tests/stubs/trpcDouble');
    const saving = {
        mutation: ({ onSuccess }: SaveOptions) => ({
            isPending: false,
            mutate: async (values: CvInput, shown?: SaveOptions) => {
                const cv = { ...values, id: 'cv' };
                await onSuccess(cv);
                await shown?.onSuccess(cv);
            },
        }),
    };
    return trpcDoubleReact({
        procedures: {
            queryClient: () => ({}),
            resume: { cvs: { create: saving, update: saving } },
        },
    });
});

const START = 'General';
const TYPED = 'Backend';

const INITIAL: CvInput = {
    document: {
        headline: 'Developer',
        sections: defaultCvSections(Locale.English),
        summary: plainRichTextDocument('Builds tools.'),
    },
    locale: Locale.English,
    title: START,
};

let page: LeavablePage;

async function openEditor(cvId: null | string): Promise<void> {
    page = await openLeavablePage(
        () => (
            <FreshVisit>
                <CvEditor cvId={cvId} initial={INITIAL} languageOptions={[]} />
            </FreshVisit>
        ),
        (shown) => (
            <NavigationBlockerProvider>{shown}</NavigationBlockerProvider>
        ),
    );
    typeInto(titleField(), TYPED);
}

function titleField(): HTMLInputElement {
    const field = [...document.querySelectorAll('input')].find(({ value }) =>
        [START, TYPED].includes(value),
    );
    if (field === undefined) throw new TypeError('no title field');
    return field;
}

beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.clearAllMocks();
});

afterEach(() => {
    page.close();
    vi.unstubAllGlobals();
});

it('keeps an unfinished CV when the page is shown again', async () => {
    await openEditor(null);
    await page.leave();
    await page.show();
    expect(titleField().value).toBe(TYPED);
});

it('starts empty again once the CV was made', async () => {
    await openEditor(null);
    await submitForm();
    expect(router.replace).toHaveBeenCalledOnce();
    await page.leave();
    await page.show();
    expect(titleField().value).toBe(START);
});

it('loads the page again after saving a CV, so a rebuilt form is not older', async () => {
    await openEditor('cv');
    await submitForm();
    expect(router.refresh).toHaveBeenCalledOnce();
    expect(titleField().value).toBe(TYPED);
});
