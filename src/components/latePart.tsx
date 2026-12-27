'use client';

import { useTranslations } from 'next-intl';
import { type ComponentType, use, useState } from 'react';

import { useAskBeforeLeavingSite } from '~/components/NavigationBlocker';
import { SectionErrorScope } from '~/components/SectionError';
import { StatusRow, StatusTone } from '~/components/StatusRow';
import { Button } from '~/components/ui/button';
import { reportError } from '~/lib/observability/browserReports';

interface LoadedPart<Properties> {
    readonly default: ComponentType<Properties>;
}

type LoadPart<Properties> = () => Promise<ComponentType<Properties>>;

export function latePart<Properties extends object>(
    load: LoadPart<Properties>,
): () => Promise<LoadedPart<Properties>> {
    return async () => ({
        default: (await partOrNull(load)) ?? missingPartOf(load),
    });
}

function MissingPartNotice({
    onTryAgain,
}: {
    readonly onTryAgain: () => void;
}) {
    const t = useTranslations('common');
    return (
        <StatusRow
            actions={
                <Button
                    onClick={onTryAgain}
                    size="sm"
                    type="button"
                    variant="outline"
                >
                    {t('actions.tryAgain')}
                </Button>
            }
            detail={t('error.sectionLead', { scope: SectionErrorScope.Panel })}
            title={t('error.globalTitle')}
            tone={StatusTone.Fail}
        />
    );
}

function missingPartOf<Properties extends object>(
    load: LoadPart<Properties>,
): ComponentType<Properties> {
    return function MissingPart(properties: Properties) {
        const [attempt, setAttempt] = useState<null | Promise<
            ComponentType<Properties> | null
        >>(null);
        const { ask } = useAskBeforeLeavingSite();
        const Part = attempt === null ? null : use(attempt);
        if (Part !== null) return <Part {...properties} />;
        const tryAgain = async () => {
            const next = partOrNull(load);
            setAttempt(next);
            if ((await next) === null && navigator.onLine)
                ask(() => window.location.reload());
        };
        return <MissingPartNotice onTryAgain={() => void tryAgain()} />;
    };
}

async function partOrNull<Properties extends object>(
    load: LoadPart<Properties>,
): Promise<ComponentType<Properties> | null> {
    try {
        return await load();
    } catch (error) {
        reportError(error);
        return null;
    }
}
