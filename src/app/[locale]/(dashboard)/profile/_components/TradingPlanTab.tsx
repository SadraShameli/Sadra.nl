'use client';

import { Check, Copy, GripVertical, Pencil, Plus } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import {
    type ComponentProps,
    useEffect,
    useOptimistic,
    useRef,
    useState,
    useTransition,
} from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { PageCrumb } from '~/app/[locale]/(dashboard)/_components/PageCrumb';
import { ActionPlaceholder } from '~/app/[locale]/(dashboard)/profile/_components/ActionPlaceholder';
import { DefaultTradingPlanSetup } from '~/app/[locale]/(dashboard)/profile/trade-checklist/_components/DefaultTradingPlanSetup';
import { DashboardPage } from '~/components/dashboard';
import { FormDialog } from '~/components/FormDialog';
import { FormTextField } from '~/components/FormFields';
import { BlockableLink } from '~/components/NavigationBlocker';
import { PendingPage, useIsPagePending } from '~/components/PendingPage';
import { reportActionFailure } from '~/components/reportActionFailure';
import {
    deleteRowAction,
    linkRowAction,
    type RowAction,
    RowActionKind,
    RowActionsMenu,
} from '~/components/RowActionsMenu';
import { StatusRow, StatusTone } from '~/components/StatusRow';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { Card, CardContent } from '~/components/ui/card';
import { Dialog } from '~/components/ui/dialog';
import { SkeletonText } from '~/components/ui/skeleton';
import {
    Sortable,
    SortableContent,
    SortableItem,
    SortableItemHandle,
} from '~/components/ui/sortable';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '~/components/ui/table';
import { useIsClient } from '~/components/useIsClient';
import { useOnLeave } from '~/components/useOnLeave';
import { pageOwner } from '~/lib/auth/pageOwner';
import { type ActionRefusal, answerOf } from '~/lib/auth/refusedLogin';
import { Link } from '~/lib/i18n/navigation';
import type { MessageKey } from '~/lib/i18n/Translator';
import { useText } from '~/lib/i18n/useText';
import {
    type CreateTradingPlanInput,
    tradingPlanCreationSchema,
} from '~/lib/schemas/trading';
import { routes, withQuery } from '~/lib/site/routes';
import {
    cloneTradingPlan,
    createTradingPlan,
    deleteTradingPlan,
    reorderTradingPlans,
    setActiveTradingPlan,
} from '~/lib/trading/actions';
import { isStarterPlan } from '~/lib/trading/planText';
import type { TradingPlanRow } from '~/lib/trading/types';
import { zodResolver } from '~/lib/zodResolver';

import { PlanEditor } from './PlanEditor';

const PLAN_SUCCESSES: Readonly<
    Partial<Record<string, MessageKey<'profile.plans.successes'>>>
> = {
    plan_activated: 'plan_activated',
    plan_cloned: 'plan_cloned',
    plan_created: 'plan_created',
    plan_saved: 'plan_saved',
};

const PLAN_FAILURES: Readonly<
    Partial<Record<string, MessageKey<'profile.plans.failures'>>>
> = {
    plan_last_remaining: 'plan_last_remaining',
    plan_name_required: 'plan_name_required',
    plan_not_found: 'plan_not_found',
};

const PENDING_PLAN_ROWS = 3;

interface PageTexts {
    readonly description: string;
    readonly title: string;
}

interface PlanActions {
    readonly onActivate: (planId: string) => void;
    readonly onDelete: (planId: string) => void;
    readonly onDuplicate: (plan: TradingPlanRow) => void;
    readonly onReorder: (orderedIds: string[]) => void;
}

interface ShownPlan extends TradingPlanRow {
    readonly isCopy?: true;
    readonly isWaiting?: true;
}

type PlanListChange = (plans: ShownPlan[]) => ShownPlan[];

const NO_ACTIONS: PlanActions = {
    onActivate: () => undefined,
    onDelete: () => undefined,
    onDuplicate: () => undefined,
    onReorder: () => undefined,
};

export function PendingTradingPlans(page: PageTexts) {
    const { t } = useText('profile.plans');
    return (
        <DashboardPage
            {...page}
            actions={
                <>
                    <ChecklistLink />
                    <ActionPlaceholder label={t('new')} />
                </>
            }
        >
            <PendingPlanTable />
        </DashboardPage>
    );
}

export function TradingPlanTab({
    plans,
    ...page
}: PageTexts & { readonly plans: TradingPlanRow[] }) {
    const editor = useText('profile.planEditor');
    const checklist = useText('tradeChecklist');
    const editingId = useSearchParams().get('plan');
    const editing = plans.find((plan) => plan.id === editingId);
    usePlanToast();

    if (editing === undefined) return <PlanListPage {...page} plans={plans} />;
    return (
        <DashboardPage
            backLink={{
                href: routes.profile.tradingPlans,
                label: page.title,
            }}
            description={editor.t(
                isStarterPlan(checklist, editing)
                    ? 'starterNote'
                    : editing.isActive
                      ? 'activeNote'
                      : 'inactiveNote',
            )}
            title={<bdi>{editing.name}</bdi>}
        >
            <PageCrumb name={editing.name} />
            <PlanEditor
                key={`${editing.id}:${editing.updatedAt.toISOString()}`}
                plan={editing}
            />
        </DashboardPage>
    );
}

function activatePlan(plans: ShownPlan[], planId: string): ShownPlan[] {
    return plans.map((plan) => ({
        ...plan,
        isActive: plan.id === planId,
        ...(plan.id === planId && { isWaiting: true }),
    }));
}

function ChecklistLink() {
    const { t } = useText('profile.plans');
    return (
        <Button asChild variant="outline">
            <BlockableLink href={routes.tradeChecklist.index}>
                {t('checklist')}
            </BlockableLink>
        </Button>
    );
}

function DragHandle({
    label,
    ...properties
}: ComponentProps<typeof Button> & { readonly label?: string }) {
    return (
        <Button
            {...properties}
            aria-hidden={label === undefined || undefined}
            aria-label={label}
            className="relative z-1 -mx-2 touch-none text-ink-muted"
            size="icon-sm"
            tabIndex={label === undefined ? -1 : undefined}
            type="button"
            variant="ghost"
        >
            <GripVertical />
        </Button>
    );
}

function PendingPlanRow() {
    return (
        <TableRow>
            <TableCell>
                <DragHandle />
            </TableCell>
            <TableCell>
                <SkeletonText className="w-36" />
                <p className="m-0 text-xs md:hidden">
                    <SkeletonText className="w-28" />
                </p>
            </TableCell>
            <TableCell className="max-md:hidden" />
            <TableCell className="max-md:hidden">
                <SkeletonText className="w-32" />
            </TableCell>
            <TableCell>
                <span className="block size-8" />
            </TableCell>
        </TableRow>
    );
}

function PendingPlanTable() {
    return (
        <PendingPage>
            <PlanTable actions={NO_ACTIONS} plans={[]} />
        </PendingPage>
    );
}

function planHref({ id }: TradingPlanRow) {
    return withQuery(routes.profile.tradingPlans, { plan: id });
}

function PlanListPage({
    plans,
    ...page
}: PageTexts & { readonly plans: TradingPlanRow[] }) {
    const { t } = useText('profile.plans');
    const checklist = useText('tradeChecklist');
    const [displayedPlans, applyOptimisticChange] = useOptimistic(
        plans,
        (current: ShownPlan[], change: PlanListChange) => change(current),
    );
    const [isAdding, setIsAdding] = useState(false);
    useOnLeave(() => setIsAdding(false));
    const form = useForm<CreateTradingPlanInput>({
        defaultValues: { name: '' },
        resolver: zodResolver(tradingPlanCreationSchema),
    });
    const [isCreating, startCreate] = useTransition();
    const [, startPlanAction] = useTransition();
    const starter = displayedPlans.find(
        (plan) => plan.isActive && isStarterPlan(checklist, plan),
    );

    const act = (
        change: PlanListChange,
        run: () => Promise<ActionRefusal | undefined>,
        failure: MessageKey<'profile.plans.requestFailures'>,
        onDone?: () => void,
    ) => {
        startPlanAction(async () => {
            applyOptimisticChange(change);
            try {
                await answerOf(run());
                onDone?.();
            } catch (error) {
                reportActionFailure(error, t(`requestFailures.${failure}`));
            }
        });
    };

    const actions: PlanActions = {
        onActivate: (planId) =>
            act(
                (current) => activatePlan(current, planId),
                () => setActiveTradingPlan({ planId }, pageOwner()),
                'activate',
            ),
        onDelete: (planId) =>
            act(
                (current) => withoutPlan(current, planId),
                () => deleteTradingPlan({ planId }, pageOwner()),
                'delete',
                () => toast.success(t('successes.plan_deleted')),
            ),
        onDuplicate: (plan) => {
            const copy: ShownPlan = {
                ...plan,
                createdAt: new Date(),
                id: crypto.randomUUID(),
                isActive: false,
                isCopy: true,
                name: checklist.t('plan.copyName', { name: plan.name }),
                sortOrder: 0,
                updatedAt: new Date(),
            };
            act(
                (current) => [copy, ...current],
                () => cloneTradingPlan({ planId: plan.id }, pageOwner()),
                'duplicate',
            );
        },
        onReorder: (orderedIds) =>
            act(
                (current) => reorderPlans(current, orderedIds),
                () => reorderTradingPlans({ orderedIds }, pageOwner()),
                'reorder',
            ),
    };

    const create = ({ name }: CreateTradingPlanInput) => {
        startCreate(async () => {
            try {
                await answerOf(createTradingPlan({ name }, pageOwner()));
            } catch (error) {
                reportActionFailure(error, t('requestFailures.create'));
            }
        });
    };

    return (
        <DashboardPage
            {...page}
            actions={
                <>
                    <ChecklistLink />
                    <Button onClick={() => setIsAdding(true)} type="button">
                        <Plus />
                        {t('new')}
                    </Button>
                </>
            }
        >
            {displayedPlans.length === 0 ? (
                <DefaultTradingPlanSetup>
                    <PendingPlanTable />
                </DefaultTradingPlanSetup>
            ) : (
                <div className="flex flex-col gap-6">
                    <PlanTable actions={actions} plans={displayedPlans} />
                    {starter !== undefined && (
                        <StatusRow
                            actions={
                                <Button asChild size="sm" variant="outline">
                                    <Link href={planHref(starter)}>
                                        {t('starterAction')}
                                    </Link>
                                </Button>
                            }
                            detail={t('starterDetail')}
                            title={t('starterTitle', { name: starter.name })}
                            tone={StatusTone.Neutral}
                        />
                    )}
                </div>
            )}

            <Dialog onOpenChange={setIsAdding} open={isAdding}>
                <FormDialog
                    description={t('newDescription')}
                    form={form}
                    onCancel={() => setIsAdding(false)}
                    onSubmit={create}
                    pending={isCreating}
                    pendingLabel={t('creating')}
                    submitLabel={t('new')}
                    title={t('new')}
                >
                    <FormTextField
                        control={form.control}
                        label={t('name')}
                        name="name"
                        placeholder={t('namePlaceholder')}
                    />
                </FormDialog>
            </Dialog>
        </DashboardPage>
    );
}

function PlanRow({
    actions,
    isOnly,
    plan,
}: {
    readonly actions: PlanActions;
    readonly isOnly: boolean;
    readonly plan: ShownPlan;
}) {
    const { format, t } = useText('profile.plans');
    const href = planHref(plan);
    const isBusy = plan.isWaiting === true;
    const isClient = useIsClient();
    const updated = isClient ? (
        format.dateTime(plan.updatedAt)
    ) : (
        <SkeletonText className="w-32" />
    );

    return (
        <SortableItem
            asChild
            disabled={plan.isCopy === true}
            value={plan.id}
        >
            <TableRow
                className="app-profile__plan-row relative bg-card data-dragging:z-10"
                data-state={plan.isActive ? 'active' : undefined}
            >
                {!isOnly && (
                    <TableCell>
                        <SortableItemHandle asChild>
                            <DragHandle
                                label={t('reorder', { name: plan.name })}
                            />
                        </SortableItemHandle>
                    </TableCell>
                )}
                <TableCell>
                    {plan.isCopy === true ? (
                        <span className="font-medium wrap-anywhere text-ink">
                            <bdi>{plan.name}</bdi>
                        </span>
                    ) : (
                        <Link
                            className="font-medium wrap-anywhere text-ink after:absolute after:inset-0"
                            href={href}
                        >
                            <bdi>{plan.name}</bdi>
                        </Link>
                    )}
                    <p className="m-0 text-xs text-ink-muted tabular-nums md:hidden">
                        {updated}
                    </p>
                    {plan.isActive && (
                        <Badge className="mt-1.5 md:hidden">
                            {t('active')}
                        </Badge>
                    )}
                </TableCell>
                <TableCell className="max-md:hidden">
                    {plan.isActive && <Badge>{t('active')}</Badge>}
                </TableCell>
                <TableCell className="whitespace-nowrap text-ink-muted tabular-nums max-md:hidden">
                    {updated}
                </TableCell>
                <TableCell>
                    <div className="relative z-1 -mr-2">
                        <RowActionsMenu
                            actions={[
                                linkRowAction({
                                    href,
                                    icon: Pencil,
                                    label: t('edit'),
                                }),
                                ...(plan.isActive
                                    ? []
                                    : [
                                          {
                                              icon: Check,
                                              isDisabled: isBusy,
                                              kind: RowActionKind.Select,
                                              label: t('activate'),
                                              onSelect: () =>
                                                  actions.onActivate(plan.id),
                                          } satisfies RowAction,
                                      ]),
                                {
                                    icon: Copy,
                                    isDisabled: isBusy,
                                    kind: RowActionKind.Select,
                                    label: t('duplicate'),
                                    onSelect: () => actions.onDuplicate(plan),
                                },
                                ...(isOnly
                                    ? []
                                    : [
                                          deleteRowAction({
                                              description:
                                                  t('deleteDescription'),
                                              isDisabled: isBusy,
                                              onDelete: () =>
                                                  actions.onDelete(plan.id),
                                              title: t('deleteTitle', {
                                                  name: plan.name,
                                              }),
                                          }),
                                      ]),
                            ]}
                            isPending={plan.isCopy === true}
                            label={plan.name}
                        />
                    </div>
                </TableCell>
            </TableRow>
        </SortableItem>
    );
}

function PlanTable({
    actions,
    plans,
}: {
    readonly actions: PlanActions;
    readonly plans: ShownPlan[];
}) {
    const { t } = useText('profile.plans');
    const isPending = useIsPagePending();
    const isSortable = isPending || plans.length > 1;
    return (
        <Sortable
            getItemLabel={(id) =>
                plans.find((plan) => plan.id === id)?.name ?? t('plan')
            }
            onValueChange={actions.onReorder}
            value={plans.map((plan) => plan.id)}
        >
            <Card className="app-profile__trading-plans">
                <CardContent>
                    <div data-slot="data-table">
                        <div
                            className="overflow-hidden border"
                            data-slot="data-table-frame"
                        >
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        {isSortable && (
                                            <TableHead className="w-8">
                                                <span className="sr-only">
                                                    {t('order')}
                                                </span>
                                            </TableHead>
                                        )}
                                        <TableHead className="w-full">
                                            {t('plan')}
                                        </TableHead>
                                        <TableHead className="max-md:hidden">
                                            {t('status')}
                                        </TableHead>
                                        <TableHead className="max-md:hidden">
                                            {t('updated')}
                                        </TableHead>
                                        <TableHead>
                                            <span className="sr-only">
                                                {t('actions')}
                                            </span>
                                        </TableHead>
                                    </TableRow>
                                </TableHeader>
                                <SortableContent asChild>
                                    <TableBody>
                                        {isPending &&
                                            Array.from(
                                                { length: PENDING_PLAN_ROWS },
                                                (_, index) => (
                                                    <PendingPlanRow
                                                        key={index}
                                                    />
                                                ),
                                            )}
                                        {plans.map((plan) => (
                                            <PlanRow
                                                actions={actions}
                                                isOnly={!isSortable}
                                                key={plan.id}
                                                plan={plan}
                                            />
                                        ))}
                                    </TableBody>
                                </SortableContent>
                            </Table>
                        </div>
                    </div>
                </CardContent>
            </Card>
        </Sortable>
    );
}

function reorderPlans(plans: ShownPlan[], orderedIds: string[]): ShownPlan[] {
    const position = new Map(orderedIds.map((id, index) => [id, index]));
    return plans
        .map((plan) => ({
            ...plan,
            sortOrder: position.get(plan.id) ?? plan.sortOrder,
        }))
        .toSorted((a, b) => a.sortOrder - b.sortOrder);
}

function usePlanToast(): void {
    const { t } = useText('profile.plans');
    const searchParameters = useSearchParams();
    const toastedReference = useRef<null | string>(null);

    useEffect(() => {
        const success = searchParameters.get('success');
        const error = searchParameters.get('error');
        const successKey = success ? PLAN_SUCCESSES[success] : undefined;
        const failureKey = error ? PLAN_FAILURES[error] : undefined;
        if (!successKey && !failureKey) {
            toastedReference.current = null;
            return;
        }

        const key = searchParameters.toString();
        if (toastedReference.current === key) return;
        toastedReference.current = key;

        if (successKey) toast.success(t(`successes.${successKey}`));
        if (failureKey) toast.error(t(`failures.${failureKey}`));

        const sp = new URLSearchParams(key);
        if (successKey) sp.delete('success');
        if (failureKey) sp.delete('error');
        window.history.replaceState(
            null,
            '',
            sp.size === 0 ? window.location.pathname : `?${sp.toString()}`,
        );
    }, [searchParameters, t]);
}

function withoutPlan(plans: ShownPlan[], planId: string): ShownPlan[] {
    const left = plans.filter(({ id }) => id !== planId);
    const [next] = left
        .filter(({ isCopy }) => isCopy !== true)
        .toSorted((a, b) => a.sortOrder - b.sortOrder || (a.id < b.id ? -1 : 1));
    const isActiveGone = plans.some(
        ({ id, isActive }) => id === planId && isActive,
    );
    return isActiveGone && next !== undefined
        ? left.map((plan) => ({ ...plan, isActive: plan.id === next.id }))
        : left;
}
