import {
    CredentialKind,
    CredentialRole,
    MetaFieldType,
} from '~/lib/accounting/credentials/CredentialKind';
import { CredentialRegistry } from '~/lib/accounting/credentials/registry';

CredentialRegistry.instance.register({
    accountingProviderId: 'moneybird',
    id: CredentialKind.Moneybird,
    label: 'Moneybird',
    metaFields: [
        {
            key: 'administrationId',
            labelKey: 'moneybirdAdministration',
            required: true,
            type: MetaFieldType.Select,
        },
    ],
    role: CredentialRole.Accounting,
    secret: {
        labelKey: 'moneybirdSecret',
        minLength: 16,
        placeholder: 'eyJxxx…',
    },
});
