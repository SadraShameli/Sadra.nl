import {
    reportRouterTransition,
    startBrowserReports,
} from '~/lib/observability/browser-reports';
import {
    hideFiguresInReport,
    isPrivateTool,
} from '~/lib/observability/figures';

const visit = { hadFigures: isPrivateTool(window.location.pathname) };

void startBrowserReports((client) => {
    client.addEventProcessor((report, { originalException }) => {
        if (visit.hadFigures) {
            hideFiguresInReport(
                report,
                originalException,
                window.location.pathname,
            );
        }
        return report;
    });
});

export function onRouterTransitionStart(
    ...transition: Parameters<typeof reportRouterTransition>
): Promise<void> {
    visit.hadFigures ||= isPrivateTool(transition[0]);
    return reportRouterTransition(...transition);
}
