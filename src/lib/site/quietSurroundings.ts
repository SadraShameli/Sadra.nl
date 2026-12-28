const LEFT_ALONE = '[aria-live], [inert], script, style, template';

export function quietSurroundings(kept: readonly Element[]): () => void {
    const quieted: Element[] = [];
    const quiet = (parent: Element): void => {
        for (const child of parent.children) {
            if (kept.includes(child) || child.matches(LEFT_ALONE)) continue;
            if (kept.some((element) => child.contains(element))) quiet(child);
            else {
                child.toggleAttribute('inert', true);
                quieted.push(child);
            }
        }
    };
    quiet(document.body);
    return () => {
        for (const element of quieted) element.toggleAttribute('inert', false);
    };
}
