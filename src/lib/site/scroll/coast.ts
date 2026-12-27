const TIME_MS = 420;
const SPEED_SHARE = 0.5;
const REST_PX = 0.5;

export function coast({
    from,
    highest,
    lowest,
    move,
    speed,
}: {
    readonly from: number;
    readonly highest: number;
    readonly lowest: number;
    readonly move: (position: number) => void;
    readonly speed: number;
}): () => void {
    const target = Math.min(
        lowest,
        Math.max(highest, from + speed * SPEED_SHARE),
    );
    const startedAt = performance.now();
    let frame = 0;
    const next = () => {
        frame = requestAnimationFrame((now) => {
            const elapsed = Math.max(0, now - startedAt);
            const left = (target - from) * Math.exp(-elapsed / TIME_MS);
            const isDone = Math.abs(left) <= REST_PX;
            move(isDone ? target : target - left);
            if (!isDone) next();
        });
    };
    next();
    return () => cancelAnimationFrame(frame);
}
