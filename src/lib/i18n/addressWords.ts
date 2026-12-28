import { Locale } from './Locale';

interface Folder {
    readonly dutch: string;
    readonly inside: Folders;
}

type Folders = Readonly<Record<string, Folder>>;

type WordOf = (shared: string, dutch: string) => string;

const ANY_PART = /^\[[^\]]+\]$/u;
const EMPTY: Folders = {};

export const ADDRESS_WORDS: Folders = {
    'auth-error': folder('inlogfout'),
    contact: folder('contact'),
    'forgot-password': folder('wachtwoord-vergeten'),
    legal: folder('juridisch', {
        privacy: folder('privacybeleid'),
        terms: folder('gebruiksvoorwaarden'),
    }),
    login: folder('inloggen', {
        code: folder('code'),
        email: folder('e-mail'),
    }),
    profile: folder('profiel', {
        '[...missing]': folder('[...missing]'),
        account: folder('account'),
        accounting: folder('boekhouding', {
            connections: folder('koppelingen'),
            ledgers: folder('grootboek'),
            mutations: folder('mutaties'),
            rules: folder('boekingsregels'),
            runs: folder('imports', { '[id]': folder('[id]') }),
            transactions: folder('transacties'),
            visualizations: folder('visualisaties'),
        }),
        lifting: folder('krachttraining', {
            analytics: folder('analyse'),
            body: folder('lichaam'),
            exercises: folder('oefeningen', { '[slug]': folder('[slug]') }),
            goals: folder('doelen'),
            history: folder('geschiedenis'),
            log: folder('loggen'),
            programs: folder('programma', {
                '[slug]': folder('[slug]', { edit: folder('bewerken') }),
                new: folder('nieuw'),
            }),
            routines: folder('routines'),
            settings: folder('instellingen'),
            workouts: folder('trainingen', { '[id]': folder('[id]') }),
        }),
        'prop-calculator': folder('prop-calculator', {
            accounts: folder('accounts', {
                '[id]': folder('[id]', { edit: folder('bewerken') }),
                'copy-groups': folder('copy-groups'),
                edge: folder('edge'),
                firms: folder('firms'),
                import: folder('importeren'),
                ledger: folder('kasboek'),
                new: folder('nieuw'),
                'next-slot': folder('volgend-account'),
                review: folder('weekreview'),
                rounds: folder('rondes'),
                rulebook: folder('regelboek'),
            }),
            analysis: folder('analyse'),
            bankroll: folder('bankroll'),
            'cash-flow': folder('cashflow'),
            compare: folder('vergelijken'),
            'funded-optimizer': folder('optimizer'),
            'ladder-lab': folder('ladderlab'),
            live: folder('live-account'),
            'payout-planner': folder('payoutplanner'),
            planner: folder('planner'),
            'position-size': folder('positiegrootte'),
            rules: folder('planregels'),
            simulator: folder('simulator'),
            sizing: folder('sizing'),
            'strategy-lab': folder('strategielab'),
        }),
        resume: folder('cvs', {
            cv: folder('cv', {
                '[id]': folder('[id]'),
                new: folder('nieuw'),
            }),
        }),
        'sensor-hub': folder('sensor-hub'),
        'trade-checklist': folder('trade-checklist', {
            analytics: folder('analyse'),
            calendar: folder('kalender'),
            journal: folder('journal'),
            prep: folder('voorbereiding'),
        }),
        'trading-plans': folder('tradingplannen'),
        users: folder('gebruikers'),
    }),
    'reset-password': folder('nieuw-wachtwoord'),
    signup: folder('registreren'),
    'verify-request': folder('controleer-je-mail'),
};

export function addressTemplates(): Readonly<
    Record<string, Readonly<Record<Locale, string>>>
> {
    return Object.fromEntries(
        templatesIn(ADDRESS_WORDS).map((shared) => [
            shared,
            {
                [Locale.Dutch]: inOwnWords(shared, Locale.Dutch),
                [Locale.English]: shared,
            },
        ]),
    );
}

export function everyAddressWord(folders = ADDRESS_WORDS): readonly string[] {
    return Object.entries(folders).flatMap(([shared, { dutch, inside }]) => [
        shared,
        dutch,
        ...everyAddressWord(inside),
    ]);
}

export function inOwnWords(address: string, locale: Locale): string {
    return inWords(address, (shared, dutch) =>
        locale === Locale.Dutch ? dutch : shared,
    );
}

export function inSharedWords(address: string): string {
    return inWords(address, (shared) => shared);
}

function folder(dutch: string, inside = EMPTY): Folder {
    return { dutch, inside };
}

function folderOf(
    part: string,
    folders: Folders,
): readonly [string, Folder] | undefined {
    const entries = Object.entries(folders);
    return (
        entries.find(
            ([shared, { dutch }]) => shared === part || dutch === part,
        ) ?? entries.find(([shared]) => ANY_PART.test(shared))
    );
}

function inWords(address: string, wordOf: WordOf): string {
    const [path = ''] = address.split(/[?#]/u, 1);
    let folders = ADDRESS_WORDS;
    const parts = path.split('/').map((part) => {
        if (part === '') return part;
        const found = folderOf(part, folders);
        folders = found?.[1].inside ?? EMPTY;
        return found === undefined || ANY_PART.test(found[0])
            ? part
            : wordOf(found[0], found[1].dutch);
    });
    return `${parts.join('/')}${address.slice(path.length)}`;
}

function templatesIn(folders: Folders, parent = ''): readonly string[] {
    return Object.entries(folders).flatMap(([shared, { inside }]) => {
        const template = `${parent}/${shared}`;
        return [template, ...templatesIn(inside, template)];
    });
}
