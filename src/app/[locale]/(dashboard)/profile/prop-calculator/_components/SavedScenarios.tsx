'use client';

import { Bookmark } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
    type ComponentProps,
    type ComponentType,
    Suspense,
    useState,
} from 'react';

import { latePart } from '~/components/latePart';
import { Button } from '~/components/ui/button';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '~/components/ui/popover';
import { Skeleton } from '~/components/ui/skeleton';
import { useOnLeave } from '~/components/useOnLeave';

import type { ScenarioStores } from './ScenarioStores';
import { scenarioQueryOf, type ScenarioTool } from './scenarioTool';
import type { SavedScenarioRecord } from './urlState';

interface SavedScenariosProperties {
    onLoad: (record: SavedScenarioRecord) => void;
    query: string;
    tool?: ScenarioTool;
}

type StoresView = ComponentType<ComponentProps<typeof ScenarioStores>>;

const loadStores = latePart(async () => {
    const stores = await import('./ScenarioStores');
    return stores.ScenarioStores;
});

export default function SavedScenarios({
    onLoad,
    query,
    tool = null,
}: SavedScenariosProperties) {
    const t = useTranslations('propTools.savedScenarios');
    const [open, setOpen] = useState(false);
    useOnLeave(() => setOpen(false));
    const [Stores, setStores] = useState<null | StoresView>(null);

    const handleLoad = (record: SavedScenarioRecord) => {
        onLoad(record);
        setOpen(false);
    };

    const handleOpenChange = async (isOpen: boolean) => {
        if (isOpen && Stores === null) {
            const stores = await loadStores();
            setStores(() => stores.default);
        }
        setOpen(isOpen);
    };

    return (
        <Popover
            onOpenChange={(isOpen) => void handleOpenChange(isOpen)}
            open={open}
        >
            <PopoverTrigger asChild>
                <Button
                    onFocus={() => void loadStores()}
                    onPointerEnter={() => void loadStores()}
                    variant="outline"
                >
                    <Bookmark />
                    {t('title')}
                </Button>
            </PopoverTrigger>
            <PopoverContent
                align="start"
                aria-label={t('title')}
                className="w-80"
            >
                <Suspense
                    fallback={
                        <Skeleton aria-busy="true" className="h-40 w-full" />
                    }
                >
                    {Stores !== null && (
                        <Stores
                            onLoad={handleLoad}
                            query={scenarioQueryOf(query, tool)}
                            tool={tool}
                        />
                    )}
                </Suspense>
            </PopoverContent>
        </Popover>
    );
}
