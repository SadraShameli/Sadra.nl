import { DrawingUnavailableError } from './glProgram';

export function openRenderer<Renderer>(
    canvas: HTMLCanvasElement | null,
    create: (canvas: HTMLCanvasElement, gl: WebGL2RenderingContext) => Renderer,
): null | Renderer {
    const gl = canvas?.getContext('webgl2', {
        antialias: false,
        powerPreference: 'low-power',
    });
    if (!canvas || !gl) return null;
    try {
        return create(canvas, gl);
    } catch (error) {
        if (!(error instanceof DrawingUnavailableError)) throw error;
        console.warn(error.message);
        return null;
    }
}
