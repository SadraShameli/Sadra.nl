import type { ReactNode } from 'react';

import InfoPopover from '~/components/ui/info-popover';
import { INFO_ROOM_CLASS } from '~/components/ui/info-room';

export function TextWithInfo({
    children,
    info,
    title,
}: {
    readonly children: ReactNode;
    readonly info?: ReactNode;
    readonly title: string;
}) {
    if (info === undefined) return <span>{children}</span>;
    return (
        <>
            <span className={INFO_ROOM_CLASS}>{children}</span>
            <InfoPopover isAfterText title={title}>
                {info}
            </InfoPopover>
        </>
    );
}
