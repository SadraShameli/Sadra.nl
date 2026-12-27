import { Glob } from 'bun';
import path from 'node:path';

import { compileProgram } from './program/compile-program';
import { SENTRY_START, sentryPlugins } from './program/sentry-start';

const IMAGE_CACHE = 'src/server/ImageCache.ts';
const PDF_FONTS = 'node_modules/pdfkit/js/standard-fonts';
const program = process.env.SITE_PROGRAM;

const pdfFonts = await Array.fromAsync(new Glob(`${PDF_FONTS}/*.cjs`).scan());
if (pdfFonts.length === 0) throw new Error(`No fonts in ${PDF_FONTS}`);

await compileProgram({
    assets: [
        'node_modules/geist/dist/fonts/geist-sans',
        'src/assets/images/sadra-portrait.jpg',
    ],
    copied: ['node_modules/@sentry', IMAGE_CACHE, PDF_FONTS],
    entrypoints: [IMAGE_CACHE, ...pdfFonts].map((file) => `./${file}`),
    launch: ['scripts/program/prepare-runtime.ts'],
    plugins: sentryPlugins(),
    readsDotenv: true,
    startsWith: SENTRY_START,
    ...(program === undefined ? {} : { target: path.resolve(program) }),
});
