import {
    CredentialKind,
    CredentialRole,
} from '~/lib/accounting/credentials/CredentialKind';
import { CredentialRegistry } from '~/lib/accounting/credentials/registry';

CredentialRegistry.instance.register({
    descriptionKey: 'riseDescription',
    id: CredentialKind.Rise,
    label: 'Rise (CSV)',
    metaFields: [],
    requiresSecret: false,
    role: CredentialRole.Transactions,
    transactionSourceId: 'rise-csv',
    transactionSourceKind: 'file',
});
