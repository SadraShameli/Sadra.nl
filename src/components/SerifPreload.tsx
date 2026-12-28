'use client';

import { preload } from 'react-dom';

import italicUrl from '~/assets/fonts/newsreader/latin-italic.woff2';
import romanUrl from '~/assets/fonts/newsreader/latin-normal.woff2';

export function SerifItalicPreload() {
    preloadFont(italicUrl);
    return null;
}

export function SerifPreload() {
    preloadFont(italicUrl);
    preloadFont(romanUrl);
    return null;
}

export function SerifRomanPreload() {
    preloadFont(romanUrl);
    return null;
}

function preloadFont(url: string): void {
    preload(url, { as: 'font', crossOrigin: 'anonymous', type: 'font/woff2' });
}
