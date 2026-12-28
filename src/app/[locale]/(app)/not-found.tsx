import { Compass } from '~/components/objects';
import { SerifPreload } from '~/components/SerifPreload';
import { StatusCode, StatusScreen } from '~/components/StatusScreen';
import { serverText } from '~/lib/i18n/serverText';

export { notFoundMetadata as generateMetadata } from '~/lib/site/notFoundMetadata';

export default async function NotFound() {
    const { t } = await serverText('site.notFound');
    return (
        <>
            <SerifPreload />
            <StatusScreen
                code={StatusCode.NotFound}
                heading={{
                    before: t('heading.before'),
                    emphasis: t('heading.emphasis'),
                }}
                lead={t('lead')}
                object={<Compass />}
            />
        </>
    );
}
