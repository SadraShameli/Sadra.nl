import { Suspense } from 'react';

import type { LoopingVideo } from '~/lib/site/content';

import { getServerSession } from '~/lib/auth/server';

import { HeadphoneStage } from './HeadphoneStage';
import { LoadedRecordingPlayer } from './LoadedRecordingPlayer';
import { RecordingLogin } from './RecordingLogin';

export function RecordingSection({
    decorVideo,
}: {
    readonly decorVideo: LoopingVideo;
}) {
    return (
        <HeadphoneStage video={decorVideo}>
            <Suspense fallback={<RecordingLogin />}>
                <SessionRecordings />
            </Suspense>
        </HeadphoneStage>
    );
}

export async function SessionRecordings() {
    const session = await getServerSession();
    return session === null ? <RecordingLogin /> : <LoadedRecordingPlayer />;
}
