import { TriangleAlert } from 'lucide-react';

import { Alert, AlertDescription } from '~/components/ui/alert';
import { Button } from '~/components/ui/button';
import { serverText } from '~/lib/i18n/serverText';
import { MISSING_PART_ID } from '~/lib/site/keepPresses';

export async function MissingPartNotice() {
    const { t } = await serverText('common');
    return (
        <Alert
            className="fixed inset-x-4 bottom-4 z-50 mx-auto w-auto max-w-md shadow-lg print:hidden"
            hidden
            id={MISSING_PART_ID}
            suppressHydrationWarning
            variant="destructive"
        >
            <TriangleAlert aria-hidden />
            <AlertDescription className="gap-3">
                {t('error.partMissing')}
                <Button
                    className="aria-busy:opacity-60"
                    size="sm"
                    suppressHydrationWarning
                    type="button"
                    variant="outline"
                >
                    {t('actions.tryAgain')}
                </Button>
            </AlertDescription>
        </Alert>
    );
}
