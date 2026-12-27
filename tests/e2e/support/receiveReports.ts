import { ReportReceiver } from '../../stubs/ReportReceiver';
import { REPORTS_PORT } from './testSites';

export default async function receiveReports(): Promise<() => Promise<void>> {
    const receiver = await ReportReceiver.start(REPORTS_PORT);
    return () => receiver.stop();
}
