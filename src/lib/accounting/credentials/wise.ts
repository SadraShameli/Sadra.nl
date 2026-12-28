import {
    CredentialKind,
    CredentialRole,
    MetaFieldType,
} from '~/lib/accounting/credentials/CredentialKind';
import { CredentialRegistry } from '~/lib/accounting/credentials/registry';

CredentialRegistry.instance.register({
    id: CredentialKind.Wise,
    label: 'Wise',
    metaFields: [
        {
            defaultValue: false,
            descriptionKey: 'wiseIncomingDescription',
            key: 'includeIncoming',
            labelKey: 'wiseIncoming',
            type: MetaFieldType.Boolean,
        },
        {
            defaultValue: false,
            key: 'sandbox',
            labelKey: 'wiseSandbox',
            type: MetaFieldType.Boolean,
        },
        {
            key: 'profileId',
            labelKey: 'wiseProfile',
            required: true,
            type: MetaFieldType.Select,
        },
    ],
    role: CredentialRole.Transactions,
    secret: {
        labelKey: 'wiseSecret',
        minLength: 16,
        placeholder: 'wise-…',
    },
    transactionSourceId: 'wise-api',
});
