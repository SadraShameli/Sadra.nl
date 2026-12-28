import { ColorMode } from '~/lib/theme';

import { Backdrop } from './Backdrop';

type ColorList = readonly [string, string, string, string, string, string];

const COLORS: Readonly<
    Record<Backdrop, Readonly<Record<ColorMode, ColorList>>>
> = {
    [Backdrop.Glass]: {
        [ColorMode.Dark]: [
            '#000000',
            '#2a1c10',
            '#8d6334',
            '#e0bd86',
            '#fafafa',
            '#5c5c5c',
        ],
        [ColorMode.Light]: [
            '#ffffff',
            '#f3e8d4',
            '#d9b67e',
            '#8d6334',
            '#1a1410',
            '#8a8a8a',
        ],
    },
    [Backdrop.Halftone]: {
        [ColorMode.Dark]: [
            '#cba063',
            '#8d6334',
            '#43301f',
            '#1f150c',
            '#0b0705',
            '#000000',
        ],
        [ColorMode.Light]: [
            '#8d6334',
            '#cda56a',
            '#e3c896',
            '#f3e6cd',
            '#fbf6ec',
            '#ffffff',
        ],
    },
    [Backdrop.Leather]: {
        [ColorMode.Dark]: [
            '#000000',
            '#26180d',
            '#5f4229',
            '#a5743f',
            '#cda56a',
            '#fbe6bd',
        ],
        [ColorMode.Light]: [
            '#ffffff',
            '#fbf4e6',
            '#ecd9b4',
            '#d3ab70',
            '#b07e49',
            '#8d6334',
        ],
    },
    [Backdrop.Silk]: {
        [ColorMode.Dark]: [
            '#000000',
            '#432c19',
            '#8d6334',
            '#cda56a',
            '#fff0cd',
            '#000000',
        ],
        [ColorMode.Light]: [
            '#ffffff',
            '#f3e6cd',
            '#cda56a',
            '#9a6f42',
            '#e9d5b0',
            '#ffffff',
        ],
    },
};

export function backdropColors(
    backdrop: Backdrop,
    mode: ColorMode,
): Float32Array {
    return new Float32Array(COLORS[backdrop][mode].flatMap(oklab));
}

function linearChannel(color: string, start: number): number {
    const value = Number.parseInt(color.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function oklab(color: string): [number, number, number] {
    const red = linearChannel(color, 1);
    const green = linearChannel(color, 3);
    const blue = linearChannel(color, 5);
    const long = Math.cbrt(
        0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue,
    );
    const medium = Math.cbrt(
        0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue,
    );
    const short = Math.cbrt(
        0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue,
    );
    return [
        0.2104542553 * long + 0.793617785 * medium - 0.0040720468 * short,
        1.9779984951 * long - 2.428592205 * medium + 0.4505937099 * short,
        0.0259040371 * long + 0.7827717662 * medium - 0.808675766 * short,
    ];
}
