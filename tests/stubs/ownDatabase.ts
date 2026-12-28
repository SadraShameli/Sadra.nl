import pg from 'pg';

import { isLocalDatabase } from '~/server/db/DatabaseConnection';

interface OwnDatabase {
    readonly drop: () => Promise<void>;
    readonly url: string;
}

export function databaseOn(serverUrl: string, name: string): string {
    const address = new URL(serverUrl);
    address.pathname = `/${name}`;
    address.search = '';
    return address.href;
}

export async function makeDatabase(
    serverUrl: string,
    name: string,
): Promise<OwnDatabase> {
    if (!isLocalDatabase(serverUrl)) {
        throw new Error(
            'Tests only make a database on a PostgreSQL server of this computer.',
        );
    }
    const remove = `drop database if exists ${name} with (force)`;
    await askServer(serverUrl, remove, `create database ${name}`);
    return {
        drop: () => askServer(serverUrl, remove),
        url: databaseOn(serverUrl, name),
    };
}

async function askServer(
    serverUrl: string,
    ...questions: readonly string[]
): Promise<void> {
    const { pathname } = new URL(serverUrl);
    const server = new pg.Client({
        connectionString: databaseOn(serverUrl, pathname.slice(1)),
    });
    await server.connect();
    try {
        for (const question of questions) await server.query(question);
    } finally {
        await server.end();
    }
}
