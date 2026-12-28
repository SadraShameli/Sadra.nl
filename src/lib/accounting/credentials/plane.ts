import {
    CredentialKind,
    CredentialRole,
} from '~/lib/accounting/credentials/CredentialKind';
import { CredentialRegistry } from '~/lib/accounting/credentials/registry';

CredentialRegistry.instance.register({
    descriptionKey: 'planeDescription',
    id: CredentialKind.Plane,
    label: 'Plane.com (CSV)',
    metaFields: [],
    requiresPayer: true,
    requiresSecret: false,
    role: CredentialRole.Transactions,
    transactionSourceId: 'plane-csv',
    transactionSourceKind: 'file',
});
