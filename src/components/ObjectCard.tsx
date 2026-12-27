import type { ReactNode, Ref } from 'react';

import type { EmphasisHeading } from '~/lib/site/content';

import { AnimatedPageTitle } from '~/components/AnimatedPageTitle';
import { Card } from '~/components/ui/card';

export enum ObjectCardSize {
    Compact = 'compact',
    Slim = 'slim',
    Wide = 'wide',
}

export function ObjectCard({
    children,
    eyebrow,
    heading,
    lead,
    object,
    refusals = 0,
    size,
    titleReference,
}: {
    readonly children: ReactNode;
    readonly eyebrow?: string;
    readonly heading: EmphasisHeading;
    readonly lead?: ReactNode;
    readonly object: ReactNode;
    readonly refusals?: number | undefined;
    readonly size: ObjectCardSize;
    readonly titleReference?: Ref<HTMLHeadingElement>;
}) {
    return (
        <Card
            className="object-card"
            data-refusal={refusalTurn(refusals)}
            data-size={size}
        >
            <div className="object-card__object">{object}</div>
            <header className="object-card__header">
                {eyebrow === undefined ? null : (
                    <p className="object-card__eyebrow">{eyebrow}</p>
                )}
                <AnimatedPageTitle
                    className="object-card__title"
                    heading={heading}
                    key={heading.emphasis}
                    ref={titleReference}
                />
                {lead === undefined ? null : (
                    <p className="object-card__lead">{lead}</p>
                )}
            </header>
            {children}
        </Card>
    );
}

function refusalTurn(refusals: number): 'even' | 'odd' | undefined {
    if (refusals === 0) return undefined;
    return refusals % 2 === 0 ? 'even' : 'odd';
}
