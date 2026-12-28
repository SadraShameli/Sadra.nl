import {
    LINKED_TOOL_CATALOG,
    type ToolCatalogEntry,
    toolForPathname,
    ToolId,
} from '~/app/[locale]/(dashboard)/profile/prop-calculator/_components/toolCatalog';
import { type KeyValueStorage, localStorageOrNull } from '~/lib/browserStorage';
import { parseEnum } from '~/lib/utilities';

export const RECENT_TOOLS_LIMIT = 5;

const RECENT_TOOLS_KEY = 'propCalc.recentTools.v1';

export function readRecentTools(
    storage: KeyValueStorage | null = localStorageOrNull(),
): readonly ToolId[] {
    if (storage === null) return [];
    try {
        const raw = storage.getItem(RECENT_TOOLS_KEY);
        if (raw === null) return [];
        const stored: unknown = JSON.parse(raw);
        return Array.isArray(stored)
            ? knownTools(stored).slice(0, RECENT_TOOLS_LIMIT)
            : [];
    } catch {
        return [];
    }
}

export function recentToolLinks(
    ids: readonly ToolId[],
    catalog: readonly ToolCatalogEntry[] = LINKED_TOOL_CATALOG,
): readonly ToolCatalogEntry[] {
    return ids.flatMap((id) => {
        const entry = catalog.find((candidate) => candidate.id === id);
        return entry === undefined ? [] : [entry];
    });
}

export function recordToolVisit(
    pathname: string,
    storage: KeyValueStorage | null = localStorageOrNull(),
    toolAt: (pathname: string) => null | ToolCatalogEntry = toolForPathname,
): readonly ToolId[] {
    const recent = readRecentTools(storage);
    const entry = toolAt(pathname);
    if (storage === null || !entry?.hasPage) return recent;
    const next = withRecentTool(recent, entry.id);
    try {
        storage.setItem(RECENT_TOOLS_KEY, JSON.stringify(next));
    } catch {
        return recent;
    }
    return next;
}

export function withRecentTool(
    recent: readonly ToolId[],
    toolId: ToolId,
): readonly ToolId[] {
    return [toolId, ...recent.filter((id) => id !== toolId)].slice(
        0,
        RECENT_TOOLS_LIMIT,
    );
}

function knownTools(entries: readonly unknown[]): readonly ToolId[] {
    const known = entries.flatMap((entry) => {
        const tool =
            typeof entry === 'string' ? parseEnum(ToolId, entry) : null;
        return tool === null ? [] : [tool];
    });
    return [...new Set(known)];
}
