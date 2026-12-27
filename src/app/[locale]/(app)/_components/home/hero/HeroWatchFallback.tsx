'use client';

import { type Ref, useEffect, useRef, useState } from 'react';

import type { LiveValue } from '~/lib/site/scroll/LiveValue';

import { useNyseBell } from '~/app/[locale]/(app)/_components/home/useNyseBell';
import { WatchFace } from '~/app/[locale]/(app)/_components/home/WatchFace';
import { useIsReducedMotion } from '~/components/useIsReducedMotion';
import { Spring } from '~/lib/site/scroll/Spring';
import { GearDrive } from '~/lib/site/stage/GearDrive';
import {
    createMovementTrain,
    type GearArbor,
    gearOutline,
    MOVEMENT_GEAR_MODULE,
} from '~/lib/site/stage/GearTrain';
import { clampUnit, mix } from '~/lib/site/stage/MotionTrack';

const TRAIN = createMovementTrain();
const DEGREES_PER_RADIAN = 180 / Math.PI;
const SCROLL_SPRING = {
    damping: 34,
    mass: 0.6,
    restDelta: 0.005,
    restSpeed: 0.01,
    stiffness: 160,
};
const TURNS = [
    { from: 0, fromDegrees: -16, to: 0.14, toDegrees: 0 },
    { from: 0.14, fromDegrees: 0, to: 0.8, toDegrees: 180 },
    { from: 0.8, fromDegrees: 180, to: 1, toDegrees: 184 },
] as const;
const FACE_CLASS = 'absolute inset-0 backface-hidden';

export default function HeroWatchFallback({
    progress,
}: {
    readonly progress: LiveValue<number>;
}) {
    const watch = useRef<HTMLDivElement>(null);
    const body = useRef<HTMLDivElement>(null);
    const wheels = useRef<(null | SVGGElement)[]>([]);
    const [drive] = useState(() => new GearDrive(TRAIN));
    const [firstTurn] = useState(() => turnAt(progress.get()));
    const isStill = useIsReducedMotion();
    const bell = useNyseBell(watch);

    useEffect(() => {
        let shown = progress.get();
        const show = (latest: number) => {
            body.current?.style.setProperty('transform', turnAt(latest));
            const angles = drive.advance(0, latest - shown);
            shown = latest;
            for (const [index, wheel] of wheels.current.entries())
                wheel?.setAttribute('transform', rotation(angles[index]));
        };
        show(shown);
        if (isStill) return progress.subscribe(show);
        const spring = new Spring(shown, SCROLL_SPRING, show);
        const stopFollowing = progress.subscribe((next) => spring.aim(next));
        return () => {
            stopFollowing();
            spring.stop();
        };
    }, [drive, isStill, progress]);

    return (
        <div
            aria-hidden
            className="hero-watch-place pointer-events-none perspective-distant"
            ref={watch}
        >
            <div
                className="relative size-full transform-3d"
                ref={body}
                style={{ transform: firstTurn }}
            >
                <WatchFace bell={bell} className={FACE_CLASS} />
                <div
                    className={FACE_CLASS}
                    style={{ transform: 'rotateY(180deg)' }}
                >
                    <svg className="size-full" viewBox="-1.2 -1.2 2.4 2.4">
                        <circle className="fill-metal-mid" r={1.2} />
                        <circle className="fill-metal-lo" r={1.13} />
                        {TRAIN.arbors.map((arbor, index) => (
                            <Wheel
                                arbor={arbor}
                                key={index}
                                ref={(wheel) => {
                                    wheels.current[index] = wheel;
                                }}
                            />
                        ))}
                    </svg>
                </div>
            </div>
        </div>
    );
}

function rotation(radians = 0): string {
    return `rotate(${String(radians * DEGREES_PER_RADIAN)})`;
}

function turnAt(progress: number): string {
    const turn = TURNS.find(({ to }) => progress <= to) ?? TURNS[2];
    const { from, fromDegrees, to, toDegrees } = turn;
    const share = clampUnit((progress - from) / (to - from));
    return `rotateY(${String(mix(fromDegrees, toDegrees, share))}deg)`;
}

function Wheel({
    arbor,
    ref,
}: {
    readonly arbor: GearArbor;
    readonly ref: Ref<SVGGElement>;
}) {
    const points = gearOutline(MOVEMENT_GEAR_MODULE, arbor.wheelTeeth)
        .map(([x, y]) => `${x.toFixed(4)},${y.toFixed(4)}`)
        .join(' ');
    return (
        <g transform={`translate(${String(arbor.x)} ${String(arbor.y)})`}>
            <g ref={ref}>
                <polygon
                    className="fill-metal-edge stroke-camel"
                    points={points}
                    strokeWidth={0.008}
                />
            </g>
            <circle className="fill-camel" r={0.045} />
        </g>
    );
}
