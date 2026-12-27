import { startBrowserReports } from '~/lib/observability/browser-reports';
import { hideFiguresAt } from '~/lib/observability/figures';

void startBrowserReports((client) => {
    client.addEventProcessor((report, { originalException }) => {
        hideFiguresAt(originalException, window.location.pathname);
        return report;
    });
});

export { reportRouterTransition as onRouterTransitionStart } from '~/lib/observability/browser-reports';
