import { CapsulePage } from '~/components/CapsulePage';
import { SerifPreload } from '~/components/SerifPreload';

export const ensureStatic = 'prefetch';

export default function LegalLayout({
    children,
}: LayoutProps<'/[locale]/legal'>) {
    return (
        <CapsulePage>
            <SerifPreload />
            {children}
        </CapsulePage>
    );
}
