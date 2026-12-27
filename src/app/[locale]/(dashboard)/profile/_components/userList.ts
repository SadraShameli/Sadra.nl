export const USERS_PAGE_SIZE = 200;

export const USERS_QUERY_KEY = ['admin', 'users'] as const;

export interface UserRow {
    createdAt: Date | string;
    email: string;
    id: string;
    image?: null | string | undefined;
    name: string;
    role?: null | string | undefined;
}
