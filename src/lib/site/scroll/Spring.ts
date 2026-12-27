const STEP_SECONDS = 0.001;
const LONGEST_FRAME_SECONDS = 0.04;

export interface SpringForces {
    readonly damping: number;
    readonly mass: number;
    readonly restDelta: number;
    readonly restSpeed: number;
    readonly stiffness: number;
}

export class Spring {
    private frame = 0;
    private speed = 0;
    private target: number;

    constructor(
        private value: number,
        private readonly forces: SpringForces,
        private readonly show: (value: number) => void,
    ) {
        this.target = value;
    }

    private follow(lastFrameAt: number): void {
        this.frame = requestAnimationFrame((now) => {
            this.move(Math.max(0, now - lastFrameAt) / 1000);
            this.frame = 0;
            if (this.value !== this.target) this.follow(now);
            this.show(this.value);
        });
    }

    private isAtRest(): boolean {
        const { restDelta, restSpeed } = this.forces;
        return (
            Math.abs(this.target - this.value) <= restDelta &&
            Math.abs(this.speed) <= restSpeed
        );
    }

    private move(seconds: number): void {
        const { damping, mass, stiffness } = this.forces;
        const elapsed = Math.min(seconds, LONGEST_FRAME_SECONDS);
        for (let passed = 0; passed < elapsed; passed += STEP_SECONDS) {
            const pull = (this.target - this.value) * stiffness;
            this.speed += ((pull - this.speed * damping) / mass) * STEP_SECONDS;
            this.value += this.speed * STEP_SECONDS;
        }
        if (this.isAtRest()) this.jump(this.target);
    }

    aim(target: number): void {
        this.target = target;
        if (this.frame === 0 && target !== this.value)
            this.follow(performance.now());
    }

    get(): number {
        return this.value;
    }

    jump(value: number): void {
        this.stop();
        this.value = value;
        this.target = value;
        this.speed = 0;
    }

    stop(): void {
        cancelAnimationFrame(this.frame);
        this.frame = 0;
    }
}
