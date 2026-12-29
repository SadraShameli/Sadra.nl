import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

const IMAGE = /^(?:ARG \w+=| +image: )(?!localhost\/)(\S+)$/gmu;
const OWNER_ADDRESS = 'postgresql://sadra:';
const PINNED = /^[^:@]+:[^:@]+@sha256:[\da-f]{64}$/u;
const POSTGRES = /postgres:\S+/u;
const PUBLISHED_PORT = /^ +- \S+:\d+$/gmu;

const dockerfile = textOf('docker/web/Dockerfile');
const local = textOf('docker/docker-compose.yml');
const production = textOf('docker/docker-compose.production.yml');

function entriesOf(file: string, section: string): string[] {
    const [, rest = ''] = `\n${file}`.split(`\n${section}:\n`);
    const [body = ''] = rest.split(/\n(?=\S)/u);
    return Array.from(
        body.matchAll(/^ {4}([\w-]+):/gmu),
        ([, name = '']) => name,
    );
}

function imagesOf(file: string): string[] {
    return Array.from(file.matchAll(IMAGE), ([, image = '']) => image);
}

function serviceOf(name: string): string {
    const [, service = ''] = production.split(`\n    ${name}:\n`);
    return service.split(/\n {4}\w+:\n/u)[0] ?? '';
}

function textOf(file: string): string {
    return readFileSync(path.join(process.cwd(), file), 'utf8');
}

describe('the containers', () => {
    it('come from images that cannot change under their name', () => {
        const images = [dockerfile, local, production].flatMap(imagesOf);
        expect(images).toHaveLength(4);
        for (const image of images) expect(image).toMatch(PINNED);
    });

    it('use the same Postgres in development as on the server', () => {
        const version = POSTGRES.exec(production)?.[0];
        expect(version).toBeDefined();
        expect(POSTGRES.exec(local)?.[0]).toBe(version);
    });

    it('open in development to this machine only', () => {
        const ports = local.match(PUBLISHED_PORT) ?? [];
        expect(ports).toHaveLength(2);
        for (const port of ports) expect(port).toContain(' 127.0.0.1:');
    });

    it.each([
        'log_error_verbosity=terse',
        'log_min_error_statement=panic',
        'log_parameter_max_length=0',
        'log_parameter_max_length_on_error=0',
    ])('keep what a person typed out of the log with %s', (setting) => {
        expect(local).toContain(`- ${setting}\n`);
        expect(production).toContain(`- ${setting}\n`);
    });
});

describe('the names on the server', () => {
    const files = [production, textOf('docker/docker-compose.dokploy.yml')];
    const all = files.join('\n');
    const found = (pattern: RegExp): string[] =>
        Array.from(all.matchAll(pattern), ([, name = '']) => name);

    it('belong to the application that Dokploy names', () => {
        expect(production).toMatch(/^name: \$\{APP_NAME\}$/mu);
        expect(all).not.toContain('container_name');
        for (const name of found(/^ +name: (.+)$/gmu).slice(1))
            expect(name).toMatch(/^\$\{APP_NAME\}(?:_[a-z\d]+)*$/u);
        for (const image of found(/^ +image: (.+)$/gmu))
            expect(image).toMatch(
                /@sha256:|^localhost\/\$\{APP_NAME[^}]*\}\/[a-z]+:current$/u,
            );
        for (const name of found(
            /traefik\.http\.(?:routers|services|middlewares)\.([^.=]+)/gu,
        ))
            expect(name).toMatch(/^\$\{APP_NAME\}-[a-z]+$/u);
    });

    it('are the short names that Compose puts the project in front of', () => {
        for (const file of files) {
            for (const service of entriesOf(file, 'services'))
                expect(['web', 'migrate', 'database', 'redis']).toContain(
                    service,
                );
            for (const section of ['networks', 'volumes'])
                for (const name of entriesOf(file, section))
                    expect(name).toMatch(/^[a-z\d]+(?:_[a-z\d]+)*$/u);
        }
        for (const service of entriesOf(production, 'services')) {
            if (serviceOf(service).includes('image: postgres:'))
                expect(service).toBe('database');
            if (serviceOf(service).includes('image: redis:'))
                expect(service).toBe('redis');
        }
    });

    it('leave no volume and no alias without one', () => {
        for (const volumes of found(/^ {8}volumes:\n((?: {12}.*\n)+)/gmu))
            for (const volume of volumes.trimEnd().split('\n'))
                expect(volume).toMatch(/^ +- [a-z\d_]+:\//u);
        for (const aliases of found(/^ +aliases:\n((?: +- .*\n)+)/gmu))
            for (const alias of aliases.trimEnd().split('\n'))
                expect(alias).toMatch(/- (?:sadra-nl|\$\{APP_NAME\})-/u);
    });
});

describe('the route on the server', () => {
    const web = serviceOf('web');
    const labelOf = (name: string): string =>
        new RegExp(`- traefik\\.http\\.${name}=(.+)\n`, 'u').exec(web)?.[1] ??
        '';

    it('takes its host and who may come in from the environment', () => {
        for (const router of ['web', 'http'])
            expect(
                labelOf(`routers\\.\\$\\{APP_NAME\\}-${router}\\.rule`),
            ).toBe('Host(`${SITE_HOST}`)');
        expect(web).toContain('sourcerange=${CLOUDFLARE_ADDRESSES:?');
        expect(production).not.toMatch(/\d+\.\d+\.\d+\.\d+\/\d+/u);
    });

    it('lets nobody in around Cloudflare', () => {
        for (const router of ['web', 'http'])
            expect(
                labelOf(`routers\\.\\$\\{APP_NAME\\}-${router}\\.middlewares`),
            ).toMatch(/^\$\{APP_NAME\}-cloudflare,/u);
    });

    it('is on the network that Traefik shares', () => {
        expect(web).toContain('- traefik.docker.network=${APP_NAME}\n');
        expect(web).toMatch(/networks:\n +- backend\n +- edge\n/u);
    });
});

describe('the command of a deploy', () => {
    const command =
        /^compose -p .+$/mu.exec(textOf('docker/README.md'))?.[0] ?? '';
    const steps = command.split(' && docker ');

    it('builds and migrates before it replaces the site', () => {
        expect(
            steps.map((step) => step.split('docker-compose.dokploy.yml ')[1]),
        ).toEqual([
            'build',
            'up -d --wait --wait-timeout 300 --no-recreate database',
            'run --rm --no-deps -T migrate',
            'up -d --wait --wait-timeout 600 --remove-orphans',
        ]);
        expect(command).not.toMatch(/[;|`$(){}\\]/u);
    });
});

describe('the database on the server', () => {
    it('keeps its data in a volume that no deploy can remove', () => {
        expect(production).toMatch(
            /^ {4}database:\n {8}external: true\n {8}name: \$\{APP_NAME\}_postgres19_data$/mu,
        );
    });

    it('is checked against its volume before anything changes', () => {
        expect(serviceOf('migrate')).toContain('- database:/database:ro\n');
        expect(serviceOf('migrate')).toContain('DATABASE_FOLDER: /database\n');
    });

    it('is never touched by the command that Dokploy would run itself', () => {
        const override = textOf('docker/docker-compose.dokploy.yml');
        expect(override.replaceAll(/^#.*\n/gmu, '')).toBe(
            'services:\n    web:\n        labels: []\n',
        );
    });

    it('lets only the migration in as its owner', () => {
        expect(serviceOf('migrate')).toContain(OWNER_ADDRESS);
        expect(serviceOf('web')).toContain('postgresql://site:');
        expect(serviceOf('web')).not.toContain(OWNER_ADDRESS);
        expect(serviceOf('web')).not.toContain('${POSTGRES_PASSWORD');
    });
});
