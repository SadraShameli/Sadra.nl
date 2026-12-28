export type PublicSiteOrigin = `${'http' | 'https'}://${string}`;

export function getPublicSiteOrigin(): PublicSiteOrigin {
    const rawServerUrl = process.env.NEXT_PUBLIC_SERVER_URL;
    const explicit = rawServerUrl?.trim();
    const configuredUrl =
        explicit === undefined || explicit === ''
            ? `http://localhost:${process.env.PORT ?? 3200}`
            : explicit;
    const { origin } = new URL(configuredUrl);
    if (!isPublicSiteOrigin(origin)) {
        throw new TypeError(
            'NEXT_PUBLIC_SERVER_URL must start with http:// or https://',
        );
    }
    return origin;
}

function isPublicSiteOrigin(origin: string): origin is PublicSiteOrigin {
    return origin.startsWith('http://') || origin.startsWith('https://');
}
