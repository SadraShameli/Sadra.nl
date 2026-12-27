import type {
    AccountEventKind,
    FeeKind,
    PayoutStatus,
} from '~/lib/prop-accounts';
import type { AccountsText } from '~/lib/prop-accounts/core';

export function accountEventKindLabel(
    { t }: AccountsText,
    kind: AccountEventKind,
): string {
    return t(`accountEventKind.${kind}`);
}

export function feeKindLabel({ t }: AccountsText, kind: FeeKind): string {
    return t(`feeKind.${kind}`);
}

export function payoutStatusLabel(
    { t }: AccountsText,
    status: PayoutStatus,
): string {
    return t(`payoutStatus.${status}`);
}
