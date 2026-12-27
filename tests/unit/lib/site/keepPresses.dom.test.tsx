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
import { keepPresses, PRESSES_READY } from '~/lib/site/keepPresses';

const SCRIPT = 'https://sadra.nl/_next/static/chunk.js';
const OTHER = 'https://sadra.nl/_next/static/other.js';

const fetched: string[] = [];
const pressed = vi.fn<(id: string) => void>();
let root: null | Root = null;

function press(selector: string): MouseEvent {
    const event = new MouseEvent('click', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'isTrusted', { value: true });
    document.querySelector(selector)?.dispatchEvent(event);
    return event;
}

function failScript(address: string): void {
    const script = document.createElement('script');
    Object.defineProperty(script, 'src', { value: address });
    document.body.append(script);
    script.dispatchEvent(new Event('error'));
}

const becomeReady = () => document.dispatchEvent(new Event(PRESSES_READY));

beforeEach(() => {
    pressed.mockReset();
    fetched.length = 0;
    vi.spyOn(document.head, 'append').mockImplementation((...nodes) => {
        for (const node of nodes)
            if (node instanceof HTMLScriptElement) fetched.push(node.src);
    });
    document.body.innerHTML =
        '<button type="button" id="menu"></button><button type="button" id="other"></button><a href="#x">link</a>';
    for (const button of document.querySelectorAll('button'))
        button.addEventListener('click', () => pressed(button.id));
    keepPresses(PRESSES_READY);
});

afterEach(() => {
    becomeReady();
    failScript('https://sadra.nl/_next/static/stop.js');
    act(() => root?.unmount());
    root = null;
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

it('fetches a lost script once more and keeps presses until then', () => {
    failScript(SCRIPT);
    expect(fetched).toEqual([SCRIPT]);
    expect(document.querySelectorAll('script')).toHaveLength(0);
    expect(press('#menu').defaultPrevented).toBe(true);
    becomeReady();
    expect(pressed).toHaveBeenCalledExactlyOnceWith('menu');
});

describe('a script that was asked for before anybody listened', () => {
    function pageWith(scripts: Readonly<Record<string, object[]>>): void {
        for (const src of Object.keys(scripts)) {
            const script = document.createElement('script');
            script.type = 'text/plain';
            script.src = src;
            document.body.append(script);
        }
        vi.spyOn(performance, 'getEntriesByName').mockImplementation(
            (name) => (scripts[name] ?? []) as never,
        );
        keepPresses(PRESSES_READY);
    }

    const left = () =>
        [...document.querySelectorAll('script')].map(({ src }) => src);

    it.each([0, 404, 503])('is fetched again after status %s', (status) => {
        pageWith({
            [OTHER]: [{ responseStatus: 200 }],
            [SCRIPT]: [{ responseStatus: status }],
        });
        expect(fetched).toEqual([SCRIPT]);
        expect(left()).toEqual([OTHER]);
    });

    it('stays when a browser names no status and no size, as Safari does from its cache', () => {
        pageWith({ [SCRIPT]: [{ decodedBodySize: 0 }] });
        window.dispatchEvent(new Event('load'));
        expect(fetched).toEqual([]);
        expect(left()).toEqual([SCRIPT]);
    });

    it('is fetched again when nothing of it came until the page had loaded', () => {
        pageWith({ [OTHER]: [{}], [SCRIPT]: [] });
        expect(fetched).toEqual([]);
        window.dispatchEvent(new Event('load'));
        expect(fetched).toEqual([SCRIPT]);
        expect(left()).toEqual([OTHER]);
    });

    it('stays when the page became ready without a record of it', () => {
        pageWith({ [SCRIPT]: [] });
        becomeReady();
        window.dispatchEvent(new Event('load'));
        expect(fetched).toEqual([]);
        expect(left()).toEqual([SCRIPT]);
    });
});

it('lets presses through when the code of the page cannot load', () => {
    failScript(SCRIPT);
    failScript(SCRIPT);
    expect(fetched).toEqual([SCRIPT]);
    press('#menu');
    expect(pressed).toHaveBeenCalledExactlyOnceWith('menu');
});

it('gives back the press it already held when a part then fails to load', () => {
    press('#menu');
    failScript(SCRIPT);
    failScript(SCRIPT);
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
        vi.useFakeTimers();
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
        vi.useRealTimers();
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

        expect(press('#menu').defaultPrevented).toBe(false);
        expect(pressed).toHaveBeenCalledExactlyOnceWith('menu');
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
