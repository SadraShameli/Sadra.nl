import { act } from 'react';

export function expandFirstBooking(container: HTMLElement) {
    const toggle = container.querySelector<HTMLButtonElement>(
        'tbody button[aria-expanded="false"]',
    );
    if (!toggle) throw new Error('Missing booking details button');
    act(() => toggle.click());
}
