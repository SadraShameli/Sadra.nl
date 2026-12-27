import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { clickButton, unmountAll } from '~tests/unit/app/auth/authScreen';
import {
    type LeavablePage,
    openLeavablePage,
} from '~tests/unit/components/leavablePage';

import { useIsOpenHere, useOpenedPart } from '~/components/openedPart';

function FrameMenu() {
    const menu = useOpenedPart();
    const isOpen = useIsOpenHere(menu, '/');
    return (
        <>
            <button onClick={() => menu.setIsOpen(true)} type="button">
                Open
            </button>
            {isOpen && <p>Menu</p>}
        </>
    );
}

let page: LeavablePage;

beforeEach(async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    page = await openLeavablePage(() => <FrameMenu />);
});

afterEach(async () => {
    page.close();
    await unmountAll();
    vi.unstubAllGlobals();
});

it('is closed when the whole frame was left and comes back', async () => {
    await clickButton(/^Open$/u);
    expect(document.querySelector('p')).not.toBeNull();
    await page.leave();
    await page.show();
    expect(document.querySelector('p')).toBeNull();
    await clickButton(/^Open$/u);
    expect(document.querySelector('p')).not.toBeNull();
});
