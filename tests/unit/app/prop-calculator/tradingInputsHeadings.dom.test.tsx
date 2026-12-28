import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import TradingInputs from '~/app/[locale]/(dashboard)/profile/prop-calculator/_components/TradingInputs';

import { tradingInputsProperties } from './tradingInputsFixture';

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
});

afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
});

it.each([
    { isInWindow: false, levels: ['H2', 'H3'], place: 'on a page' },
    { isInWindow: true, levels: ['H3', 'H4'], place: 'in a window' },
])('skips no level of heading $place', ({ isInWindow, levels }) => {
    act(() => {
        root.render(
            <TradingInputs
                {...tradingInputsProperties({})}
                isInWindow={isInWindow}
            />,
        );
    });
    expect(
        [...container.querySelectorAll('h1, h2, h3, h4, h5, h6')].map(
            ({ tagName }) => tagName,
        ),
    ).toEqual(levels);
});
