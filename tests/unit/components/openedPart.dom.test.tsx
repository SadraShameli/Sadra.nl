import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { clickButton, unmountAll } from '~tests/unit/app/auth/authScreen';
import {
    type LeavablePage,
    openLeavablePage,
} from '~tests/unit/components/leavablePage';

import { useIsOpenHere, useOpenedPart } from '~/components/openedPart';
import { arriveAt, pageLeave } from '~/components/pageLeave';

const HERE = '/';
const NEXT = '/contact';

function FrameMenu({ pathname = HERE }: { readonly pathname?: string }) {
    const menu = useOpenedPart();
    const isOpen = useIsOpenHere(menu, pathname);
    return (
        <>
            <button onClick={() => menu.setIsOpen(true)} type="button">
                Open
            </button>
            {isOpen && <p>Menu</p>}
        </>
    );
}

const shown = { pathname: HERE };
const isOpen = () => document.querySelector('p') !== null;
let page: LeavablePage;

async function arrive(pathname: string): Promise<void> {
    shown.pathname = pathname;
    await page.show();
    act(() => arriveAt(pathname));
}

beforeEach(async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    shown.pathname = HERE;
    arriveAt(HERE);
    page = await openLeavablePage(() => (
        <FrameMenu pathname={shown.pathname} />
    ));
});

afterEach(async () => {
    page.close();
    await unmountAll();
    window.history.replaceState(null, '', HERE);
    arriveAt(HERE);
    vi.unstubAllGlobals();
});

it('is closed when the whole frame was left and comes back', async () => {
    await clickButton(/^Open$/u);
    expect(isOpen()).toBe(true);
    await page.leave();
    await page.show();
    expect(isOpen()).toBe(false);
    await clickButton(/^Open$/u);
    expect(isOpen()).toBe(true);
});

it.each([
    ['by a press on a link', true],
    ['by Back', false],
])(
    'stays open when it was opened while the next page was on its way %s',
    async (_name, isByLink) => {
        if (isByLink) pageLeave.set(true);
        else window.history.replaceState(null, '', NEXT);
        await clickButton(/^Open$/u);
        expect(isOpen()).toBe(true);
        window.history.replaceState(null, '', NEXT);
        await arrive(NEXT);
        expect(isOpen()).toBe(true);
        window.history.replaceState(null, '', HERE);
        await arrive(HERE);
        expect(isOpen()).toBe(false);
    },
);

it('closes when it was opened before the next page was asked for', async () => {
    await clickButton(/^Open$/u);
    pageLeave.set(true);
    expect(isOpen()).toBe(true);
    window.history.replaceState(null, '', NEXT);
    await arrive(NEXT);
    expect(isOpen()).toBe(false);
});

it('belongs to its page again when the next one never came', async () => {
    pageLeave.set(true);
    await clickButton(/^Open$/u);
    act(() => pageLeave.set(false));
    expect(isOpen()).toBe(true);
    window.history.replaceState(null, '', NEXT);
    await arrive(NEXT);
    expect(isOpen()).toBe(false);
});
