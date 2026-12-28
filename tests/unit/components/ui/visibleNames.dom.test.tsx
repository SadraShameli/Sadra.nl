import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { lateWindows } from '~tests/unit/lateWindows';

import { SpeedControl } from '~/app/[locale]/(app)/_components/Recording/SpeedControl';
import { Calendar } from '~/components/ui/calendar';
import { DateRangePicker } from '~/components/ui/date-picker';
import { FilterMultiSelect } from '~/components/ui/filter-multi-select';
import { spokenName } from '~/components/ui/spokenName';
import { TimeInput } from '~/components/ui/time-input';
import { LOCALES } from '~/lib/i18n/Locale';
import { messagesIn } from '~/lib/i18n/messages';

const GRADES = [
    { label: 'A setup with a rather long name', value: 'a' },
    { label: 'B', value: 'b' },
];

function wordsOf(text: string): string {
    return ` ${
        text
            .toLowerCase()
            .match(/[\p{L}\p{N}]+/gu)
            ?.join(' ') ?? ''
    } `;
}

describe('a control with words on it', () => {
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

    const range = (value?: { from: Date; to: Date }) => (
        <DateRangePicker
            aria-label="Date"
            onChange={vi.fn()}
            placeholder="Pick a day"
            value={value}
        />
    );
    const grades = (selected: readonly string[]) => (
        <FilterMultiSelect
            label="Grade"
            onChange={vi.fn()}
            options={GRADES}
            placeholder="All setups"
            selected={selected}
        />
    );

    it.each<{ name: string; part: ReactNode }>([
        { name: 'dates that are not chosen', part: range() },
        {
            name: 'chosen dates',
            part: range({
                from: new Date(2026, 11, 1),
                to: new Date(2026, 11, 5),
            }),
        },
        { name: 'no choice', part: grades([]) },
        { name: 'one long choice', part: grades(['a']) },
        { name: 'one short choice', part: grades(['b']) },
        { name: 'more choices', part: grades(['a', 'b']) },
        {
            name: 'the speed of a recording',
            part: (
                <SpeedControl
                    hasRecordings
                    onSpeedChange={vi.fn()}
                    speed={1.5}
                />
            ),
        },
        {
            name: 'a time',
            part: (
                <TimeInput
                    aria-label="Start time"
                    onValueChange={vi.fn()}
                    value="09:50"
                />
            ),
        },
        {
            name: 'the days of a month',
            part: (
                <Calendar defaultMonth={new Date(2026, 9, 1)} mode="single" />
            ),
        },
    ])('says those words in its name: $name', async ({ part }) => {
        act(() => root.render(part));
        await lateWindows();
        const named = [
            ...container.querySelectorAll('button[aria-label]'),
        ].filter(({ textContent }) => textContent.trim() !== '');
        expect(named.length).toBeGreaterThan(0);
        for (const control of named)
            expect(wordsOf(control.getAttribute('aria-label') ?? '')).toContain(
                wordsOf(control.textContent),
            );
    });
});

it('names a filter once when its words begin with its name', () => {
    expect(spokenName('Any time', 'Any time')).toBe('Any time');
    expect(spokenName('Date', 'Pick a day')).toBe('Date: Pick a day');
    expect(spokenName('Date', undefined)).toBe('Date');
});

it.each(LOCALES)(
    'keeps the words of a button in its longer name (%s)',
    (locale) => {
        const {
            accounting: { bookings, connections, visualizations },
            profile,
            propAccountDetail,
            propAccountPages,
            propTools,
            resume,
            sensorHub,
        } = messagesIn(locale);
        const pairs = [
            [bookings.unknowns.createRule, bookings.unknowns.createRuleFor],
            [visualizations.chart.hideData, visualizations.chart.hideDataFor],
            [visualizations.chart.viewData, visualizations.chart.viewDataFor],
            [profile.search.title, profile.search.placeholder],
            [
                propAccountDetail.form.fold.hide,
                propAccountDetail.form.fold.hideNamed,
            ],
            [
                propAccountDetail.form.fold.show,
                propAccountDetail.form.fold.showNamed,
            ],
            [
                propAccountPages.copyGroups.addAccount,
                propAccountPages.copyGroups.members.addTo,
            ],
            [
                propAccountPages.review.violations.log,
                propAccountPages.review.violations.logFor,
            ],
            [propTools.foldedSection.hide, propTools.foldedSection.hideNamed],
            [propTools.foldedSection.show, propTools.foldedSection.showNamed],
            [propTools.appliedLadder.clear, propTools.appliedLadder.clearLabel],
            [resume.editor.entries.edit, resume.editor.entries.editEntry],
            [connections.form.load, connections.form.loadField],
            [connections.form.refresh, connections.form.refreshField],
            [
                sensorHub.readings.deleteSelected.replace('{count}', '#'),
                sensorHub.readings.deleteMany,
            ],
        ] as const;
        for (const [shown, name] of pairs)
            expect(wordsOf(name)).toContain(wordsOf(shown));
    },
);
