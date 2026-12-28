import { hashPassword } from 'better-auth/crypto';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';

import { ROLE, type Role } from '~/lib/auth/roles';
import { account, user } from '~/server/db/schemas/auth';

interface InventedAccount {
    readonly email: string;
    readonly id: string;
    readonly name: string;
    readonly password: string;
    readonly role: Role;
}

export const PROBE_ACCOUNT: InventedAccount = {
    email: 'probe@example.invalid',
    id: 'invented-probe',
    name: 'Invented Probe',
    password: 'the invented probe of the tests',
    role: ROLE.USER,
};

export const ROOT_ACCOUNT: InventedAccount = {
    email: 'root@example.invalid',
    id: 'invented-root',
    name: 'Invented Root',
    password: 'the invented root of the tests',
    role: ROLE.ROOT,
};

export async function addAccount(
    database: NodePgDatabase,
    { email, id, name, password, role }: InventedAccount,
): Promise<void> {
    await database
        .insert(user)
        .values({ email, emailVerified: true, id, name, role });
    await database.insert(account).values({
        accountId: id,
        id: crypto.randomUUID(),
        password: await hashPassword(password),
        providerId: 'credential',
        userId: id,
    });
}
