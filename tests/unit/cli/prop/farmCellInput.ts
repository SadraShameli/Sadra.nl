export function cellInput(id: string, risk = 300, refusedShare = 0) {
    return {
        id,
        plans: [
            {
                evalRisk: { dollars: risk },
                firm: 'lucid',
                fundedRisk: { dollars: 300 },
                variant: 'flex',
            },
        ],
        refusedShare,
    };
}
