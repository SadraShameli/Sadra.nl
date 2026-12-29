import { betterAuth } from 'better-auth';
import { admin, magicLink } from 'better-auth/plugins';
import { eq } from 'drizzle-orm';
import { headers } from 'next/headers';
import { after, connection } from 'next/server';
import { cache } from 'react';

import { developmentHosts } from '~/developmentHosts';
import { environment } from '~/environment';
import { nameNewAccount } from '~/lib/auth/accountName';
import {
    authAccountHooks,
    authAccountOptions,
} from '~/lib/auth/accountOptions';
import { authAuditHooks } from '~/lib/auth/AuditTrail';
import { authCookies } from '~/lib/auth/authCookies';
import { authLogger, logApiError } from '~/lib/auth/authLogger';
import {
    forgetMailTo,
    keepAuthMail,
    keepChosenMail,
} from '~/lib/auth/authMail';
import { authBackgroundTasks } from '~/lib/auth/backgroundTasks';
import { authBaseUrl } from '~/lib/auth/baseUrl';
import { captchaGuard } from '~/lib/auth/captchaGuard';
import { authCookiePrefix } from '~/lib/auth/cookiePrefix';
import { authDatabaseAdapter } from '~/lib/auth/databaseAdapter';
import { authEmailAndPasswordOptions } from '~/lib/auth/emailAndPasswordOptions';
import { emailCodeSecurity } from '~/lib/auth/emailCodeOptions';
import { EmailLink } from '~/lib/auth/EmailLink';
import {
    authEmailVerificationOptions,
    authMagicLinkOptions,
    authVerificationOptions,
} from '~/lib/auth/emailLinkOptions';
import { rememberBrowser } from '~/lib/auth/knownBrowser';
import { linkErrorRedirect } from '~/lib/auth/linkErrorRedirect';
import { FOR_NEWCOMERS } from '~/lib/auth/mailDoor';
import { type CodeEmailLink, withMailProof } from '~/lib/auth/mailProofs';
import { mailRequestLimit } from '~/lib/auth/mailRequestLimit';
import { mailText } from '~/lib/auth/mailText';
import { PAGE_OWNER_HEADER, sessionForPage } from '~/lib/auth/pageOwner';
import { adminPluginOptions } from '~/lib/auth/permissions';
import {
    authIpAddressOptions,
    authRateLimitOptions,
    sessionRateLimit,
} from '~/lib/auth/rateLimitOptions';
import { enforceRoleHierarchy } from '~/lib/auth/RoleHierarchy';
import { ROLE, ROOT_EMAIL } from '~/lib/auth/roles';
import { retireReplacedSession } from '~/lib/auth/sessionReplacement';
import { authUserOptions } from '~/lib/auth/userOptions';
import {
    AccountDeletionEmail,
    EmailChangeConfirmationEmail,
    EmailVerificationEmail,
    fullMailKinds,
    MagicLinkEmail,
    PasswordResetEmail,
    SignUpNotificationEmail,
} from '~/lib/email';
import { EmailKind } from '~/lib/email/EmailKind';
import { captureError } from '~/lib/observability/logger';
import { isWithinRateLimit } from '~/lib/observability/rate-limit';
import { secondsUntilReset } from '~/lib/observability/requestCounts';
import { asNobody, nameMember } from '~/lib/observability/serverReports';
import { routes } from '~/lib/site/routes';
import { getPublicSiteOrigin } from '~/lib/site/url';
import { db } from '~/server/db';
import { user as userTable } from '~/server/db/schemas/auth';
import { mailSettings } from '~/server/email/mail';

const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60;
export const SESSION_UPDATE_INTERVAL_SECONDS = 60 * 60;

const emailCode = emailCodeSecurity(environment.AUTH_SECRET, isWithinRateLimit);

export const auth = betterAuth({
    account: authAccountOptions,
    advanced: {
        backgroundTasks: authBackgroundTasks,
        cookiePrefix: authCookiePrefix,
        database: { joins: true },
        ipAddress: authIpAddressOptions,
        useSecureCookies: getPublicSiteOrigin().startsWith('https://'),
    },
    baseURL: authBaseUrl(
        environment.NEXT_PUBLIC_SERVER_URL,
        environment.NODE_ENV === 'development' ? developmentHosts() : [],
    ),
    database: authDatabaseAdapter(db),
    databaseHooks: {
        account: {
            create: {
                ...authAuditHooks.account.create,
                ...authAccountHooks.create,
            },
            update: authAccountHooks.update,
        },
        session: authAuditHooks.session,
        user: {
            ...authAuditHooks.user,
            create: {
                after: async (createdUser) => {
                    if (createdUser.email.toLowerCase() === ROOT_EMAIL) {
                        await db
                            .update(userTable)
                            .set({ role: ROLE.ROOT })
                            .where(eq(userTable.id, createdUser.id));
                    }
                    after(() =>
                        asNobody(async () => {
                            try {
                                await keepAuthMail(
                                    new SignUpNotificationEmail(
                                        ROOT_EMAIL,
                                        createdUser.id,
                                        createdUser.email,
                                        createdUser.name,
                                    ),
                                );
                            } catch (error: unknown) {
                                captureError(error, {
                                    fields: { userId: createdUser.id },
                                    tag: 'auth.signup.notify',
                                });
                            }
                        }),
                    );
                },
                before: nameNewAccount,
            },
            delete: { after: forgetMailTo },
        },
    },
    disabledPaths: emailCode.disabledPaths,
    emailAndPassword: authEmailAndPasswordOptions(async (to, url, request) => {
        await keepChosenMail(
            FOR_NEWCOMERS[EmailLink.PasswordReset],
            (kind) => new PasswordResetEmail(mailText(request), to, url, kind),
        );
    }),
    emailVerification: authEmailVerificationOptions(
        proveInBackground,
        (to, url, signUp, request) =>
            keepChosenMail(
                signUp === null
                    ? EmailKind.EmailChange
                    : FOR_NEWCOMERS[EmailLink.Verification],
                (kind) =>
                    new EmailVerificationEmail(
                        mailText(request, url),
                        to,
                        url,
                        signUp,
                        kind,
                    ),
            ),
    ),
    hooks: { after: retireReplacedSession, before: enforceRoleHierarchy },
    logger: authLogger,
    onAPIError: { errorURL: routes.auth.error, onError: logApiError },
    plugins: [
        magicLink(
            authMagicLinkOptions(proveInBackground, (to, url, code, request) =>
                keepChosenMail(
                    FOR_NEWCOMERS[EmailLink.SignIn],
                    (kind) =>
                        new MagicLinkEmail(
                            mailText(request),
                            to,
                            url,
                            code,
                            kind,
                        ),
                ),
            ),
        ),
        emailCode.plugin,
        emailCode.guard,
        linkErrorRedirect(),
        admin(adminPluginOptions),
        sessionRateLimit(isWithinRateLimit),
        // Before the mail limit, which counts what it lets through.
        captchaGuard(),
        mailRequestLimit({
            canSend: () => mailSettings() !== null,
            consume: isWithinRateLimit,
            fullKinds: () => fullMailKinds(db),
            secondsUntilReset,
        }),
        rememberBrowser(environment.AUTH_SECRET),
        authCookies(),
    ],
    rateLimit: authRateLimitOptions(environment.NODE_ENV === 'production'),
    secret: environment.AUTH_SECRET,
    session: {
        cookieCache: { enabled: false },
        expiresIn: SESSION_TTL_SECONDS,
        updateAge: SESSION_UPDATE_INTERVAL_SECONDS,
    },
    socialProviders: {
        ...(environment.AUTH_GOOGLE_ID &&
            environment.AUTH_GOOGLE_SECRET && {
                google: {
                    clientId: environment.AUTH_GOOGLE_ID,
                    clientSecret: environment.AUTH_GOOGLE_SECRET,
                },
            }),
        ...(environment.AUTH_GITHUB_ID &&
            environment.AUTH_GITHUB_SECRET && {
                github: {
                    clientId: environment.AUTH_GITHUB_ID,
                    clientSecret: environment.AUTH_GITHUB_SECRET,
                },
            }),
    },
    trustedOrigins: [getPublicSiteOrigin()],
    user: authUserOptions({
        confirmAccountDeletion: async (to, url, request) => {
            await keepChosenMail(
                EmailKind.AccountDeletion,
                (kind) =>
                    new AccountDeletionEmail(mailText(request), to, url, kind),
            );
        },
        confirmEmailChange: async (to, newEmail, url, request) => {
            await keepChosenMail(
                EmailKind.EmailChange,
                (kind) =>
                    new EmailChangeConfirmationEmail(
                        mailText(request),
                        to,
                        newEmail,
                        url,
                        kind,
                    ),
            );
        },
    }),
    verification: authVerificationOptions,
});

export type Session = typeof auth.$Infer.Session;

function proveInBackground(
    link: CodeEmailLink,
    email: string,
    token: string,
    keep: (code: string) => Promise<boolean>,
): Promise<void> {
    after(async () => {
        try {
            await withMailProof(auth, link, email, token, keep);
        } catch (error: unknown) {
            captureError(error, { tag: 'auth.mail' });
        }
    });
    return Promise.resolve();
}

export const getServerSession = cache(async () => {
    await connection();
    const requestHeaders = await headers();
    const session = sessionForPage(
        await auth.api.getSession({
            headers: requestHeaders,
            query: { disableRefresh: true },
        }),
        requestHeaders.get(PAGE_OWNER_HEADER),
    );
    if (session !== null) await nameMember(session.user.id);
    return session;
});
