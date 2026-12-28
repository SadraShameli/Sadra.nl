export async function loadCalendar() {
    const calendar = await import('~/components/ui/calendar');
    return calendar.Calendar;
}

export async function loadRangeCalendar() {
    const calendar = await import('~/components/ui/range-calendar');
    return calendar.RangeCalendar;
}

export async function warmUp(load: () => Promise<unknown>): Promise<void> {
    if (typeof window === 'undefined') return;
    try {
        await load();
    } catch {
        return;
    }
}
