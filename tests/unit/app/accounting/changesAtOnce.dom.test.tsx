import type { QueryClient } from '@tanstack/react-query';
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    chooseRowAction,
    confirmRowAction,
} from '~tests/unit/components/rowActionsMenu';
import { lateWindows } from '~tests/unit/lateWindows';

import { ConnectionsManager } from '~/app/[locale]/(dashboard)/profile/accounting/_components/ConnectionsManager';
import type { RuleOrderDialog } from '~/app/[locale]/(dashboard)/profile/accounting/_components/RuleOrderDialog';
import { RulesManager } from '~/app/[locale]/(dashboard)/profile/accounting/_components/RulesManager';
import { createQueryClient } from '~/trpc/query-client';

import { AnsweringTrpc } from './AnsweringTrpc';

type OrderProperties = Parameters<typeof RuleOrderDialog>[0];

const BOOKS = '00000000-0000-4000-8000-0000000000b1';
const OTHER_BOOKS = '00000000-0000-4000-8000-0000000000b2';

const harness = vi.hoisted(() => ({
    saveOrder: undefined as OrderProperties['onSave'] | undefined,
    toast: { error: vi.fn(), success: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: harness.toast }));
vi.mock(
    '~/app/[locale]/(dashboard)/profile/accounting/_components/RuleOrderDialog',
    () => ({
        RuleOrderDialog: ({ onSave }: OrderProperties) => {
            harness.saveOrder = onSave;
            return null;
        },
    }),
);

function connection(id: string, label: string, isActive: boolean) {
    return {
        createdAt: new Date('2026-10-01T09:00:00Z'),
        id,
        isActive,
        kind: 'eboekhouden',
        label,
        lastUsedAt: null,
        meta: {},
    };
}

function rule(id: string) {
    return {
        currency: null,
        dateFrom: null,
        dateTo: null,
        direction: 'OUT',
        display: id,
        id,
        ledger: { id: '1', label: 'Office' },
        match: id,
        matchType: 'contains',
        maxAmount: null,
        minAmount: null,
        patternProblem: null,
        sortOrder: 0,
        taxCode: 'GEEN',
    };
}

async function settle(): Promise<void> {
    await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 20));
    });
}

describe('changes in our own accounting settings', () => {
    let changes: PromiseWithResolvers<unknown>[];
    let client: QueryClient;
    let connections: ReturnType<typeof connection>[];
    let container: HTMLDivElement;
    let root: Root;
    let rules: ReturnType<typeof rule>[];

    const answer = (path: string) => {
        switch (path) {
            case 'accounting.credentials.list': {
                return connections;
            }
            case 'accounting.credentials.setActive':
            case 'accounting.rules.delete':
            case 'accounting.rules.reorder': {
                const change = Promise.withResolvers<unknown>();
                changes.push(change);
                return change.promise;
            }
            case 'accounting.rules.list': {
                return rules;
            }
            default: {
                return [];
            }
        }
    };

    beforeEach(() => {
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        changes = [];
        client = createQueryClient();
        connections = [
            connection(BOOKS, 'Main', true),
            connection(OTHER_BOOKS, 'Second', false),
        ];
        rules = ['amazon', 'bol', 'coolblue'].map(rule);
        container = document.createElement('div');
        document.body.append(container);
        root = createRoot(container);
    });

    afterEach(() => {
        act(() => root.unmount());
        document.body.replaceChildren();
        vi.clearAllMocks();
        vi.unstubAllGlobals();
    });

    async function open(view: ReactNode): Promise<void> {
        act(() => {
            root.render(
                <AnsweringTrpc answer={answer} client={client}>
                    {view}
                </AnsweringTrpc>,
            );
        });
        await lateWindows();
        await settle();
    }

    async function finish(index: number, error?: Error): Promise<void> {
        if (error === undefined) changes[index]?.resolve({ ok: true });
        else changes[index]?.reject(error);
        await settle();
    }

    async function remove(match: string): Promise<void> {
        chooseRowAction(match, 'Delete');
        confirmRowAction('Delete');
        await settle();
    }

    async function order(ids: string[]): Promise<void> {
        const button = [...container.querySelectorAll('button')].find(
            ({ textContent }) => textContent.includes('Change order'),
        );
        act(() => button?.click());
        await lateWindows();
        act(() => harness.saveOrder?.(ids));
        await settle();
    }

    function shownRules(): string[] {
        return [...container.querySelectorAll(':scope tbody th')].map(
            ({ textContent }) => textContent,
        );
    }

    function activeConnection(): string | undefined {
        return [...container.querySelectorAll('li')].find(
            ({ textContent }) => !textContent.includes('Inactive'),
        )?.textContent;
    }

    it('takes a rule away at once, and two rules whose answers cross', async () => {
        await open(<RulesManager />);
        await remove('amazon');
        await remove('bol');
        expect(shownRules()).toEqual(['coolblue']);
        rules = rules.filter(({ id }) => id !== 'amazon');
        await finish(0);
        expect(shownRules()).toEqual(['coolblue']);
        rules = rules.filter(({ id }) => id !== 'bol');
        await finish(1);
        expect(shownRules()).toEqual(['coolblue']);
        expect(harness.toast.error).not.toHaveBeenCalled();
    });

    it('puts a rule back in its place and says why when the server refuses', async () => {
        await open(<RulesManager />);
        await remove('bol');
        expect(shownRules()).toEqual(['amazon', 'coolblue']);
        await finish(0, new Error('Refused.'));
        expect(shownRules()).toEqual(['amazon', 'bol', 'coolblue']);
        expect(harness.toast.error).toHaveBeenCalledOnce();
    });

    it('shows the last of two orders at once and sends the second after the first', async () => {
        await open(<RulesManager />);
        await order(['bol', 'amazon', 'coolblue']);
        expect(shownRules()).toEqual(['bol', 'amazon', 'coolblue']);
        await order(['coolblue', 'bol', 'amazon']);
        expect(shownRules()).toEqual(['coolblue', 'bol', 'amazon']);
        expect(changes).toHaveLength(1);
        await finish(0);
        expect(changes).toHaveLength(2);
        expect(shownRules()).toEqual(['coolblue', 'bol', 'amazon']);
        await finish(1, new Error('Refused.'));
        expect(shownRules()).toEqual(['amazon', 'bol', 'coolblue']);
        expect(harness.toast.error).toHaveBeenCalledOnce();
    });

    it('marks a connection active at once and gives the mark back when that is refused', async () => {
        await open(<ConnectionsManager />);
        expect(activeConnection()).toContain('Main');
        chooseRowAction('Second', 'Set active');
        await settle();
        expect(activeConnection()).toContain('Second');
        expect(harness.toast.success).not.toHaveBeenCalled();
        await finish(0, new Error('Refused.'));
        expect(activeConnection()).toContain('Main');
        expect(harness.toast.error).toHaveBeenCalledOnce();
    });
});
