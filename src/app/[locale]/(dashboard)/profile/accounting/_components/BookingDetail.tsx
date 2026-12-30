import { Copy, Lock } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';

import {
    DetailList,
    type DetailListItem,
    DetailListLayout,
} from '~/components/DetailList';
import { RowExplanation } from '~/components/RowExplanation';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { useDisplayDateTime } from '~/components/useDisplayDateTime';
import type { Booking } from '~/lib/accounting/core/types';
import type { EarlierPosting } from '~/lib/accounting/runs/postedEarlier';
import { readErrorText } from '~/lib/i18n/ErrorText';
import { useErrorText } from '~/lib/i18n/useText';

import { ConversionNotes } from './ConversionNotes';
import { useFailureText } from './useFailureText';
import type { BookingPosting } from './useRunPosting';

export function BookingDetail({
    booking,
    earlier,
    hasReference,
    lock,
    posting,
}: {
    readonly booking: Booking;
    readonly earlier: EarlierPosting | undefined;
    readonly lock: string | undefined;
    readonly hasReference: boolean;
    readonly posting: BookingPosting | undefined;
}) {
    const t = useTranslations('accounting.bookings.table');
    const translateError = useErrorText();
    const formatDateTime = useDisplayDateTime();
    const items: DetailListItem[] = [];
    if (earlier)
        items.push(
            {
                id: 'earlier',
                label: t('postedEarlier'),
                value: formatDateTime(earlier.importedAt),
            },
            {
                id: 'ledger',
                label: t('earlierLedger'),
                value: <bdi>{earlier.ledger}</bdi>,
            },
        );
    if (booking.notes.length > 0)
        items.push({
            id: 'conversion',
            label: t('conversion'),
            value: <ConversionNotes notes={booking.notes} />,
        });
    if (posting?.externalId !== undefined)
        items.push({
            id: 'externalId',
            label: t('externalId'),
            value: posting.externalId,
        });
    if (hasReference)
        items.push({
            id: 'reference',
            label: t('reference'),
            value: <BookingReference value={booking.txnId} />,
        });
    return (
        <div className="grid min-w-0 gap-4 px-[var(--table-gutter,1rem)] py-4 text-sm whitespace-normal">
            {posting?.reason !== undefined && (
                <PostingIssue reason={posting.reason} txnId={booking.txnId} />
            )}
            {lock !== undefined &&
                posting?.reason === undefined &&
                earlier === undefined && (
                    <div className="flex items-center gap-2 text-sm text-ink-muted">
                        <Lock aria-hidden className="size-3.5 shrink-0" />
                        {translateError(lock)}
                    </div>
                )}
            {items.length > 0 && (
                <DetailList
                    layout={DetailListLayout.Grid}
                    items={items}
                    label={t('detailsOf', {
                        counterpart: booking.counterpartName,
                    })}
                />
            )}
        </div>
    );
}

function BookingReference({ value }: { readonly value: string }) {
    const t = useTranslations('accounting.bookings.table');
    async function copy() {
        try {
            await navigator.clipboard.writeText(value);
            toast.success(t('copied'));
        } catch {
            toast.error(t('copyFailed'));
        }
    }
    return (
        <span className="flex min-w-0 items-center gap-1">
            <bdi className="font-mono text-xs wrap-anywhere select-all">
                {value}
            </bdi>
            <Button
                type="button"
                className="-my-1 size-7 text-ink-muted"
                size="icon-xs"
                variant="capsule"
                aria-label={t('copyReference')}
                onClick={copy}
            >
                <Copy aria-hidden />
            </Button>
        </span>
    );
}

function PostingIssue({
    reason,
    txnId,
}: {
    readonly reason: string;
    readonly txnId: string;
}) {
    const t = useTranslations('accounting.bookings.table');
    const failureText = useFailureText();
    const duplicate = duplicateOf(reason, txnId);
    if (!duplicate)
        return (
            <RowExplanation
                title={t('checkBooking')}
                reasons={[failureText(reason)]}
            />
        );
    return (
        <RowExplanation
            title={t(
                duplicate.wasSent ? 'duplicateUnconfirmed' : 'duplicateTitle',
                { provider: duplicate.provider },
            )}
            reasons={[t('duplicateAction')]}
        >
            <span className="flex flex-wrap items-center gap-2">
                {t('matches')}
                {duplicate.ids.map((id, index) => (
                    <Badge
                        key={index}
                        variant="outline"
                        className="max-w-full font-mono font-normal wrap-anywhere whitespace-normal"
                    >
                        {id}
                    </Badge>
                ))}
            </span>
        </RowExplanation>
    );
}

function duplicateOf(message: string, txnId: string) {
    const outer = readErrorText(message);
    if (
        outer?.key !== 'accounting.posting.notSent' &&
        outer?.key !== 'accounting.posting.notFinished'
    )
        return null;
    const { label, reason } = outer.values;
    if (
        typeof label !== 'string' ||
        typeof reason !== 'object' ||
        reason.texts.length !== 1
    )
        return null;
    const [text] = reason.texts;
    const detail = text === undefined ? null : readErrorText(text);
    if (
        detail?.key !== 'accounting.posting.severalMutations' &&
        detail?.key !== 'accounting.posting.lateSecond'
    )
        return null;
    if (detail.values.txnId !== txnId || typeof detail.values.ids !== 'string')
        return null;
    const ids = detail.values.ids.split(', ');
    if (
        ids.length < 2 ||
        ids.some((id) => id === '') ||
        (detail.key === 'accounting.posting.severalMutations' &&
            detail.values.count !== String(ids.length))
    )
        return null;
    return {
        ids,
        provider: label,
        wasSent: outer.key === 'accounting.posting.notFinished',
    };
}
