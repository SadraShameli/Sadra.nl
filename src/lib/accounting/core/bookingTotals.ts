import { Eur } from '~/lib/accounting/core/money';
import type { Booking } from '~/lib/accounting/core/types';

export interface BookedCents {
    readonly inCents: number;
    readonly outCents: number;
}

export interface BookingTotals {
    readonly inEur: number;
    readonly outEur: number;
    readonly resultEur: number;
}

export function bookingTotals(
    bookings: readonly Pick<Booking, 'amountEur' | 'direction'>[],
): BookingTotals {
    let moneyIn = Eur.zero();
    let moneyOut = Eur.zero();
    for (const { amountEur, direction } of bookings) {
        const amount = Eur.fromNumber(amountEur);
        if (direction === 'IN') moneyIn = Eur.add(moneyIn, amount);
        else moneyOut = Eur.add(moneyOut, amount);
    }
    return totalsOf(moneyIn, moneyOut);
}

export function totalsOfCents({
    inCents,
    outCents,
}: BookedCents): BookingTotals {
    return totalsOf(Eur.fromCents(inCents), Eur.fromCents(outCents));
}

function totalsOf(moneyIn: Eur, moneyOut: Eur): BookingTotals {
    return {
        inEur: Eur.toNumber(moneyIn),
        outEur: Eur.toNumber(moneyOut),
        resultEur: Eur.toNumber(Eur.subtract(moneyIn, moneyOut)),
    };
}
