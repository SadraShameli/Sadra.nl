import { authClientOrNull } from '~/lib/auth/askAuth';

export async function preloadAuthForms(): Promise<void> {
    await Promise.allSettled([
        authClientOrNull(),
        import('~/lib/schemas/visitorFormResolvers'),
    ]);
}
