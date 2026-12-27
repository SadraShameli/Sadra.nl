import type { SourceFile } from 'typescript/ast';

import { closeSync } from 'node:fs';
import { API } from 'typescript/sync';
import { afterAll, vi } from 'vitest';

declare const Bun: {
    spawn(
        command: readonly string[],
        options: {
            readonly stdio: readonly ['ignore', 'ignore', 'inherit', 'pipe'];
        },
    ): {
        kill(): void;
        readonly stdio: readonly (null | number)[];
        unref(): void;
    };
};

const CHILD_PROCESS = process.getBuiltinModule('node:child_process');
const STDIO_ON_SOCKET = 'exec "$0" "$@" <&3 >&3 3>&-';

const compiler = startCompiler();

afterAll(() => compiler.close());

export function parseSource(file: string, text: string): SourceFile {
    using parsed = compiler.createSourceFile(file, text);
    return parsed.sourceFile;
}

function spawnOnSocket(program: string, programArguments: readonly string[]) {
    const child = Bun.spawn(
        ['/bin/sh', '-c', STDIO_ON_SOCKET, program, ...programArguments],
        { stdio: ['ignore', 'ignore', 'inherit', 'pipe'] },
    );
    const socket = child.stdio[3];
    if (typeof socket !== 'number') {
        throw new TypeError('The TypeScript compiler started without a socket');
    }
    const stream = {
        _handle: { fd: socket },
        destroy: () => undefined,
        pause: () => undefined,
        unref: () => undefined,
    };
    return {
        kill: () => {
            child.kill();
        },
        stdin: stream,
        stdout: {
            ...stream,
            destroy: () => {
                closeSync(socket);
            },
        },
        unref: () => {
            child.unref();
        },
    };
}

function startCompiler(): API {
    const spawn = vi
        .spyOn(CHILD_PROCESS, 'spawn')
        .mockImplementation(
            (program, programArguments) =>
                spawnOnSocket(program, programArguments) as never,
        );
    try {
        return new API();
    } finally {
        spawn.mockRestore();
    }
}
