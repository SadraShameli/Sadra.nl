'use client';

import { Bookmark } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type ComponentProps, type ComponentType, useState } from 'react';
import { toast } from 'sonner';

import { Button } from '~/components/ui/button';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '~/components/ui/popover';
import { errorMessage } from '~/lib/errorMessage';

import type { ScenarioStores } from './ScenarioStores';
import type { SavedScenarioRecord } from './urlState';

import { scenarioQueryOf, type ScenarioTool } from './scenarioTool';

interface SavedScenariosProperties {
    onLoad: (record: SavedScenarioRecord) => void;
    query: string;
    tool?: ScenarioTool;
}

type StoresView = ComponentType<ComponentProps<typeof ScenarioStores>>;

export default function SavedScenarios({
    onLoad,
    query,
    tool = null,
}: SavedScenariosProperties) {
    const t = useTranslations('propTools.savedScenarios');
    const [open, setOpen] = useState(false);
    const [Stores, setStores] = useState<null | StoresView>(null);

    const handleLoad = (record: SavedScenarioRecord) => {
        onLoad(record);
        setOpen(false);
    };

    const handleOpenChange = async (isOpen: boolean) => {
        if (isOpen && Stores === null) {
            try {
                const loaded = await loadStores();
                setStores(() => loaded);
            } catch (error) {
                toast.error(t('loadFailed', { error: errorMessage(error) }));
                return;
            }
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
                    onFocus={preloadStores}
                    onPointerEnter={preloadStores}
                    variant="outline"
                >
                    <Bookmark />
                    {t('title')}
                </Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-80">
                {Stores !== null && (
                    <Stores
                        onLoad={handleLoad}
                        query={scenarioQueryOf(query, tool)}
                        tool={tool}
                    />
                )}
            </PopoverContent>
        </Popover>
    );
}

async function loadStores(): Promise<StoresView> {
    const stores = await import('./ScenarioStores');
    return stores.ScenarioStores;
}

function preloadStores(): void {
    void Promise.allSettled([loadStores()]);
}
