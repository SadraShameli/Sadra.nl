export function continuationValue(
    p: number,
    vWin: number,
    vLoss: number,
): number {
    return p * vWin + (1 - p) * vLoss;
}
