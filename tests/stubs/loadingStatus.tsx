export function LoadingStatus({
    children,
    isWaiting = true,
}: {
    readonly children: string;
    readonly isWaiting?: boolean;
}) {
    return <span role="status">{isWaiting ? children : ''}</span>;
}
