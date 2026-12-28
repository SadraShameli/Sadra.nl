'use client';

import { GripVertical } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import {
    EditDialogCancel,
    EditDialogContent,
} from '~/components/EditDialogContent';
import { Button } from '~/components/ui/button';
import {
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '~/components/ui/dialog';
import {
    Sortable,
    SortableContent,
    SortableItem,
    SortableItemHandle,
} from '~/components/ui/sortable';

import type { RuleView } from './RuleFormDialog';
import { RuleSearchText, useRuleSearchText } from './RuleSearchText';

export function RuleOrderDialog({
    onClose,
    onSave,
    rules,
}: {
    readonly onClose: () => void;
    readonly onSave: (orderedIds: string[]) => void;
    readonly rules: RuleView[];
}) {
    const t = useTranslations('accounting.rules.order');
    const searchTextOf = useRuleSearchText();
    const [ordered, setOrdered] = useState(rules);
    const isDirty = ordered.some(({ id }, index) => id !== rules[index]?.id);
    return (
        <EditDialogContent
            isDirty={isDirty}
            isSaving={false}
            onDiscard={onClose}
        >
            <DialogHeader>
                <DialogTitle>{t('title')}</DialogTitle>
                <DialogDescription>{t('description')}</DialogDescription>
            </DialogHeader>
            <Sortable
                getItemLabel={searchTextOf}
                getItemValue={({ id }) => id}
                onValueChange={setOrdered}
                value={ordered}
            >
                <SortableContent asChild>
                    <ol className="m-0 flex list-none flex-col gap-2 p-0">
                        {ordered.map((rule, index) => (
                            <SortableItem asChild key={rule.id} value={rule.id}>
                                <li className="flex items-center gap-2 rounded-md border border-line bg-card py-1 pr-3 pl-1 text-sm">
                                    <SortableItemHandle asChild>
                                        <Button
                                            aria-label={t('drag', {
                                                match: searchTextOf(rule),
                                            })}
                                            className="shrink-0 text-ink-muted"
                                            size="icon-sm"
                                            variant="ghost"
                                        >
                                            <GripVertical />
                                        </Button>
                                    </SortableItemHandle>
                                    <span className="w-6 shrink-0 text-right text-ink-muted tabular-nums">
                                        {index + 1}
                                    </span>
                                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                                        <RuleSearchText rule={rule} />
                                        <span className="wrap-anywhere text-ink-muted">
                                            <bdi>{rule.display}</bdi>
                                        </span>
                                    </span>
                                </li>
                            </SortableItem>
                        ))}
                    </ol>
                </SortableContent>
            </Sortable>
            <DialogFooter>
                <EditDialogCancel />
                <Button
                    disabled={!isDirty}
                    onClick={() => {
                        onSave(ordered.map(({ id }) => id));
                        onClose();
                    }}
                    type="button"
                >
                    {t('save')}
                </Button>
            </DialogFooter>
        </EditDialogContent>
    );
}
