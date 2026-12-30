import { LoadErrorNotice } from '~/components/LoadedContent';

import { useFailureText } from './useFailureText';

export function LoadFailure({
    noun,
    query: { error, refetch },
}: {
    readonly noun: string;
    readonly query: {
        readonly error: null | {
            readonly data?: unknown;
            readonly message: string;
        };
        readonly refetch: () => Promise<unknown>;
    };
}) {
    const failureText = useFailureText();
    const hasAnswer = error?.data !== undefined && error.data !== null;
    return (
        <LoadErrorNotice
            noun={noun}
            detail={hasAnswer ? failureText(error.message) : undefined}
            onRetry={() => void refetch()}
        />
    );
}
