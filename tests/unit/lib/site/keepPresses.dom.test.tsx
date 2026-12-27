import { act, type ReactNode, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import {
    afterAll,
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import { NumberStepper } from '~/app/[locale]/(dashboard)/profile/lifting/_components/shared/NumberStepper';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import {
    NavigationMenu,
    NavigationMenuContent,
    NavigationMenuItem,
    NavigationMenuList,
    NavigationMenuTrigger,
} from '~/components/ui/navigation-menu';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/tabs';
import {
    keepPresses,
    MISSING_PART_ID,
    PRESSES_READY,
} from '~/lib/site/keepPresses';

interface BrowserDouble {
    readonly happyDOM: {
        readonly settings: { handleDisabledFileLoadingAsSuccess: boolean };
    };
}

const SCRIPT = 'https://sadra.nl/_next/static/chunk.js';
const OTHER = 'https://sadra.nl/_next/static/other.js';
const PAUSES = [1000, 2000, 4000];

const fetched: string[] = [];
const listened: Parameters<typeof window.addEventListener>[] = [];
const pressed = vi.fn<(id: string) => void>();
let root: null | Root = null;

function press(selector: string): MouseEvent {
    const event = new MouseEvent('click', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'isTrusted', { value: true });
    document.querySelector(selector)?.dispatchEvent(event);
    return event;
}

function failScript(address: string, tellLoader = vi.fn()): void {
    const script = document.createElement('script');
    Object.defineProperty(script, 'src', { value: address });
    script.addEventListener('error', tellLoader);
    document.body.append(script);
    script.dispatchEvent(new Event('error'));
}

function loseForGood(tellLoader = vi.fn()): void {
    for (const pause of PAUSES) {
        failScript(SCRIPT, tellLoader);
        vi.advanceTimersByTime(pause);
    }
    expect(tellLoader).not.toHaveBeenCalled();
    failScript(SCRIPT, tellLoader);
}

const isNoticeShown = () =>
    document.querySelector<HTMLElement>(`#${MISSING_PART_ID}`)?.hidden ===
    false;

const becomeReady = () => document.dispatchEvent(new Event(PRESSES_READY));

beforeEach(() => {
    vi.useFakeTimers();
    pressed.mockReset();
    fetched.length = 0;
    vi.spyOn(document.head, 'append').mockImplementation((...nodes) => {
        for (const node of nodes)
            if (node instanceof HTMLScriptElement) fetched.push(node.src);
    });
    const listen = window.addEventListener.bind(window);
    vi.spyOn(window, 'addEventListener').mockImplementation((...input) => {
        listened.push(input);
        listen(...input);
    });
    document.body.innerHTML =
        '<button type="button" id="menu"></button><button type="button" id="other"></button><a href="#x">link</a>' +
        `<div hidden id="${MISSING_PART_ID}"><button type="button" id="again"></button></div>`;
    for (const button of document.querySelectorAll('button'))
        button.addEventListener('click', () => pressed(button.id));
    keepPresses(PRESSES_READY, MISSING_PART_ID);
});

afterEach(() => {
    becomeReady();
    for (const input of listened.splice(0))
        window.removeEventListener(...input);
    act(() => root?.unmount());
    root = null;
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    document.body.replaceChildren();
});

it('keeps an early press and gives it back once', () => {
    expect(press('#menu').defaultPrevented).toBe(true);
    expect(pressed).not.toHaveBeenCalled();
    becomeReady();
    becomeReady();
    expect(pressed).toHaveBeenCalledExactlyOnceWith('menu');
});

it('gives back only the last press', () => {
    press('#menu');
    press('#other');
    becomeReady();
    expect(pressed).toHaveBeenCalledExactlyOnceWith('other');
});

it('leaves links and later presses alone', () => {
    expect(press('a').defaultPrevented).toBe(false);
    becomeReady();
    press('#menu');
    expect(pressed).toHaveBeenCalledExactlyOnceWith('menu');
});

describe('a page that has all its files and never starts', () => {
    it('says so to a press that waits, and takes it back once it does start', () => {
        press('#menu');
        window.dispatchEvent(new Event('load'));
        vi.advanceTimersByTime(14_900);
        expect(isNoticeShown()).toBe(false);
        vi.advanceTimersByTime(200);
        expect(isNoticeShown()).toBe(true);
        becomeReady();
        expect(isNoticeShown()).toBe(false);
    });

    it('says so to the first press that comes later', () => {
        window.dispatchEvent(new Event('load'));
        vi.advanceTimersByTime(15_100);
        expect(isNoticeShown()).toBe(false);
        press('#menu');
        expect(isNoticeShown()).toBe(true);
    });

    it('says nothing on a page that did start', () => {
        window.dispatchEvent(new Event('load'));
        becomeReady();
        vi.advanceTimersByTime(15_100);
        press('#menu');
        expect(isNoticeShown()).toBe(false);
        expect(pressed).toHaveBeenCalledExactlyOnceWith('menu');
    });
});

describe('a script that gets lost while the page loads', () => {
    it('is asked for again after one and after two more seconds, and holds presses until then', () => {
        failScript(SCRIPT);
        expect(document.querySelectorAll('script')).toHaveLength(0);
        vi.advanceTimersByTime(999);
        expect(fetched).toEqual([]);
        vi.advanceTimersByTime(1);
        expect(fetched).toEqual([SCRIPT]);

        failScript(SCRIPT);
        vi.advanceTimersByTime(1999);
        expect(fetched).toHaveLength(1);
        vi.advanceTimersByTime(1);
        expect(fetched).toEqual([SCRIPT, SCRIPT]);

        expect(press('#menu').defaultPrevented).toBe(true);
        becomeReady();
        expect(pressed).toHaveBeenCalledExactlyOnceWith('menu');
    });

    it('has one plan, however often it is missed meanwhile', () => {
        failScript(SCRIPT);
        failScript(SCRIPT);
        failScript(SCRIPT);
        vi.advanceTimersByTime(20_000);
        expect(fetched).toEqual([SCRIPT]);
    });

    it('is not asked for twice when somebody else already did', () => {
        failScript(SCRIPT);
        const script = document.createElement('script');
        script.type = 'text/plain';
        script.src = SCRIPT;
        document.body.append(script);
        vi.advanceTimersByTime(1000);
        expect(fetched).toEqual([]);
    });

    it('is still asked for when the page becomes ready in between', () => {
        const tellLoader = vi.fn();
        failScript(SCRIPT, tellLoader);
        becomeReady();
        vi.advanceTimersByTime(1000);
        failScript(SCRIPT, tellLoader);
        vi.advanceTimersByTime(2000);
        expect(fetched).toEqual([SCRIPT, SCRIPT]);
        expect(tellLoader).not.toHaveBeenCalled();
    });

    it('is only reported to the loader of the page once nobody asks again', () => {
        const tellLoader = vi.fn();
        loseForGood(tellLoader);
        expect(tellLoader).toHaveBeenCalledTimes(PAUSES.length + 1);
        expect(fetched).toHaveLength(PAUSES.length);
    });
});

describe('a style file', () => {
    const { settings } = (window as unknown as BrowserDouble).happyDOM;

    beforeEach(() => {
        settings.handleDisabledFileLoadingAsSuccess = true;
    });

    afterEach(() => {
        settings.handleDisabledFileLoadingAsSuccess = false;
    });

    function addStyle(rules: object[]): HTMLLinkElement {
        const link = document.createElement('link');
        link.dataset.precedence = 'next';
        link.setAttribute('href', '/_next/static/chunks/page.css');
        document.body.append(link, document.createElement('hr'));
        link.rel = 'stylesheet';
        Object.defineProperty(link, 'sheet', { value: { cssRules: rules } });
        return link;
    }

    it('that did not come is fetched again in its own place', () => {
        const link = addStyle([]);
        link.dispatchEvent(new Event('error'));
        window.dispatchEvent(new Event('load'));
        vi.advanceTimersByTime(999);
        expect(link.isConnected).toBe(true);
        vi.advanceTimersByTime(1);
        expect(link.isConnected).toBe(false);
        const [style, ...others] = document.querySelectorAll(
            'link[rel="stylesheet"]',
        );
        expect(others).toEqual([]);
        expect(style?.nextElementSibling?.tagName).toBe('HR');
        expect(style?.getAttribute('data-precedence')).toBe('next');
    });

    it('that was lost before anybody listened is found when the page has loaded', () => {
        const link = addStyle([]);
        window.dispatchEvent(new Event('load'));
        vi.advanceTimersByTime(1000);
        expect(link.isConnected).toBe(false);
    });

    it('that came stays', () => {
        const link = addStyle([{}]);
        window.dispatchEvent(new Event('load'));
        vi.advanceTimersByTime(20_000);
        expect(link.isConnected).toBe(true);
    });
});

describe('a script that was asked for before anybody listened', () => {
    function pageWith(
        scripts: Readonly<Record<string, object[]>>,
        isForOldBrowsers = false,
    ): void {
        for (const src of Object.keys(scripts)) {
            const script = document.createElement('script');
            script.type = 'text/plain';
            script.toggleAttribute('nomodule', isForOldBrowsers);
            script.src = src;
            document.body.append(script);
        }
        vi.spyOn(performance, 'getEntriesByName').mockImplementation(
            (name) => (scripts[name] ?? []) as never,
        );
        keepPresses(PRESSES_READY, MISSING_PART_ID);
    }

    const left = () =>
        [...document.querySelectorAll('script')].map(({ src }) => src);

    it.each([0, 404, 503])('is fetched again after status %s', (status) => {
        pageWith({
            [OTHER]: [{ responseStatus: 0 }, { responseStatus: 200 }],
            [SCRIPT]: [{ responseStatus: status }],
        });
        vi.advanceTimersByTime(1000);
        expect(fetched).toEqual([SCRIPT]);
        expect(left()).toEqual([OTHER]);
    });

    it('stays when a browser names no status and no size, as Safari does from its cache', () => {
        pageWith({ [SCRIPT]: [{ decodedBodySize: 0 }] });
        window.dispatchEvent(new Event('load'));
        vi.advanceTimersByTime(20_000);
        expect(fetched).toEqual([]);
        expect(left()).toEqual([SCRIPT]);
    });

    it('is fetched again when nothing of it came until the page had loaded', () => {
        pageWith({ [OTHER]: [{}], [SCRIPT]: [] });
        vi.advanceTimersByTime(20_000);
        expect(fetched).toEqual([]);
        window.dispatchEvent(new Event('load'));
        vi.advanceTimersByTime(1000);
        expect(fetched).toEqual([SCRIPT]);
        expect(left()).toEqual([OTHER]);
    });

    it('stays when it is only for old browsers', () => {
        pageWith({ [SCRIPT]: [] }, true);
        window.dispatchEvent(new Event('load'));
        vi.advanceTimersByTime(20_000);
        expect(fetched).toEqual([]);
        expect(left()).toEqual([SCRIPT]);
    });

    it('is fetched again without a word when the page is ready by then', () => {
        pageWith({ [SCRIPT]: [] });
        becomeReady();
        window.dispatchEvent(new Event('load'));
        vi.advanceTimersByTime(1000);
        expect(fetched).toEqual([SCRIPT]);
        for (const _ of PAUSES) {
            failScript(SCRIPT);
            vi.advanceTimersByTime(4000);
        }
        expect(fetched).toHaveLength(PAUSES.length);
        expect(isNoticeShown()).toBe(false);
    });
});

describe('when the code of the page does not come', () => {
    let reload = vi.fn<() => void>();

    beforeEach(() => {
        reload = vi.spyOn(window.location, 'reload').mockReturnValue();
    });

    it('says so once the last try has failed', () => {
        for (const pause of PAUSES) {
            failScript(SCRIPT);
            vi.advanceTimersByTime(pause);
            expect(isNoticeShown()).toBe(false);
        }
        failScript(SCRIPT);
        expect(isNoticeShown()).toBe(true);
    });

    it('goes away with a press beside it, and comes back on a dead button', () => {
        loseForGood();
        press('a');
        expect(isNoticeShown()).toBe(false);
        expect(press('#menu').defaultPrevented).toBe(true);
        expect(isNoticeShown()).toBe(true);
        expect(pressed).not.toHaveBeenCalled();
    });

    it('goes away when the page becomes ready after all', () => {
        loseForGood();
        becomeReady();
        expect(isNoticeShown()).toBe(false);
    });

    it('says nothing on a slow page, however long a press waits', () => {
        press('#menu');
        vi.advanceTimersByTime(60_000);
        expect(isNoticeShown()).toBe(false);
        becomeReady();
        expect(pressed).toHaveBeenCalledExactlyOnceWith('menu');
    });

    it('loads the page again on "Try again"', () => {
        loseForGood();
        press('#again');
        expect(reload).toHaveBeenCalledOnce();
    });

    it('loads the page again on a second press, whatever the browser says', () => {
        vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
        loseForGood();
        press('#again');
        expect(reload).not.toHaveBeenCalled();
        press('#again');
        expect(reload).toHaveBeenCalledOnce();
    });

    it.each([
        ['loads the page again at the first connection', false, 1],
        ['stays when the page became ready meanwhile', true, 0],
    ])('%s', (_name, isReadyMeanwhile, reloads) => {
        const connection = vi.spyOn(navigator, 'onLine', 'get');
        connection.mockReturnValue(false);
        loseForGood();
        press('#again');
        expect(reload).not.toHaveBeenCalled();
        expect(isNoticeShown()).toBe(true);
        if (isReadyMeanwhile) becomeReady();
        connection.mockReturnValue(true);
        window.dispatchEvent(new Event('online'));
        expect(reload).toHaveBeenCalledTimes(reloads);
    });
});

it('gives back the press it already held when a part then fails to load', () => {
    press('#menu');
    loseForGood();
    expect(pressed).not.toHaveBeenCalled();
    becomeReady();
    expect(pressed).toHaveBeenCalledExactlyOnceWith('menu');
});

it('keeps presses when a script of somebody else fails', () => {
    failScript('https://open.spotify.com/embed/iframe-api/v1');
    expect(press('#menu').defaultPrevented).toBe(true);
    becomeReady();
    expect(pressed).toHaveBeenCalledExactlyOnceWith('menu');
});

describe('on a part that gets its code later than the page', () => {
    let hasCode = (_: EventTarget | null) => false;
    const holding = new AbortController();

    beforeEach(() => {
        hasCode = () => false;
        document.addEventListener(
            'pointercancel',
            (event) => {
                if (!hasCode(event.target)) event.stopPropagation();
            },
            { capture: true, signal: holding.signal },
        );
    });

    afterEach(() => {
        hasCode = () => true;
    });

    afterAll(() => holding.abort());

    it.each([
        ['before the page is ready', true],
        ['after the page is ready', false],
    ])('a press %s waits for that part', (_name, isEarly) => {
        if (!isEarly) becomeReady();
        expect(press('#menu').defaultPrevented).toBe(true);
        becomeReady();
        vi.advanceTimersByTime(2000);
        expect(pressed).not.toHaveBeenCalled();

        hasCode = () => true;
        vi.advanceTimersByTime(100);
        expect(pressed).toHaveBeenCalledExactlyOnceWith('menu');

        expect(press('#other').defaultPrevented).toBe(false);
    });

    it('does a press in whole when the code came while the button was down', () => {
        becomeReady();
        const menu = document.querySelector('#menu');
        const down = new PointerEvent('pointerdown', { bubbles: true });
        Object.defineProperty(down, 'isTrusted', { value: true });
        menu?.dispatchEvent(down);
        const opened = vi.fn();
        menu?.addEventListener('pointerdown', opened);
        hasCode = () => true;

        press('#menu');
        expect(opened).toHaveBeenCalledOnce();
        expect(pressed).toHaveBeenCalledExactlyOnceWith('menu');
    });

    it('does nothing after what the person opened meanwhile', () => {
        const other = document.querySelector('#other');
        hasCode = (target) => target === other;
        becomeReady();
        press('#menu');
        press('#other');
        hasCode = () => true;
        vi.advanceTimersByTime(100);
        expect(pressed).toHaveBeenCalledExactlyOnceWith('other');
    });

    it('lets presses through when that part never gets its code', () => {
        press('#menu');
        becomeReady();
        vi.advanceTimersByTime(20_100);
        expect(pressed).not.toHaveBeenCalled();
        expect(isNoticeShown()).toBe(false);

        expect(press('#menu').defaultPrevented).toBe(false);
        expect(pressed).toHaveBeenCalledExactlyOnceWith('menu');
        expect(isNoticeShown()).toBe(false);
    });

    function startWithPart(): void {
        becomeReady();
        failScript(OTHER);
        const script = document.createElement('script');
        script.type = 'text/plain';
        script.src = SCRIPT;
        document.body.append(script);
        keepPresses(PRESSES_READY, MISSING_PART_ID);
        becomeReady();
    }

    it('says so when a press waited for a part whose file is lost for good', () => {
        startWithPart();
        press('#menu');
        loseForGood();
        expect(isNoticeShown()).toBe(false);
        vi.advanceTimersByTime(20_100);
        expect(isNoticeShown()).toBe(true);
        press('a');
        expect(isNoticeShown()).toBe(false);
        press('#menu');
        expect(isNoticeShown()).toBe(true);
    });

    it('leaves a file that was asked for later to its own loader', () => {
        startWithPart();
        press('#menu');
        const tellLoader = vi.fn();
        failScript(OTHER, tellLoader);
        expect(tellLoader).toHaveBeenCalledOnce();
        vi.advanceTimersByTime(20_100);
        expect(fetched).toEqual([]);
        expect(isNoticeShown()).toBe(false);
    });

    it('forgets a press on a button that is gone', () => {
        press('#menu');
        becomeReady();
        document.querySelector('#menu')?.remove();
        hasCode = () => true;
        vi.advanceTimersByTime(100);
        expect(vi.getTimerCount()).toBe(0);
        expect(pressed).not.toHaveBeenCalled();
    });
});

describe('on a button that the page replaces while it is loading', () => {
    function replaceMenu(twins: number): void {
        const menu = document.querySelector('#menu');
        menu?.setAttribute('aria-label', 'Tools');
        press('#menu');
        const drawn = Array.from({ length: twins }, (_, index) => {
            const twin = document.createElement('button');
            twin.type = 'button';
            twin.setAttribute('aria-label', 'Tools');
            twin.addEventListener('click', () => pressed(`twin ${index}`));
            return twin;
        });
        menu?.replaceWith(...drawn);
        becomeReady();
    }

    it('presses the button that came in its place', () => {
        replaceMenu(1);
        expect(pressed).toHaveBeenCalledExactlyOnceWith('twin 0');
    });

    it('presses nothing when it could be more than one', () => {
        replaceMenu(2);
        expect(pressed).not.toHaveBeenCalled();
    });
});

it('forgets a press when the person is on another page by then', () => {
    press('#menu');
    window.history.replaceState(null, '', '/elsewhere');
    becomeReady();
    window.history.replaceState(null, '', '/');
    expect(pressed).not.toHaveBeenCalled();
});

it('presses no other button for one that is gone and had no name', () => {
    press('#menu');
    document.querySelector('#menu')?.remove();
    becomeReady();
    expect(pressed).not.toHaveBeenCalled();
});

it('brings the button into sight before it gives the press back', () => {
    const button = document.querySelector('#menu');
    if (button === null) throw new Error('no button');
    const scroll = vi.fn(() => expect(pressed).not.toHaveBeenCalled());
    button.scrollIntoView = scroll;
    press('#menu');
    becomeReady();
    expect(scroll).toHaveBeenCalledExactlyOnceWith({
        behavior: 'instant',
        block: 'nearest',
    });
    expect(pressed).toHaveBeenCalledOnce();
});

it('never sends a form that is not ready yet', () => {
    const form = document.createElement('form');
    form.method = 'post';
    form.innerHTML = '<button type="submit" id="send"></button>';
    document.body.append(form);
    const sent = vi.fn<(event: Event) => void>();
    form.addEventListener('submit', sent);
    press('#send');
    becomeReady();
    expect(sent).toHaveBeenCalledOnce();
    expect(sent.mock.calls[0]?.[0].defaultPrevented).toBe(true);
});

async function pressEarly(page: ReactNode, selector: string): Promise<void> {
    vi.useRealTimers();
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    act(() => root?.render(page));
    press(selector);
    await act(async () => {
        becomeReady();
        await new Promise((resolve) => setTimeout(resolve, 0));
    });
}

function ExampleMenu({ defaultOpen }: { readonly defaultOpen: boolean }) {
    return (
        <DropdownMenu defaultOpen={defaultOpen} modal={false}>
            <DropdownMenuTrigger data-example="menu">Menu</DropdownMenuTrigger>
            <DropdownMenuContent>
                <DropdownMenuItem>Item</DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

it.each([
    ['opens a menu', false],
    ['leaves a menu open that already is', true],
])('%s', async (_name, defaultOpen) => {
    await pressEarly(
        <ExampleMenu defaultOpen={defaultOpen} />,
        '[data-example="menu"]',
    );
    expect(document.querySelectorAll('[role="menuitem"]')).toHaveLength(1);
});

it.each([
    ['opens a menu of the main bar', ''],
    ['leaves a menu of the main bar open that already is', 'tools'],
])('%s, whose button has no type', async (_name, defaultValue) => {
    await pressEarly(
        <NavigationMenu defaultValue={defaultValue}>
            <NavigationMenuList>
                <NavigationMenuItem value="tools">
                    <NavigationMenuTrigger data-example="tools">
                        Tools
                    </NavigationMenuTrigger>
                    <NavigationMenuContent>Pages</NavigationMenuContent>
                </NavigationMenuItem>
            </NavigationMenuList>
        </NavigationMenu>,
        '[data-example="tools"]',
    );
    const trigger = document.querySelector('[data-example="tools"]');
    expect(trigger?.hasAttribute('type')).toBe(false);
    expect(trigger?.getAttribute('aria-expanded')).toBe('true');
});

it('changes the tab', async () => {
    await pressEarly(
        <Tabs activationMode="manual" defaultValue="first">
            <TabsList>
                <TabsTrigger value="first">First</TabsTrigger>
                <TabsTrigger data-example="tab" value="second">
                    Second
                </TabsTrigger>
            </TabsList>
            <TabsContent value="first">One</TabsContent>
            <TabsContent value="second">Two</TabsContent>
        </Tabs>,
        '[data-example="tab"]',
    );
    expect(
        document.querySelector('[role="tabpanel"]:not([hidden])')?.textContent,
    ).toBe('Two');
});

function ExampleStepper() {
    const [value, setValue] = useState('10');
    return (
        <NumberStepper
            id="weight"
            label="Weight"
            onChange={setValue}
            step={2.5}
            value={value}
        />
    );
}

it('steps a number once', async () => {
    await pressEarly(<ExampleStepper />, '[aria-label="Increase Weight"]');
    expect(document.querySelector('input')?.value).toBe('12.5');
});
