import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useLateWindow } from '~/components/useLateWindow';

const toast = vi.hoisted(() => ({
    error: vi.fn<
        (text: string, options: { action: { onClick: () => void } }) => void
    >(),
    info: vi.fn(),
}));

vi.mock('sonner', () => ({ toast }));

function Editor() {
    return <p>Editor</p>;
}

const load = vi.fn<() => Promise<typeof Editor>>();

function EditButton() {
    const [isOpen, setIsOpen] = useState(false);
    const LateEditor = useLateWindow(load, isOpen, setIsOpen, false);
    return (
        <>
            <button
                aria-expanded={isOpen}
                onClick={() => setIsOpen(true)}
                type="button"
            >
                Edit
            </button>
            {isOpen && LateEditor !== null && <LateEditor />}
        </>
    );
}

describe('a window that loads after its page', () => {
    let container: HTMLDivElement;
    let root: Root;

    beforeEach(() => {
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        vi.stubGlobal('reportError', vi.fn());
        vi.clearAllMocks();
        load.mockReset();
        container = document.createElement('div');
        document.body.append(container);
        root = createRoot(container);
    });

    afterEach(() => {
        act(() => root.unmount());
        container.remove();
        vi.unstubAllGlobals();
    });

    async function settle(run: () => void): Promise<void> {
        await act(async () => {
            run();
            await new Promise((resolve) => setTimeout(resolve, 0));
        });
    }

    function button(): HTMLButtonElement {
        const found = container.querySelector('button');
        if (found === null) throw new Error('no button');
        return found;
    }

    it('is there at once when it is asked for after it loaded', async () => {
        load.mockResolvedValue(Editor);
        await settle(() => root.render(<EditButton />));
        expect(load).toHaveBeenCalledOnce();
        expect(container.textContent).toBe('Edit');
        act(() => button().click());
        expect(container.textContent).toBe('EditEditor');
    });

    it('opens by itself when the press came before the file', async () => {
        const file = Promise.withResolvers<typeof Editor>();
        load.mockReturnValue(file.promise);
        await settle(() => root.render(<EditButton />));
        await settle(() => button().click());
        expect(container.textContent).toBe('Edit');
        await settle(() => file.resolve(Editor));
        expect(container.textContent).toBe('EditEditor');
    });

    it('closes and says so when the file stays away', async () => {
        load.mockRejectedValue(new Error('gone'));
        await settle(() => root.render(<EditButton />));
        expect(toast.error).not.toHaveBeenCalled();
        await settle(() => button().click());
        expect(button().getAttribute('aria-expanded')).toBe('false');
        expect(toast.error).toHaveBeenCalledOnce();
    });

    it('stays shut for somebody who went on typing', async () => {
        const file = Promise.withResolvers<typeof Editor>();
        load.mockReturnValue(file.promise);
        await settle(() =>
            root.render(
                <>
                    <EditButton />
                    <input />
                </>,
            ),
        );
        await settle(() => button().click());
        container.querySelector('input')?.focus();
        await settle(() => file.resolve(Editor));
        expect(container.textContent).toBe('Edit');
    });

    it('opens the last row pressed when a second try brings the file', async () => {
        function Rows() {
            const [row, setRow] = useState<null | string>(null);
            const LateEditor = useLateWindow(load, row, setRow, null);
            return (
                <>
                    {['first', 'second'].map((name) => (
                        <button
                            key={name}
                            onClick={() => setRow(name)}
                            type="button"
                        />
                    ))}
                    {row !== null && LateEditor !== null && <p>{row}</p>}
                </>
            );
        }
        load.mockRejectedValueOnce(new Error('gone'));
        await settle(() => root.render(<Rows />));
        const file = Promise.withResolvers<typeof Editor>();
        load.mockReturnValue(file.promise);
        for (const row of container.querySelectorAll('button'))
            await settle(() => row.click());
        load.mockRejectedValue(new Error('gone'));
        await settle(() => file.reject(new Error('gone')));
        expect(container.textContent).toBe('');
        load.mockResolvedValue(Editor);
        await settle(() =>
            toast.error.mock.calls[0]?.[1].action.onClick(),
        );
        expect(container.textContent).toBe('second');
    });
});
