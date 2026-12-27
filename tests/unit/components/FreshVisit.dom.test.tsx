import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { FreshVisit, useEndVisit } from '~/components/FreshVisit';
import { discardShownVisit } from '~/components/pageVisit';

import {
    clickButton,
    inputNamed,
    typeInto,
    unmountAll,
} from '~tests/unit/app/auth/authScreen';
import {
    type LeavablePage,
    openLeavablePage,
} from '~tests/unit/components/leavablePage';

const visit = vi.hoisted(() => ({ id: 'first' }));

vi.mock('next/navigation', () => ({
    useRouter: () => ({ bfcacheId: visit.id }),
}));

const UNFINISHED = 'Half an account';

function Draft() {
    const [text, setText] = useState('');
    const endVisit = useEndVisit();
    return (
        <>
            <input
                name="draft"
                onChange={({ target }) => setText(target.value)}
                value={text}
            />
            <button onClick={endVisit} type="button">
                Save
            </button>
        </>
    );
}

describe('a page with a new form', () => {
    let page: LeavablePage;

    beforeEach(async () => {
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        visit.id = 'first';
        page = await openLeavablePage(() => (
            <FreshVisit>
                <Draft />
            </FreshVisit>
        ));
        await typeInto('draft', UNFINISHED);
    });

    afterEach(async () => {
        page.close();
        await unmountAll();
        vi.unstubAllGlobals();
    });

    it('still has the unfinished text after Back', async () => {
        await page.leave();
        await page.show();
        expect(inputNamed('draft').value).toBe(UNFINISHED);
    });

    it('starts empty on a new visit', async () => {
        await page.leave();
        visit.id = 'second';
        await page.show();
        expect(inputNamed('draft').value).toBe('');
    });

    it('is empty after Back when the text was discarded', async () => {
        discardShownVisit();
        await page.leave();
        await page.show();
        expect(inputNamed('draft').value).toBe('');
    });

    it('is empty after Back when the text was saved', async () => {
        await clickButton(/^Save$/u);
        expect(inputNamed('draft').value).toBe(UNFINISHED);
        await page.leave();
        await page.show();
        expect(inputNamed('draft').value).toBe('');
    });

    it('keeps its text when another page is discarded', async () => {
        await page.leave();
        discardShownVisit();
        await page.show();
        expect(inputNamed('draft').value).toBe(UNFINISHED);
    });
});
