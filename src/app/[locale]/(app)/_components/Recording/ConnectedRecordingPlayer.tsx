import { TRPCReactProvider } from '~/trpc/react';

import { RecordingPlayer } from './RecordingPlayer';

export default function ConnectedRecordingPlayer() {
    return (
        <TRPCReactProvider>
            <RecordingPlayer />
        </TRPCReactProvider>
    );
}
