import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';

import { MissingPartNotice } from '~/components/MissingPartNotice';
import { MISSING_PART_ID } from '~/lib/site/keepPresses';

it('stands hidden in the page with its sentence and one button', async () => {
    document.body.innerHTML = renderToStaticMarkup(await MissingPartNotice());
    const notice = document.querySelector<HTMLElement>(`#${MISSING_PART_ID}`);
    expect(notice?.hidden).toBe(true);
    expect(notice?.getAttribute('role')).toBe('alert');
    expect(notice?.textContent).toBe(
        'Part of this page did not load, so some buttons do not work yet.Try again',
    );
    expect(notice?.querySelectorAll('button')).toHaveLength(1);
    document.body.replaceChildren();
});
