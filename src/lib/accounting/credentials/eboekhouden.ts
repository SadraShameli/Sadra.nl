import {
    CredentialKind,
    CredentialRole,
    MetaFieldType,
} from '~/lib/accounting/credentials/CredentialKind';
import { CredentialRegistry } from '~/lib/accounting/credentials/registry';

CredentialRegistry.instance.register({
    accountingProviderId: 'eboekhouden',
    id: CredentialKind.EBoekhouden,
    label: 'eBoekhouden',
    metaFields: [
        {
            defaultValue: 'sadranl',
            descriptionKey: 'eboekhoudenSourceDescription',
            key: 'source',
            labelKey: 'eboekhoudenSource',
            placeholder: 'sadranl',
            type: MetaFieldType.Text,
        },
    ],
    role: CredentialRole.Accounting,
    secret: {
        labelKey: 'eboekhoudenSecret',
        minLength: 16,
        placeholder: 'eyJxxx…',
    },
});
