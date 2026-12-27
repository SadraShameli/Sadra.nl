export function spokenText(part: Element | null): string {
    if (part === null) return '';
    const spoken = part.cloneNode(true) as Element;
    for (const hidden of spoken.querySelectorAll('[aria-hidden="true"]'))
        hidden.remove();
    return [...spoken.querySelectorAll('*')]
        .filter(({ children }) => children.length === 0)
        .map(({ textContent }) => textContent.trim())
        .filter((text) => text !== '')
        .join(' ');
}
