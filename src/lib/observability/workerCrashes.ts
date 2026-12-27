const OWN_CODE = '/_next/static/';

export function reportWorkerCrashes(): void {
    window.addEventListener('error', (event) => {
        const { colno, filename, lineno, message } = event;
        const thrown: unknown = event.error;
        const isWithoutError = thrown === null || thrown === undefined;
        if (!isWithoutError || !filename.includes(OWN_CODE)) return;
        event.stopImmediatePropagation();
        const place = `${filename}:${String(lineno)}:${String(colno)}`;
        const crash = new Error(message);
        crash.stack = `Error: ${message}\n    at ${place}\n@${place}`;
        reportError(crash);
    });
}
