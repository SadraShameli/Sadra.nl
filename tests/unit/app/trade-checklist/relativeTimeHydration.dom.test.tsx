import { act, type ReactNode } from 'react';
import { hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { withEnglishMessages } from '~tests/stubs/withMessages';

import { HistoryPanel } from '~/app/[locale]/(dashboard)/profile/trade-checklist/_components/HistoryPanel';
import { JournalView } from '~/app/[locale]/(dashboard)/profile/trade-checklist/_components/JournalView';

import { assessment, journalEntry } from './assessmentFixture';
import { withTrades } from './withTrades';

vi.mock('~/lib/trading/actions', () => ({}));
vi.mock('next/navigation', () => ({
    useRouter: () => ({ replace: vi.fn() }),
    useSearchParams: () => new URLSearchParams(),
}));

const CREATED_AT = new Date('2026-10-18T07:58:00Z');

const SERVER_NOW = new Date('2026-10-18T15:58:00Z');

const CLIENT_NOW = new Date('2026-10-18T16:58:00Z');

const ROW = assessment({ createdAt: CREATED_AT });

describe('relative assessment times', () => {
    let container: HTMLDivElement;
    let root: null | Root = null;

    function hydrateAnHourLater(element: ReactNode): unknown[] {
        vi.setSystemTime(SERVER_NOW);
        container.innerHTML = renderToString(element);
        vi.setSystemTime(CLIENT_NOW);
        const errors: unknown[] = [];
        act(() => {
            root = hydrateRoot(container, withEnglishMessages(element), {
                onRecoverableError: (error) => {
                    errors.push(error);
                },
            });
        });
        return errors;
    }

    beforeEach(() => {
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        vi.useFakeTimers({ toFake: ['Date'] });
        container = document.createElement('div');
        document.body.append(container);
    });

    afterEach(() => {
        act(() => {
            root?.unmount();
        });
        root = null;
        document.body.replaceChildren();
        vi.useRealTimers();
        vi.unstubAllGlobals();
    });

    it('hydrates the journal table without a mismatch when the page was rendered an hour earlier', () => {
        const errors = hydrateAnHourLater(
            withTrades(
                <JournalView
                    history={[journalEntry(ROW)]}
                    plans={[]}
                    windows={[]}
                />,
            ),
        );
        expect(errors).toEqual([]);
        expect(container.textContent).toContain('18 Oct 2026, ');
    });

    it('hydrates the recent assessments list without a mismatch when the page was rendered an hour earlier', () => {
        const errors = hydrateAnHourLater(
            <HistoryPanel
                history={[ROW]}
                onDelete={vi.fn()}
                onDeleteAll={vi.fn()}
                onIntent={vi.fn()}
                onSelect={vi.fn()}
                total={1}
            />,
        );
        expect(errors).toEqual([]);
        expect(container.textContent).toContain('18 Oct 2026, ');
    });
});
