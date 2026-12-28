import { createHash } from 'node:crypto';

import { isLocalDatabase } from '~/server/db/DatabaseConnection';

import { databaseOn } from '../../stubs/ownDatabase';
import { dsnAt } from '../../stubs/ReportReceiver';

const FIRST_PORT = 20_000;
const CHECKOUTS = 3000;
const PORTS_PER_CHECKOUT = 3;

const checkout = createHash('sha256')
    .update(new URL('../../../', import.meta.url).pathname)
    .digest();

export const SITE_PORT =
    FIRST_PORT + PORTS_PER_CHECKOUT * (checkout.readUInt32BE() % CHECKOUTS);
export const BROKEN_SITE_PORT = SITE_PORT + 1;
export const REPORTS_PORT = SITE_PORT + 2;

export const DATABASE_SERVER = process.env.E2E_DATABASE_URL ?? '';
export const NO_DATABASE = 'postgres://nobody@127.0.0.1:1/none';
export const SITE_DATABASE_NAME = `e2e_${String(SITE_PORT)}`;
export const SITE_DATABASE_URL = isLocalDatabase(DATABASE_SERVER)
    ? databaseOn(DATABASE_SERVER, SITE_DATABASE_NAME)
    : NO_DATABASE;

export const SITE_PROGRAM = './.next/site-e2e';
export const RELEASE = 'invented-release';
export const BROKEN_SITE_SECRET = 'a secret that only the browser tests use';

export const BUILD_SETTINGS = [
    `NEXT_PUBLIC_SENTRY_DSN=${dsnAt(REPORTS_PORT)}`,
    `NEXT_PUBLIC_SERVER_URL=${addressAt(SITE_PORT)}`,
    'SENTRY_AUTH_TOKEN=',
    `SENTRY_RELEASE=${RELEASE}`,
    `SITE_PROGRAM=${SITE_PROGRAM}`,
].join(' ');

export function addressAt(port: number): string {
    return `http://localhost:${String(port)}`;
}
