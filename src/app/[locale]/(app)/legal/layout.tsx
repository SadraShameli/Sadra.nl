import { CapsulePage } from '~/components/CapsulePage';
import { preloadSerif } from '~/lib/site/serifFont';

export const ensureStatic = 'prefetch';

export default function LegalLayout({
    children,
}: LayoutProps<'/[locale]/legal'>) {
    preloadSerif();
    return <CapsulePage>{children}</CapsulePage>;
}
