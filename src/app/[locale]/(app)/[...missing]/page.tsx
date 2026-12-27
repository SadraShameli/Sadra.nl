import type { Instant } from 'next';

import { notFound } from 'next/navigation';

import { preloadSerif } from '~/lib/site/serifFont';

export { notFoundMetadata as generateMetadata } from '~/lib/site/notFoundMetadata';

export const instant: Instant = false;

export default function MissingPage(): never {
    preloadSerif();
    notFound();
}
