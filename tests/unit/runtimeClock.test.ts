import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const NativeDate = Date;
const nativeConstructor = Object.getOwnPropertyDescriptor(
    Date.prototype,
    'constructor',
);

beforeEach(async () => {
    vi.resetModules();
    vi.stubGlobal('Date', NativeDate);
    await import('../../scripts/program/prepare-runtime');
    await import('next/dist/server/node-environment-extensions/date');
});

afterEach(() => {
    vi.unstubAllGlobals();
    if (nativeConstructor)
        Object.defineProperty(
            NativeDate.prototype,
            'constructor',
            nativeConstructor,
        );
});

it('counts dates the system makes as dates in the standalone server', () => {
    expect(Date).not.toBe(NativeDate);
    expect(new Date(5) instanceof Date).toBe(true);
    expect(new NativeDate(5) instanceof Date).toBe(true);
    expect(structuredClone(new Date(5)) instanceof Date).toBe(true);
    expect({} instanceof Date).toBe(false);
});

it('keeps subclasses of the replaced clock apart from plain dates', () => {
    class ZonedDate extends Date {}
    expect(new ZonedDate(5) instanceof ZonedDate).toBe(true);
    expect(new ZonedDate(5) instanceof Date).toBe(true);
    expect(new Date(5) instanceof ZonedDate).toBe(false);
});

it('has the methods of a date itself, for a library that copies them', () => {
    expect(Object.getOwnPropertyNames(Date.prototype).toSorted()).toEqual(
        Object.getOwnPropertyNames(NativeDate.prototype).toSorted(),
    );
    expect(Date.prototype.constructor).toBe(Date);
});

it('keeps Zod from writing code that the program can only interpret', () => {
    expect(globalThis).toHaveProperty('__zod_globalConfig.jitless', true);
});
