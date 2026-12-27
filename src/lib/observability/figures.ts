const PRIVATE_TOOL = /\/(?:accounting|profiel|profile)(?:\/|$)/u;

export function hideFigures(thrown: unknown, where: string): void {
    if (
        thrown instanceof Error &&
        mayRepeatFigures(thrown) &&
        !('detail' in thrown)
    ) {
        Object.assign(thrown, { detail: where });
    }
}

export function hideFiguresAt(thrown: unknown, address: string): void {
    if (PRIVATE_TOOL.test(address)) hideFigures(thrown, address);
}

export function mayRepeatFigures(thrown: unknown): boolean {
    return !(thrown instanceof TypeError) || thrown.cause !== undefined;
}
