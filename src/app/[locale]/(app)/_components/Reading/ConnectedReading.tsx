import { TRPCReactProvider } from '~/trpc/react';

import ReadingSection from './Reading';

export default function ConnectedReading() {
    return (
        <TRPCReactProvider>
            <ReadingSection />
        </TRPCReactProvider>
    );
}
