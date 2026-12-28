import { afterEach, describe, expect, it, vi } from 'vitest';

import { coast } from '~/lib/site/scroll/coast';
import { DragSpeed } from '~/lib/site/scroll/DragSpeed';
import { LiveValue } from '~/lib/site/scroll/LiveValue';
import { scrolledShare } from '~/lib/site/scroll/PageScroll';
import { Spring } from '~/lib/site/scroll/Spring';

import { Frames } from './frames';

const GLIDE = {
    damping: 20,
    mass: 1,
    restDelta: 0.05,
    restSpeed: 2,
    stiffness: 100,
};

function throwFrom(from: number, speed: number) {
    const shown: number[] = [];
    const stop = coast({
        from,
        highest: 0,
        lowest: 1000,
        move: (position) => {
            shown.push(position);
        },
        speed,
    });
    return { shown, stop };
}

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('LiveValue', () => {
    it('tells its listeners only about a real change, until they leave', () => {
        const live = new LiveValue(0);
        const listener = vi.fn();
        const leave = live.subscribe(listener);
        live.set(0);
        live.set(0.5);
        leave();
        live.set(1);
        expect(listener.mock.calls).toEqual([[0.5]]);
        expect(live.get()).toBe(1);
    });
});

describe('scrolledShare', () => {
    it.each([
        { expected: 0, startsAt: 0, top: 0 },
        { expected: 0.5, startsAt: 0, top: -600 },
        { expected: 1, startsAt: 0, top: -1200 },
        { expected: 1, startsAt: 0, top: -5000 },
        { expected: 0, startsAt: 0.5, top: 400 },
        { expected: 0.25, startsAt: 0.5, top: 0 },
        { expected: 0, startsAt: 1, top: 4000 },
    ])(
        'is $expected with the top at $top px and a start at $startsAt',
        ({ expected, startsAt, top }) => {
            expect(scrolledShare({ height: 2000, top }, 800, startsAt)).toBe(
                expected,
            );
        },
    );

    it('is complete where nothing is left to scroll', () => {
        expect(scrolledShare({ height: 800, top: 0 }, 800, 0)).toBe(1);
    });
});

describe('Spring', () => {
    it('glides to its aim without passing it, and then rests', () => {
        const frames = new Frames();
        const shown: number[] = [];
        const spring = new Spring(0, GLIDE, (value) => {
            shown.push(value);
        });
        spring.aim(500);
        frames.pass(200);
        expect(spring.get()).toBeGreaterThan(250);
        expect(spring.get()).toBeLessThan(350);
        frames.pass(1400);
        expect(Math.max(...shown)).toBe(500);
        expect(shown.at(-1)).toBe(500);
        expect(frames.isIdle).toBe(true);
    });

    it('keeps its speed when the aim moves on the way', () => {
        const frames = new Frames();
        const steps: number[] = [];
        let last = 0;
        const spring = new Spring(0, GLIDE, (value) => {
            steps.push(value - last);
            last = value;
        });
        spring.aim(500);
        frames.pass(112);
        const before = steps.at(-1) ?? 0;
        spring.aim(600);
        frames.pass(16);
        expect(steps.at(-1)).toBeGreaterThan(before * 0.8);
    });

    it('jumps without a movement', () => {
        const frames = new Frames();
        const show = vi.fn();
        const spring = new Spring(0, GLIDE, show);
        spring.aim(500);
        spring.jump(80);
        frames.pass(200);
        expect(show).not.toHaveBeenCalled();
        expect(spring.get()).toBe(80);
    });
});

describe('coast', () => {
    it('slows down over half the distance of a second', () => {
        const frames = new Frames();
        const { shown } = throwFrom(100, 600);
        frames.pass(4000);
        expect(shown.at(-1)).toBe(400);
        expect(shown).toEqual(shown.toSorted((one, other) => one - other));
        expect(frames.isIdle).toBe(true);
    });

    it('stays within the section', () => {
        const frames = new Frames();
        const { shown } = throwFrom(900, 5000);
        frames.pass(4000);
        expect(shown.at(-1)).toBe(1000);
    });

    it('stops at once when asked', () => {
        const frames = new Frames();
        const { shown, stop } = throwFrom(100, 600);
        frames.pass(48);
        stop();
        frames.pass(400);
        expect(shown).toHaveLength(3);
    });
});

describe('DragSpeed', () => {
    it('knows how fast the hand was when it let go', () => {
        const hand = new DragSpeed();
        hand.start(300, 0);
        expect(hand.move(292, 16)).toBe(-8);
        expect(hand.speedAt(20)).toBe(-500);
    });

    it('forgets the speed of a hand that rested first', () => {
        const hand = new DragSpeed();
        hand.start(300, 0);
        hand.move(200, 16);
        expect(hand.speedAt(80)).toBe(0);
    });
});
