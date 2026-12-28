export function spokenName(label: string, shown: string | undefined): string {
    if (shown === undefined) return label;
    return shown.startsWith(label) ? shown : `${label}: ${shown}`;
}
