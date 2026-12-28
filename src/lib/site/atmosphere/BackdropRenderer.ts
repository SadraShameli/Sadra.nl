import type { ColorMode } from '~/lib/theme';

import { Backdrop } from './Backdrop';
import { backdropColors } from './BackdropColors';
import {
    BACKDROP_FRAGMENT_SHADER,
    BACKDROP_VERTEX_SHADER,
} from './BackdropShaders';
import { linkedProgram } from './glProgram';
import { clearCanvas, pixelRatio } from './PointCloud';

const SOFT_PIXEL_RATIO = 1;
const ONE_TRIANGLE = new Float32Array([-1, -1, 3, -1, -1, 3]);

export interface BackdropFrame {
    readonly fade: number;
    readonly seconds: number;
}

export class BackdropRenderer {
    private readonly buffer: WebGLBuffer;
    private readonly fade: null | WebGLUniformLocation;
    private readonly pixels: null | WebGLUniformLocation;
    private readonly program: WebGLProgram;
    private readonly time: null | WebGLUniformLocation;
    private readonly view: null | WebGLUniformLocation;

    constructor(
        private readonly canvas: HTMLCanvasElement,
        private readonly gl: WebGL2RenderingContext,
        private readonly backdrop: Backdrop,
        mode: ColorMode,
        isNight: boolean,
    ) {
        this.program = linkedProgram(
            gl,
            BACKDROP_VERTEX_SHADER,
            BACKDROP_FRAGMENT_SHADER[backdrop],
        );
        const uniform = (name: string) =>
            gl.getUniformLocation(this.program, name);
        this.fade = uniform('uFade');
        this.pixels = uniform('uPixels');
        this.time = uniform('uTime');
        this.view = uniform('uView');
        this.buffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
        gl.bufferData(gl.ARRAY_BUFFER, ONE_TRIANGLE, gl.STATIC_DRAW);
        const corner = gl.getAttribLocation(this.program, 'aCorner');
        gl.enableVertexAttribArray(corner);
        gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
        gl.useProgram(this.program);
        gl.uniform1f(uniform('uNight'), isNight ? 1 : 0);
        gl.uniform3fv(uniform('uColors'), backdropColors(backdrop, mode));
    }

    private pixelRatio(): number {
        return this.backdrop === Backdrop.Silk
            ? SOFT_PIXEL_RATIO
            : pixelRatio();
    }

    dispose(): void {
        clearCanvas(this.canvas, this.gl);
        this.gl.deleteBuffer(this.buffer);
        this.gl.deleteProgram(this.program);
    }

    draw({ fade, seconds }: BackdropFrame): void {
        const { canvas, gl } = this;
        const ratio = this.pixelRatio();
        clearCanvas(canvas, gl, ratio);
        if (fade === 0) return;
        gl.uniform1f(this.fade, fade);
        gl.uniform1f(this.pixels, ratio);
        gl.uniform1f(this.time, seconds);
        gl.uniform2f(this.view, canvas.clientWidth, canvas.clientHeight);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
}
