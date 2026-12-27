import { sentryBunPlugin } from '@sentry/bun/plugin';
import { build, type BunPlugin, Glob } from 'bun';
import { cp, mkdtemp, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

const project = process.cwd();
const next = path.join(project, '.next');
const instrumentation: unknown = sentryBunPlugin({
    release: { create: false, finalize: false },
    sourcemaps: { injectDebugIds: false, upload: false },
    telemetry: false,
});
function isPlugin(value: unknown): value is BunPlugin {
    return (
        typeof value === 'object' &&
        value !== null &&
        'setup' in value &&
        typeof value.setup === 'function' &&
        'name' in value &&
        typeof value.name === 'string'
    );
}

if (!isPlugin(instrumentation))
    throw new TypeError('Invalid Sentry Bun plugin');
const initialisation: BunPlugin = {
    name: 'sentry-aot-entry',
    async setup(builder) {
        const banner = builder.config.banner;
        if (!banner) throw new Error('Missing Sentry build instrumentation');
        builder.config.banner = '';
        await writeFile('instrumentation.mjs', banner);
    },
};

const nativeLibraries: BunPlugin = {
    name: 'native-libraries-on-disk',
    setup(builder) {
        builder.onResolve({ filter: /^\..*\.node$/u }, (library) => {
            const file = path.resolve(path.dirname(library.importer), library.path);
            return {
                external: true,
                path: path.join(project, path.relative(process.cwd(), file)),
            };
        });
    },
};

const IMAGE_CACHE = 'src/server/ImageCache.ts';

async function stage(source: string, destination = source) {
    await cp(path.join(project, source), path.join(staging, destination), {
        recursive: true,
        verbatimSymlinks: true,
    });
}

const staging = await mkdtemp(path.join(next, 'aot-'));
try {
    await stage('.next/standalone/server.js', 'server.js');
    await stage('.next/standalone/.next', '.next');
    await stage('.next/static');
    await stage('public');
    await stage('src/assets/images/sadra-portrait.jpg');
    await stage(IMAGE_CACHE);
    await stage('scripts/prepareRuntime.ts', 'prepareRuntime.ts');
    await stage('.next/standalone/node_modules', 'node_modules');
    await stage('node_modules/@sentry');
    await writeFile(
        path.join(staging, 'launch.mjs'),
        "import './instrumentation.mjs';\nimport './prepareRuntime.ts';\nimport './server.js';\n",
    );
    process.chdir(staging);
    const chunks = new Glob('.next/server/**/*.js');
    const siteFiles = [
        ...new Glob('.next/**/*').scanSync({ dot: true }),
    ].filter(
        (file) =>
            !file.startsWith('.next/node_modules/') &&
            !file.startsWith('.next/server/chunks/') &&
            !file.endsWith('.map') &&
            !file.endsWith('.nft.json'),
    );
    const fonts = new Glob('node_modules/pdfkit/js/standard-fonts/*.cjs');
    await build({
        compile: {
            aot: true,
            assets: [
                ...siteFiles,
                'public',
                'src/assets',
                'node_modules/geist/dist/fonts/geist-sans',
            ],
            autoloadDotenv: true,
            outfile: path.join(next, 'site'),
        },
        entrypoints: [
            './launch.mjs',
            `./${IMAGE_CACHE}`,
            ...chunks.scanSync({ dot: true }),
            ...fonts.scanSync({ followSymlinks: true }),
        ],
        plugins: [instrumentation, initialisation, nativeLibraries],
        root: staging,
        target: 'bun',
    });
} finally {
    process.chdir(project);
    await rm(staging, { recursive: true });
}
