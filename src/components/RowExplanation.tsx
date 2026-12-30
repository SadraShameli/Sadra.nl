import { Info, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';

import { NoteList } from '~/components/NoteList';
import { Alert, AlertDescription, AlertTitle } from '~/components/ui/alert';

export function RowExplanation({
    title,
    reasons,
    children,
    isInformational = false,
}: {
    readonly title: string;
    readonly reasons: readonly string[];
    readonly children?: ReactNode;
    readonly isInformational?: boolean;
}) {
    const Icon = isInformational ? Info : TriangleAlert;
    return (
        <Alert
            aria-label={title}
            role="group"
            className="border-0 bg-muted/60 text-sm whitespace-normal"
        >
            <Icon aria-hidden />
            <AlertTitle className="leading-snug">{title}</AlertTitle>
            <AlertDescription className="gap-2 wrap-anywhere text-ink-muted">
                {children}
                <NoteList notes={reasons} />
            </AlertDescription>
        </Alert>
    );
}
