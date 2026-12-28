import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    chooseRowAction,
    confirmButton,
} from '~tests/unit/components/rowActionsMenu';
import { lateWindows } from '~tests/unit/lateWindows';

import { assessmentLabel } from '~/app/[locale]/(dashboard)/profile/trade-checklist/_components/AssessmentBadges';
import { ChecklistShell } from '~/app/[locale]/(dashboard)/profile/trade-checklist/_components/ChecklistShell';
import { NavigationBlockerProvider } from '~/components/NavigationBlocker';
import { Locale } from '~/lib/i18n/Locale';
import { textIn } from '~/lib/i18n/textIn';
import { DEFAULT_PLAN } from '~/lib/trading/defaults';
import type { TradeAssessmentRow, TradingPlanRow } from '~/lib/trading/types';

import { assessment, ASSESSMENT_ID } from './assessmentFixture';
import { withTrades } from './withTrades';

const actions = vi.hoisted(() => ({
    deleteAllAssessments: vi.fn(() => Promise.resolve()),
    deleteAssessment: vi.fn(() => Promise.resolve()),
    recordAssessmentOutcome: vi.fn((_input: unknown) => Promise.resolve()),
    saveAssessment: vi.fn(() => Promise.resolve({ id: 'saved' })),
    setActiveTradingPlan: vi.fn(() => Promise.resolve()),
}));

vi.mock('~/lib/trading/actions', () => actions);
vi.mock('framer-motion', async () => {
    const { motionStub } = await import('~tests/unit/app/motionStub');
    return motionStub;
});
vi.mock('next/link', () => ({
    default: ({ children }: { children: unknown }) => children,
}));
vi.mock('next/navigation', () => ({
    unstable_rethrow: vi.fn(),
    useRouter: () => ({ refresh: vi.fn() }),
}));

const ACTIVE_PLAN: TradingPlanRow = {
    config: {
        ...DEFAULT_PLAN,
        risk: { ...DEFAULT_PLAN.risk, evalDollars: 500 },
    },
    createdAt: new Date('2026-09-01T00:00:00Z'),
    id: 'current-plan',
    isActive: true,
    name: 'Current plan',
    sortOrder: 0,
    updatedAt: new Date('2026-09-01T00:00:00Z'),
    userId: 'trader',
};

function buttonNamed(name: string): HTMLButtonElement {
    const button = [...document.body.querySelectorAll('button')].find(
        (candidate) => candidate.textContent.trim() === name,
    );
    if (button === undefined) throw new TypeError(`no ${name} button`);
    return button;
}

function rowLabel(row: TradeAssessmentRow): string {
    return assessmentLabel(
        textIn(Locale.English, 'tradeChecklist'),
        row,
        () => '10 Sep 2026, 10:00 ET',
    );
}

describe('ChecklistShell history', () => {
    let container: HTMLDivElement;
    let root: Root;

    beforeEach(() => {
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        actions.deleteAssessment.mockClear();
        actions.recordAssessmentOutcome.mockClear();
        container = document.createElement('div');
        document.body.append(container);
        root = createRoot(container);
    });

    afterEach(() => {
        act(() => {
            root.unmount();
        });
        document.body.replaceChildren();
        vi.unstubAllGlobals();
    });

    async function render(
        history: TradeAssessmentRow[],
        historyTotal = history.length,
    ): Promise<void> {
        act(() => {
            root.render(
                <NavigationBlockerProvider>
                    {withTrades(
                        <ChecklistShell
                            activePlan={ACTIVE_PLAN}
                            gradeTallies={{}}
                            history={history}
                            historyTotal={historyTotal}
                            plans={[ACTIVE_PLAN]}
                        />,
                        history,
                    )}
                </NavigationBlockerProvider>,
            );
        });
        await lateWindows();
    }

    function selectFirst(): void {
        const item = container.querySelector(
            '.app-trade-checklist__history-item',
        );
        if (!(item instanceof HTMLElement)) throw new TypeError('no item');
        act(() => {
            item.click();
        });
    }

    it('says how many of all assessments the list shows', async () => {
        await render(
            Array.from({ length: 5 }, (_, index) =>
                assessment({ id: `row-${String(index)}` }),
            ),
            71,
        );
        expect(container.textContent).toContain('Newest 5 of 71');
        expect(container.textContent).not.toContain('5 assessments');
    });

    it('opens a past assessment as the saved trade, with its plan and result, not as fresh advice', async () => {
        await render([assessment({ outcome: 'loss', outcomeR: -1.2 })]);
        selectFirst();
        const dialog = document.body.querySelector('[role="dialog"]');
        expect(dialog?.textContent).toContain('10 Sep 2026');
        expect(dialog?.textContent).toContain('Loss');
        expect(dialog?.textContent).toContain('Plan at the time of this trade');
        expect(document.body.textContent).not.toContain('Take this trade');
        expect(container.textContent).toContain('Step 1 of 9');
    });

    it('opens the outcome of a saved loss as that loss, not a blank win', async () => {
        await render([
            assessment({
                outcome: 'loss',
                outcomeNotes: 'stopped out',
                outcomeR: -1,
            }),
        ]);
        selectFirst();
        act(() => {
            buttonNamed('Edit result').click();
        });
        const form = document.body.querySelector(
            ':scope .app-trade-checklist__outcome-dialog form',
        );
        if (!(form instanceof HTMLFormElement)) {
            throw new TypeError('no outcome form');
        }
        await act(async () => {
            form.dispatchEvent(
                new Event('submit', { bubbles: true, cancelable: true }),
            );
            await new Promise((resolve) => setTimeout(resolve, 0));
        });
        expect(actions.recordAssessmentOutcome).toHaveBeenCalledWith(
            expect.objectContaining({
                id: ASSESSMENT_ID,
                notes: 'stopped out',
                outcome: 'loss',
                outcomeR: -1,
            }),
            undefined,
        );
    });

    it('deletes a past assessment only after confirming in its row menu', async () => {
        const row = assessment();
        await render([row]);
        chooseRowAction(rowLabel(row), 'Delete');
        expect(actions.deleteAssessment).not.toHaveBeenCalled();
        expect(document.body.textContent).toContain(
            'Delete the trade of 10 Sep 2026, 10:00 ET?',
        );
        await act(async () => {
            confirmButton('Delete').click();
            await new Promise((resolve) => setTimeout(resolve, 0));
        });
        expect(actions.deleteAssessment).toHaveBeenCalledWith(
            { id: ASSESSMENT_ID },
            undefined,
        );
    });

    it('takes a deleted assessment away at once and brings it back when the server refuses', async () => {
        const answer = Promise.withResolvers<undefined>();
        actions.deleteAssessment.mockReturnValueOnce(answer.promise);
        const row = assessment();
        await render([row, assessment({ id: 'other' })]);
        const shown = () =>
            container.querySelectorAll('.app-trade-checklist__history-item')
                .length;
        expect(shown()).toBe(2);
        chooseRowAction(rowLabel(row), 'Delete');
        await act(async () => {
            confirmButton('Delete').click();
            await Promise.resolve();
        });
        expect(shown()).toBe(1);
        await act(async () => {
            answer.reject(new Error('down'));
            await new Promise((resolve) => setTimeout(resolve, 0));
        });
        expect(shown()).toBe(2);
    });
});
