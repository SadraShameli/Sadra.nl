import { defineCommand } from 'citty';

import { runCli } from '~/cli/base/run-cli';

export const main = defineCommand({
    meta: {
        description: 'CLI',
        name: 'cli',
        version: '1.0.0',
    },
    subCommands: {
        accounting: async () => {
            const commandModule = await import('./commands/accounting/group');
            return commandModule.default;
        },
        email: async () => {
            const commandModule = await import('./commands/email/group');
            return commandModule.default;
        },
        prop: async () => {
            const commandModule = await import('./commands/prop/group');
            return commandModule.default;
        },
        seed: async () => {
            const commandModule = await import('./commands/seed/group');
            return commandModule.default;
        },
    },
});

const isEntryPoint: unknown = Reflect.get(import.meta, 'main');

if (isEntryPoint === true) await runCli(main, 'cli');
