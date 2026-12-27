import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { TruncatedText } from '~/app/[locale]/(dashboard)/profile/accounting/_components/TruncatedText';
import { ProgramRow } from '~/app/[locale]/(dashboard)/profile/lifting/_components/programs/ProgramRow';
import { Input } from '~/components/ui/input';
import { Textarea } from '~/components/ui/textarea';

const NAME = 'برنامج القوة (3)';
const NOTE = 'ثلاثة أيام في الأسبوع.';

describe('text in another direction', () => {
    let container: HTMLDivElement;
    let root: Root;

    function render(node: ReactNode): void {
        act(() => root.render(node));
    }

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

    it.each<[string, () => ReactNode]>([
        ['a field for text', () => <Input />],
        ['a field for a search', () => <Input type="search" />],
        ['a field for a long text', () => <Textarea />],
    ])('decides the direction of %s', (_name, field) => {
        render(field());
        expect(container.firstElementChild?.getAttribute('dir')).toBe('auto');
    });

    it.each<[string, () => ReactNode]>([
        ['a typed number', () => <Input inputMode="decimal" type="text" />],
        ['a number', () => <Input type="number" />],
        ['an email address', () => <Input type="email" />],
        ['a password', () => <Input type="password" />],
    ])('leaves the field for %s alone', (_name, field) => {
        render(field());
        expect(container.firstElementChild?.hasAttribute('dir')).toBe(false);
    });

    it('keeps the name of a program apart from the page around it', () => {
        render(
            <ul>
                <ProgramRow
                    description={NOTE}
                    facts={[]}
                    name={NAME}
                    slug="strength"
                />
            </ul>,
        );
        expect(container.querySelector('bdi')?.textContent).toBe(NAME);
        expect(container.querySelector('p[dir="auto"]')?.textContent).toBe(
            NOTE,
        );
    });

    it('keeps the name of a merchant apart from the page around it', () => {
        render(<TruncatedText className="w-72" text={NAME} />);
        expect(container.querySelector('bdi')?.textContent).toBe(NAME);
    });
});
