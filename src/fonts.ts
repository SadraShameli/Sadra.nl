import { Geist, Geist_Mono } from 'next/font/google';

const geist = Geist({
    display: 'swap',
    subsets: ['latin'],
    variable: '--font-geist',
});

const geistMono = Geist_Mono({
    display: 'swap',
    preload: false,
    subsets: ['latin'],
    variable: '--font-geist-mono',
});

export { geist, geistMono };
