'use client';

import { TextWithInfo } from '~/components/TextWithInfo';

import {
    StatStripFrame,
    type StatStripItem,
    type StatStripProperties,
} from './StatStripFrame';

export {
    knownCaption,
    type StatStripItem,
    StatStripSize,
    StatTone,
} from './StatStripFrame';

export function StatStrip(properties: StatStripProperties) {
    return <StatStripFrame {...properties} labelOf={labelWithInfo} />;
}

function labelWithInfo({ info, label }: StatStripItem) {
    return (
        <TextWithInfo info={info} title={label}>
            {label}
        </TextWithInfo>
    );
}
