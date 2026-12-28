import {
    CredentialKind,
    type CredentialRole,
    type MetaFieldType,
} from '~/lib/accounting/credentials/CredentialKind';
import type { MessageKey } from '~/lib/i18n/Translator';
import { parseEnum } from '~/lib/utilities';

export interface CredentialDescriptor {
    readonly accountingProviderId?: string;
    readonly descriptionKey?: CredentialTextKey;
    readonly id: CredentialKind;
    readonly label: string;
    readonly metaFields: readonly CredentialMetaField[];
    readonly requiresPayer?: boolean;
    readonly requiresSecret?: boolean;
    readonly role: CredentialRole;
    readonly secret?: {
        labelKey: CredentialTextKey;
        minLength: number;
        placeholder?: string;
    };
    readonly transactionSourceId?: string;
    readonly transactionSourceKind?: 'api' | 'file';
}

export interface CredentialMetaField {
    defaultValue?: boolean | number | string;
    descriptionKey?: CredentialTextKey;
    key: string;
    labelKey: CredentialTextKey;
    placeholder?: string;
    required?: boolean;
    type: MetaFieldType;
}

export type CredentialTextKey =
    MessageKey<'accounting.connections.credentials'>;

export class CredentialRegistry {
    private static instanceValue: CredentialRegistry | null = null;

    static get instance(): CredentialRegistry {
        this.instanceValue ??= new CredentialRegistry();
        return this.instanceValue;
    }

    private readonly descriptors: Map<CredentialKind, CredentialDescriptor>;

    private constructor() {
        this.descriptors = new Map<CredentialKind, CredentialDescriptor>();
    }

    get(id: string): CredentialDescriptor | undefined {
        const kind = parseEnum(CredentialKind, id);
        return kind === null ? undefined : this.descriptors.get(kind);
    }

    list(): CredentialDescriptor[] {
        return this.descriptors.values().toArray();
    }

    listByRole(role: CredentialRole): CredentialDescriptor[] {
        return this.descriptors
            .values()
            .filter((d) => d.role === role)
            .toArray();
    }

    register(d: CredentialDescriptor): void {
        this.descriptors.set(d.id, d);
    }
}

export * from '~/lib/accounting/credentials/CredentialKind';
