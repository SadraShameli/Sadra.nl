export enum ActionRefusal {
    LoginEnded = 'login-ended',
}

class LoginEndedError extends Error {
    constructor() {
        super('The server refused an action: the login of this page is over');
        this.name = 'LoginEndedError';
    }
}

const listeners = new Set<() => void>();

export async function answerOf<Answer>(
    action: Promise<ActionRefusal | Answer>,
): Promise<Answer> {
    const answer = await action;
    if (answer !== ActionRefusal.LoginEnded) return answer;
    tellRefusedLogin();
    throw new LoginEndedError();
}

export function onRefusedLogin(
    listener: () => void,
    signal: AbortSignal,
): void {
    listeners.add(listener);
    signal.addEventListener('abort', () => listeners.delete(listener), {
        once: true,
    });
}

export function tellRefusedLogin(): void {
    for (const listener of listeners) listener();
}
