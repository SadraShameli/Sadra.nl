import { Landmark, Wallet } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Badge } from '~/components/ui/badge';
import { SkeletonText } from '~/components/ui/skeleton';
import {
    CredentialRegistry,
    CredentialRole,
} from '~/lib/accounting/credentials/index';

export function ActiveConnectionNote({
    credential,
    isLoading,
    role,
}: {
    credential: undefined | { kind: string; label: string };
    isLoading: boolean;
    role: CredentialRole;
}) {
    const t = useTranslations('accounting.connections.active');
    const Icon = role === CredentialRole.Accounting ? Landmark : Wallet;
    const provider =
        credential &&
        (CredentialRegistry.instance.get(credential.kind)?.label ??
            credential.kind);
    return (
        <span
            aria-busy={isLoading || undefined}
            className="inline-flex min-h-7 max-w-full min-w-0 items-center gap-2"
        >
            <Icon aria-hidden className="size-4 shrink-0" />
            {!isLoading && !credential ? (
                t(`unset.${role}`)
            ) : (
                <>
                    <span className="text-xs">{t(`set.${role}`)}</span>
                    {isLoading ? (
                        <SkeletonText className="w-32" />
                    ) : (
                        <>
                            <bdi className="font-medium text-ink">
                                {provider}
                            </bdi>
                            {credential?.label &&
                                credential.label !== provider && (
                                    <Badge
                                        variant="secondary"
                                        className="min-w-0 shrink font-medium"
                                    >
                                        <bdi className="truncate">
                                            {credential.label}
                                        </bdi>
                                    </Badge>
                                )}
                        </>
                    )}
                </>
            )}
        </span>
    );
}
