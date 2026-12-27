export function databaseUrl(): string {
    const url = process.env.DATABASE_URL ?? '';
    if (!URL.canParse(url)) {
        throw new Error('DATABASE_URL is missing or is not an address.');
    }
    return url;
}
