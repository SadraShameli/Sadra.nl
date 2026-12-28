import { CapsulePage } from '~/components/CapsulePage';
import { SerifPreload } from '~/components/SerifPreload';
import { Backdrop } from '~/lib/site/atmosphere/Backdrop';

export const ensureStatic = 'prefetch';

export default function LegalLayout({
    children,
}: LayoutProps<'/[locale]/legal'>) {
    return (
        <CapsulePage backdrop={Backdrop.Halftone}>
            <SerifPreload />
            {children}
        </CapsulePage>
    );
}
