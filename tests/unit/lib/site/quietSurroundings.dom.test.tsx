import { afterEach, expect, it } from 'vitest';

import { quietSurroundings } from '~/lib/site/quietSurroundings';

afterEach(() => {
    document.body.replaceChildren();
});

function inertIds(): string[] {
    return [...document.querySelectorAll('[inert]')].map(({ id }) => id);
}

it('quiets the page around the parts that stay, and gives it back', () => {
    document.body.innerHTML = `
        <header id="header">
            <a href="#x" id="home">Home</a>
            <div id="end"><button id="toggle">Close</button></div>
        </header>
        <main id="page"><button id="covered">Send</button></main>
        <section id="already" inert></section>
        <section aria-live="polite" id="messages"></section>
        <div id="layer"><div id="menu"><button id="row">Row</button></div></div>
    `;
    const kept = ['#menu', '#toggle'].flatMap((selector) => [
        ...document.querySelectorAll(selector),
    ]);
    const giveBack = quietSurroundings(kept);
    expect(inertIds()).toEqual(['home', 'page', 'already']);
    giveBack();
    expect(inertIds()).toEqual(['already']);
});
