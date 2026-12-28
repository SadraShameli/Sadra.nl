import { splitLocale } from './localePath';

export function currentPathname(): string {
    return splitLocale(window.location.pathname).pathname;
}
