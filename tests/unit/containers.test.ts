import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

const COMPOSE = 'docker compose -p <app> -f docker-compose.production.yml';
const DEPLOY_STEPS = [
    'build migrate',
    'up -d --wait --wait-timeout 300 --no-recreate database',
    'run --rm --no-deps -T migrate',
    'up -d --wait --wait-timeout 600 --remove-orphans',
]
    .map((step) => `${COMPOSE} ${step}`)
    .join(' && ')
    .slice('docker '.length);
const IMAGE = /^(?:ARG \w+=| +image: )(?!localhost\/)(\S+)$/gmu;
const OWNER_ADDRESS = 'postgresql://sadra:';
const PINNED = /^[^:@]+:[^:@]+@sha256:[\da-f]{64}$/u;
const POSTGRES = /postgres:\S+/u;
const PUBLISHED_PORT = /^ +- \S+:\d+$/gmu;

const dockerfile = textOf('Dockerfile');
const local = textOf('docker-compose.yml');
const production = textOf('docker-compose.production.yml');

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

describe('the database on the server', () => {
    it('keeps its data in a volume that no deploy can remove', () => {
        expect(production).toMatch(
            /^ {4}database:\n {8}external: true\n {8}name: sadra-nl-postgres19$/mu,
        );
    });

    it('is checked against its volume before anything changes', () => {
        expect(serviceOf('migrate')).toContain('- database:/database:ro\n');
        expect(serviceOf('migrate')).toContain('DATABASE_FOLDER: /database\n');
    });

    it('is never touched by a deploy without the command of the README', () => {
        const [, missing = ''] =
            /^include:\n {4}- (\S+)\n$/u.exec(
                textOf('docker-compose.dokploy.yml'),
            ) ?? [];
        expect(missing).toContain('README.md');
        expect(existsSync(path.join(process.cwd(), missing))).toBe(false);
        expect(textOf('README.md')).toContain(DEPLOY_STEPS);
    });

    it('lets only the migration in as its owner', () => {
        expect(serviceOf('migrate')).toContain(OWNER_ADDRESS);
        expect(serviceOf('web')).toContain('postgresql://site:');
        expect(serviceOf('web')).not.toContain(OWNER_ADDRESS);
        expect(serviceOf('web')).not.toContain('${POSTGRES_PASSWORD');
    });
});
