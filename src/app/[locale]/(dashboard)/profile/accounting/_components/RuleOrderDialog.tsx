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
import { cn } from '~/lib/utilities';

import type { RuleView } from './RuleFormDialog';
import { RuleSearchText, useRuleSearchText } from './RuleSearchText';

const ROW_LAYOUT =
    'grid grid-cols-[2rem_2rem_minmax(0,1fr)] items-center gap-x-1 gap-y-0.5 px-(--dialog-pad) md:grid-cols-[2rem_2rem_minmax(0,1fr)_minmax(0,1.3fr)] md:gap-x-3';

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
    const labels = useTranslations('accounting.rules.list');
    const searchTextOf = useRuleSearchText();
    const [ordered, setOrdered] = useState(rules);
    const isDirty = ordered.some(({ id }, index) => id !== rules[index]?.id);
    return (
        <EditDialogContent
            className="overflow-hidden [--dialog-gap:0px] md:max-w-2xl"
            isDirty={isDirty}
            isSaving={false}
            onDiscard={onClose}
        >
            <DialogHeader className="pb-4 after:hidden">
                <DialogTitle>{t('title')}</DialogTitle>
                <DialogDescription>{t('description')}</DialogDescription>
            </DialogHeader>
            <div className="-mx-(--dialog-pad) min-h-0 [scrollbar-gutter:stable] overflow-y-auto overscroll-contain border-y border-line [--bars-above:0px] [--bars-below:0px] md:[--bars-above:2.25rem]">
                <div
                    aria-hidden
                    className={cn(
                        ROW_LAYOUT,
                        'sticky top-0 z-20 hidden h-9 border-b border-line bg-muted text-xs font-medium text-ink-muted md:grid',
                    )}
                >
                    <span className="col-start-2 text-center">#</span>
                    <span>{labels('match')}</span>
                    <span>{labels('counterpart')}</span>
                </div>

                <Sortable
                    getItemLabel={(rule) =>
                        t('identity', {
                            match: searchTextOf(rule),
                            counterpart: rule.display,
                        })
                    }
                    getItemValue={({ id }) => id}
                    onValueChange={setOrdered}
                    value={ordered}
                >
                    <SortableContent asChild>
                        <ol className="m-0 list-none divide-y divide-line-faint p-0 select-none">
                            {ordered.map((rule, index) => (
                                <SortableItem
                                    asChild
                                    key={rule.id}
                                    value={rule.id}
                                >
                                    <li>
                                        <SortableItemHandle
                                            aria-label={t('drag', {
                                                position: index + 1,
                                                counterpart: rule.display,
                                                match: searchTextOf(rule),
                                            })}
                                            className={cn(
                                                ROW_LAYOUT,
                                                'group/rule min-h-12 w-full py-2 text-left text-sm hover:bg-muted/60 focus-visible:-outline-offset-2! data-dragging:bg-muted',
                                            )}
                                        >
                                            <GripVertical
                                                aria-hidden
                                                className="size-4 justify-self-center text-ink-muted group-hover/rule:text-ink max-md:row-span-2"
                                            />
                                            <span className="text-center text-xs text-ink-muted tabular-nums max-md:row-span-2">
                                                {index + 1}
                                            </span>
                                            <RuleSearchText rule={rule} />
                                            <bdi className="min-w-0 wrap-anywhere text-ink-muted max-md:col-start-3 max-md:text-xs">
                                                {rule.display}
                                            </bdi>
                                        </SortableItemHandle>
                                    </li>
                                </SortableItem>
                            ))}
                        </ol>
                    </SortableContent>
                </Sortable>
            </div>
            <DialogFooter className="pt-4 before:hidden">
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
