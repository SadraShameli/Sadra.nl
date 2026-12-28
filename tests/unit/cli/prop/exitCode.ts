const SUCCESS_EXIT_CODE = 0;

export function capturedExitCode(): number | string {
    return process.exitCode ?? SUCCESS_EXIT_CODE;
}

export function resetExitCode(): void {
    process.exitCode = SUCCESS_EXIT_CODE;
}
