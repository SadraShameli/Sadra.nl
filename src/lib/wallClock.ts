interface WallClock {
    readonly date: string;
    readonly time: string;
}

const formats = new Map<string, Intl.DateTimeFormat>();

export function wallClockIn(timeZone: string, moment: Date): WallClock {
    const parts = new Map(
        formatIn(timeZone)
            .formatToParts(moment)
            .map(({ type, value }) => [type, value]),
    );
    const joined = (
        names: readonly Intl.DateTimeFormatPartTypes[],
        separator: string,
    ) => names.map((name) => parts.get(name)).join(separator);
    return {
        date: joined(['year', 'month', 'day'], '-'),
        time: joined(['hour', 'minute'], ':'),
    };
}

function formatIn(timeZone: string): Intl.DateTimeFormat {
    const known = formats.get(timeZone);
    if (known !== undefined) return known;
    const created = new Intl.DateTimeFormat('en-GB', {
        day: '2-digit',
        hour: '2-digit',
        hourCycle: 'h23',
        minute: '2-digit',
        month: '2-digit',
        timeZone,
        year: 'numeric',
    });
    formats.set(timeZone, created);
    return created;
}
