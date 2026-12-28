import { isLocalDatabase } from './DatabaseConnection';
import { maintenanceClient } from './maintenanceClient';

const REQUIRED_EXTENSIONS = ['pg_trgm'] as const;

const rawUrl = process.env.DATABASE_URL ?? '';
if (!isLocalDatabase(rawUrl)) {
    throw new Error(
        'Only for a local database. Any other changes with db:migrate.',
    );
}
const client = maintenanceClient(rawUrl);

await client.connect();
try {
    for (const extension of REQUIRED_EXTENSIONS) {
        const started = performance.now();
        await client.query(`CREATE EXTENSION IF NOT EXISTS "${extension}"`);
        const durationMs = performance.now() - started;
        console.log(`✓ extension ${extension} (${durationMs.toFixed(0)} ms)`);
    }
} finally {
    await client.end();
}
