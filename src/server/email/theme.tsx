import { Link, Section, Text } from 'react-email';

import { SITE_OWNER_NAME } from '~/lib/site/content';
import { SITE_NAME } from '~/lib/site/siteName';

import type { MailTheme } from './mail-theme';

export interface FrameDetails {
    readonly settings?: { readonly href: string; readonly label: string };
    readonly site: string;
}

interface FrameProperties {
    readonly details: FrameDetails;
}

const BUTTON =
    'block rounded-full px-6 py-3 text-center text-sm font-semibold text-on-camel no-underline';

export const DANGER_BUTTON = `${BUTTON} bg-danger`;

export const theme = {
    colors: {
        camel: { day: '#6b5442', night: '#cbb89a' },
        danger: { day: '#c10007', night: '#ff6467' },
        ground: { day: '#ffffff', night: '#000000' },
        ink: { day: '#000000', night: '#fafafa' },
        'ink-muted': { day: '#666666', night: '#cecece' },
        'ink-soft': { day: '#171717', night: '#ededed' },
        line: { day: '#dfdfdf', night: '#262626' },
        'line-faint': { day: '#ebebeb', night: '#262626' },
        'on-camel': { day: '#ffffff', night: '#100d0a' },
        surface: { day: '#ffffff', night: '#000000' },
        'surface-high': { day: '#f2f2f2', night: '#1d1d1d' },
    },
    looks: {
        body: 'm-0 bg-ground font-sans text-ink',
        button: `${BUTTON} bg-camel`,
        card: 'rounded-b-xl border border-t-0 border-solid border-line bg-surface px-9 pt-6 pb-10',
        code: 'my-2 font-mono text-3xl font-semibold tracking-[0.2em] text-ink',
        codeBox:
            'mt-8 rounded-xl border border-solid border-line bg-ground px-6 py-5 text-center',
        codeNote: 'm-0 text-xs text-ink-muted',
        codePrompt: 'm-0 text-sm/6 text-ink-soft',
        column: 'mx-auto max-w-[560px] px-4 py-10',
        page: 'bg-ground font-sans text-ink',
    },
    tailwind: {
        theme: {
            extend: {
                fontFamily: {
                    sans: [
                        'Geist',
                        'Helvetica Neue',
                        'Helvetica',
                        'Arial',
                        'sans-serif',
                    ],
                    serif: [
                        'Newsreader',
                        "'Iowan Old Style'",
                        'Georgia',
                        'serif',
                    ],
                },
            },
        },
    },
} satisfies MailTheme;

export function Foot({ details: { settings, site } }: FrameProperties) {
    const year = new Date().getFullYear();
    return (
        <>
            <Text className="m-0 mt-6 text-center text-xs text-ink-muted">
                {`© ${String(year)} ${SITE_OWNER_NAME}`}
            </Text>
            <Text className="m-0 mt-1 text-center text-xs text-ink-muted">
                <Link className="text-ink-muted underline" href={site}>
                    {SITE_NAME}
                </Link>
            </Text>
            {settings === undefined ? null : (
                <Text className="m-0 mt-1 text-center text-xs text-ink-muted">
                    <Link
                        className="text-ink-muted underline"
                        href={settings.href}
                    >
                        {settings.label}
                    </Link>
                </Text>
            )}
        </>
    );
}

export function Top({ details: { site } }: FrameProperties) {
    return (
        <Section className="rounded-t-xl border border-b-0 border-solid border-line bg-surface px-9 pt-8 pb-2">
            <Link
                className="font-serif text-2xl font-normal text-ink no-underline"
                href={site}
            >
                {SITE_NAME}
            </Link>
        </Section>
    );
}
