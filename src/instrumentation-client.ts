import { startBrowserReports } from '~/lib/observability/browserReports';

void startBrowserReports();

export { reportRouterTransition as onRouterTransitionStart } from '~/lib/observability/browserReports';
