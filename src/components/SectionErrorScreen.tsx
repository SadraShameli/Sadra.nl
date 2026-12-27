import { TriangleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { PageCrumb } from '~/app/[locale]/(dashboard)/_components/PageCrumb';
import { DashboardPage } from '~/components/dashboard';
import { ErrorNumber } from '~/components/ErrorNumber';
import { ErrorScreen } from '~/components/ErrorScreen';
import { PowerSwitch } from '~/components/objects';
import {
    SectionErrorScope,
    type SectionErrorScreenProperties,
} from '~/components/SectionError';
import { Alert, AlertDescription, AlertTitle } from '~/components/ui/alert';
import { Button } from '~/components/ui/button';

interface PanelErrorProperties {
    readonly errorNumber: null | string;
    readonly lead: string;
    readonly retry: () => void;
    readonly title: string;
}

export default function SectionErrorScreen({
    errorNumber,
    retry,
    scope,
    section,
}: SectionErrorScreenProperties) {
    const t = useTranslations('common.error');
    const title = t('panelTitle', { section });
    const notice = {
        errorNumber,
        heading: {
            before: t('sectionHeading.before', { section }),
            emphasis: t('sectionHeading.emphasis'),
        },
        lead: t('sectionLead', { scope }),
        retry,
    };
    switch (scope) {
        case SectionErrorScope.Dashboard: {
            return (
                <DashboardError
                    errorNumber={errorNumber}
                    lead={notice.lead}
                    retry={retry}
                    title={title}
                />
            );
        }
        case SectionErrorScope.Page: {
            return <ErrorScreen {...notice} object={PowerSwitch} />;
        }
        case SectionErrorScope.Panel: {
            return (
                <PanelError
                    errorNumber={errorNumber}
                    lead={notice.lead}
                    retry={retry}
                    title={title}
                />
            );
        }
    }
}

function DashboardError({
    errorNumber,
    lead,
    retry,
    title,
}: PanelErrorProperties) {
    const t = useTranslations('common.actions');

    return (
        <DashboardPage description={lead} title={title}>
            <PageCrumb name={title} />
            <ErrorNumber number={errorNumber} />
            <Button onClick={retry} type="button" variant="outline">
                {t('tryAgain')}
            </Button>
        </DashboardPage>
    );
}

function PanelError({
    errorNumber,
    lead,
    retry,
    title,
}: PanelErrorProperties) {
    const t = useTranslations('common.actions');

    return (
        <Alert variant="destructive">
            <TriangleAlert aria-hidden className="size-4" />
            <AlertTitle>{title}</AlertTitle>
            <AlertDescription>
                <p>{lead}</p>
                <ErrorNumber number={errorNumber} />
            </AlertDescription>
            <Button
                className="mt-3 ml-7"
                onClick={retry}
                size="sm"
                type="button"
                variant="outline"
            >
                {t('tryAgain')}
            </Button>
        </Alert>
    );
}
