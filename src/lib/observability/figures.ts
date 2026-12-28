const PRIVATE_TOOL = /(?:^|\/)(?:accounting|profiel|profile)(?:[./?#]|$)/u;
const REACT_ERROR = /^Minified React error #(\d+)/u;
const REPEATS_A_VALUE = /\d|'in' operator/u;

interface ReportWords {
    exception?: { values?: { value?: string }[] };
    logentry?: { message?: string };
    message?: string;
}

export function hideFigures(thrown: unknown, where: string): void {
    if (
        !(thrown instanceof Error) ||
        !mayRepeatFigures(thrown) ||
        'detail' in thrown
    ) {
        return;
    }
    const number = REACT_ERROR.exec(thrown.message)?.[1];
    Object.assign(thrown, {
        detail: where,
        ...(number !== undefined && { code: `REACT_${number}` }),
    });
}

export function hideFiguresAt(thrown: unknown, place: string): void {
    if (isPrivateTool(place)) hideFigures(thrown, place);
}

export function hideFiguresInReport(
    report: ReportWords,
    thrown: unknown,
    where: string,
): void {
    hideFigures(thrown, where);
    if (thrown instanceof Error) return;
    delete report.logentry;
    delete report.message;
    for (const failure of report.exception?.values ?? []) delete failure.value;
}

export function isPrivateTool(place: string): boolean {
    return PRIVATE_TOOL.test(place);
}

export function mayRepeatFigures(thrown: unknown): boolean {
    return (
        !(thrown instanceof TypeError) ||
        thrown.cause !== undefined ||
        REPEATS_A_VALUE.test(thrown.message)
    );
}
