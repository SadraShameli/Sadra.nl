import type { Metadata } from 'next';

import { EmailLink } from '~/lib/auth/EmailLink';
import { serverText } from '~/lib/i18n/serverText';
import { verifyRequestSearchSchema } from '~/lib/schemas/url';
import { preloadSerif } from '~/lib/site/serifFont';

import { LinkSent, type SentLink } from './LinkSent';

type SearchParams = PageProps<'/[locale]/verify-request'>['searchParams'];

export async function generateMetadata(): Promise<Metadata> {
    const { t } = await serverText('auth.verifyRequest');
    return { title: t('title') };
}

export default function VerifyRequestPage({
    searchParams,
}: {
    readonly searchParams: SearchParams;
}) {
    preloadSerif();
    return <LinkSent link={readSentLink(searchParams)} />;
}

async function readSentLink(searchParams: SearchParams): Promise<SentLink> {
    const { link } = verifyRequestSearchSchema.parse(await searchParams);
    return link === EmailLink.Verification
        ? EmailLink.Verification
        : EmailLink.SignIn;
}
