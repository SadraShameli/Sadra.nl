import type { TextContext } from '~/lib/i18n/Translator';
import type { ReadingsPeriod } from '~/lib/schemas/sensor';

export const DEFAULT_PERIOD: ReadingsPeriod = { count: 24, unit: 'hour' };

export function readingsPeriodText(
    { t }: Pick<TextContext<'sensorHub.series'>, 't'>,
    { count, unit }: ReadingsPeriod,
): string {
    return t(`periods.${unit}`, { count });
}
