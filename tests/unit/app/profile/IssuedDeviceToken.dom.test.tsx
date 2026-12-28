import {
    MutationCache,
    QueryClient,
    QueryClientProvider,
} from '@tanstack/react-query';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { dialogButton, isDialogOpen } from '~tests/unit/components/formDialog';
import { openLeavablePage } from '~tests/unit/components/leavablePage';
import {
    chooseRowAction,
    closeRowActions,
    isRowActionDisabled,
    openRowActions,
} from '~tests/unit/components/rowActionsMenu';

import { DevicesPanel } from '~/app/[locale]/(dashboard)/profile/_components/sensor-hub/DevicesPanel';
import { NavigationBlockerProvider } from '~/components/NavigationBlocker';
import { discardShownVisit } from '~/components/pageVisit';

const SAVED = 'I’ve saved it';
const TOKEN = 'shdev_only-shown-once';

const harness = vi.hoisted(() => ({
    issue: vi.fn<() => Promise<{ token: string }>>(),
}));

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock('~/trpc/react', () => {
    const list = (key: string, data: unknown) => ({
        pathFilter: () => ({ queryKey: [key] }),
        queryOptions: () => ({
            initialData: data,
            queryFn: () => Promise.resolve(data),
            queryKey: [key],
        }),
    });
    const mutation = (name: string) => ({
        mutationKey: () => [name],
        mutationOptions: (options: object = {}) => ({
            ...options,
            mutationFn: () => Promise.resolve({}),
            mutationKey: [name],
        }),
    });
    const device = {
        created_at: new Date('2026-09-01T00:00:00Z'),
        device_id: 12,
        has_token: false,
        id: 2,
        last_sent_at: null,
        location_id: 7,
        loudness_threshold: 55,
        name: 'Garage board',
        register_interval: 60,
        signal: 'never',
        token_created_at: null,
        token_revoked_at: null,
    };
    return {
        useTRPC: () => ({
            device: {
                create: mutation('create'),
                delete: mutation('delete'),
                issueToken: {
                    mutationOptions: (options: object = {}) => ({
                        ...options,
                        mutationFn: harness.issue,
                    }),
                },
                listAdmin: list('devices', [
                    device,
                    { ...device, device_id: 13, id: 3, name: 'Attic board' },
                ]),
                revokeToken: mutation('revokeToken'),
                update: mutation('update'),
            },
            location: {
                listAdmin: list('locations', [{ id: 7, name: 'Home' }]),
            },
        }),
    };
});

const mounted: { root: null | Root } = { root: null };

beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    harness.issue.mockResolvedValue({ token: TOKEN });
});

afterEach(() => {
    act(() => mounted.root?.unmount());
    mounted.root = null;
    document.body.replaceChildren();
    vi.unstubAllGlobals();
});

async function settle(): Promise<void> {
    await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 20));
    });
}

it('keeps no copy of an issued token once its dialog is closed', async () => {
    const mutations = new MutationCache();
    const client = new QueryClient({
        defaultOptions: { queries: { staleTime: Infinity } },
        mutationCache: mutations,
    });
    const container = document.createElement('div');
    document.body.append(container);
    const root = createRoot(container);
    mounted.root = root;
    act(() =>
        root.render(
            <QueryClientProvider client={client}>
                <DevicesPanel />
            </QueryClientProvider>,
        ),
    );
    chooseRowAction('Garage board', 'Create token');
    await settle();
    expect(document.body.textContent).toContain(TOKEN);
    act(() => dialogButton(SAVED).click());
    await settle();
    expect(isDialogOpen()).toBe(false);
    expect(
        JSON.stringify(mutations.getAll().map(({ state }) => state)),
    ).not.toContain(TOKEN);
});

function isUnloadHeld(): boolean {
    const event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(event);
    return event.defaultPrevented;
}

function openDevices() {
    const client = new QueryClient({
        defaultOptions: { queries: { staleTime: Infinity } },
    });
    return openLeavablePage(
        () => <DevicesPanel />,
        (page) => (
            <QueryClientProvider client={client}>
                <NavigationBlockerProvider>{page}</NavigationBlockerProvider>
            </QueryClientProvider>
        ),
    );
}

it('asks before the page is left from the request until the token is saved', async () => {
    const answer = Promise.withResolvers<{ token: string }>();
    harness.issue.mockReturnValue(answer.promise);
    const page = await openDevices();
    expect(isUnloadHeld()).toBe(false);
    chooseRowAction('Garage board', 'Create token');
    await settle();
    expect(isUnloadHeld()).toBe(true);
    openRowActions('Attic board');
    expect(isRowActionDisabled('Create token')).toBe(true);
    closeRowActions();
    answer.resolve({ token: TOKEN });
    await settle();
    expect(isUnloadHeld()).toBe(true);
    act(() => dialogButton(SAVED).click());
    await settle();
    expect(isUnloadHeld()).toBe(false);
    page.close();
});

it('shows a token that arrived after the page was left', async () => {
    const answer = Promise.withResolvers<{ token: string }>();
    harness.issue.mockReturnValue(answer.promise);
    const page = await openDevices();
    chooseRowAction('Garage board', 'Create token');
    await settle();
    act(() => discardShownVisit());
    await page.leave();
    answer.resolve({ token: TOKEN });
    await settle();
    await page.show();
    expect(document.body.textContent).toContain(TOKEN);
    act(() => dialogButton(SAVED).click());
    page.close();
});

it('forgets a shown token once leaving without it was confirmed', async () => {
    const page = await openDevices();
    chooseRowAction('Garage board', 'Create token');
    await settle();
    act(() => discardShownVisit());
    await page.leave();
    await page.show();
    expect(isDialogOpen()).toBe(false);
    page.close();
});
