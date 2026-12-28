import type { LoopingVideo } from '~/lib/site/content';

import { HeadphoneStage } from './HeadphoneStage';
import { NearRecordingPlayer } from './NearRecordingPlayer';

export function RecordingSection({
    decorVideo,
}: {
    readonly decorVideo: LoopingVideo;
}) {
    return (
        <HeadphoneStage video={decorVideo}>
            <NearRecordingPlayer />
        </HeadphoneStage>
    );
}
