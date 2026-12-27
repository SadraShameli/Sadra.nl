import { preload } from 'react-dom';

import italicUrl from '~/assets/fonts/newsreader/latin-italic.woff2';
import romanUrl from '~/assets/fonts/newsreader/latin-normal.woff2';

export function preloadSerif(): void {
    preloadSerifItalic();
    preloadFont(romanUrl);
}

export function preloadSerifItalic(): void {
    preloadFont(italicUrl);
}

function preloadFont(url: string): void {
    preload(url, { as: 'font', crossOrigin: 'anonymous', type: 'font/woff2' });
}
