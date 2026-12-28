export class DrawingUnavailableError extends Error {
    constructor(reason: string) {
        super(`The background cannot be drawn: ${reason}`);
        this.name = 'DrawingUnavailableError';
    }
}

export function linkedProgram(
    gl: WebGL2RenderingContext,
    vertexShader: string,
    fragmentShader: string,
): WebGLProgram {
    const program = gl.createProgram();
    for (const [type, source] of [
        [gl.VERTEX_SHADER, vertexShader],
        [gl.FRAGMENT_SHADER, fragmentShader],
    ] as const) {
        const shader = gl.createShader(type);
        if (shader === null) throw new DrawingUnavailableError('no shader');
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
        gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (gl.getProgramParameter(program, gl.LINK_STATUS) !== true)
        throw new DrawingUnavailableError(
            gl.getProgramInfoLog(program) ?? 'no program',
        );
    return program;
}
