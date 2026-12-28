import type { Page } from '@playwright/test';

export async function layoutShift(page: Page): Promise<number> {
    return page.evaluate(
        () =>
            new Promise<number>((resolve) => {
                let shift = 0;
                const addShifts = (entries: PerformanceEntryList) => {
                    for (const entry of entries) {
                        if (
                            'value' in entry &&
                            typeof entry.value === 'number'
                        ) {
                            shift += entry.value;
                        }
                    }
                };
                const observer = new PerformanceObserver((list) => {
                    addShifts(list.getEntries());
                });
                observer.observe({ buffered: true, type: 'layout-shift' });
                requestAnimationFrame(() => {
                    requestAnimationFrame(() => {
                        addShifts(observer.takeRecords());
                        observer.disconnect();
                        resolve(shift);
                    });
                });
            }),
    );
}
