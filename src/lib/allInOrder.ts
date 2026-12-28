export async function allInOrder<Results extends readonly unknown[]>(
    waits: readonly [
        ...{ [Index in keyof Results]: PromiseLike<Results[Index]> },
    ],
): Promise<Results>;
export async function allInOrder(
    waits: readonly PromiseLike<unknown>[],
): Promise<readonly unknown[]> {
    const outcomes = await Promise.allSettled(waits);
    return outcomes.map((outcome) => {
        if (outcome.status === 'rejected') throw outcome.reason;
        return outcome.value;
    });
}
