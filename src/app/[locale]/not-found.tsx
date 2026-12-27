import { MAIN_CONTENT_ID } from '~/app/[locale]/(app)/_components/mainContent';
import { PageTitle } from '~/components/PageTitle';
import { Button } from '~/components/ui/button';
import { Link } from '~/lib/i18n/navigation';
import { serverText } from '~/lib/i18n/serverText';
import { routes } from '~/lib/site/routes';

export { notFoundMetadata as generateMetadata } from '~/lib/site/notFoundMetadata';

export default async function UnknownAddress() {
    const { t } = await serverText('site.notFound');
    const actions = await serverText('common.actions');
    return (
        <main
            className="flex flex-1 flex-col items-center justify-center gap-6 px-4 text-center"
            id={MAIN_CONTENT_ID}
        >
            <PageTitle className="m-0 type-display-page text-ink">
                {t('heading.before')} <em>{t('heading.emphasis')}</em>
            </PageTitle>
            <p className="m-0 text-ink-soft">{t('lead')}</p>
            <Button asChild>
                <Link href={routes.home}>{actions.t('backToHome')}</Link>
            </Button>
        </main>
    );
}
