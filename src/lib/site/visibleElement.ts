export function visibleElement(selector: string): Element | null {
    return (
        [...document.querySelectorAll(selector)].find((element) =>
            element.checkVisibility(),
        ) ?? null
    );
}
