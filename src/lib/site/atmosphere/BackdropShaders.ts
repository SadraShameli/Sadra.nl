import { Backdrop } from './Backdrop';

export const BACKDROP_VERTEX_SHADER = `#version 300 es
in vec2 aCorner;
void main() {
    gl_Position = vec4(aCorner, 0.0, 1.0);
}
`;

const HEADER = `#version 300 es
precision highp float;
uniform vec2 uView;
uniform float uPixels;
uniform float uTime;
uniform float uFade;
uniform float uNight;
uniform vec3 uColors[6];
out vec4 outColor;
const float TURN = 6.2831853;
const float WAVE_SECONDS = 15.0;
float hash(vec2 spot) {
    vec3 mixed = fract(vec3(spot.xyx) * 0.1031);
    mixed += dot(mixed, mixed.yzx + 33.33);
    return fract((mixed.x + mixed.y) * mixed.z);
}
vec2 slope(vec2 corner) {
    float angle = hash(corner) * TURN;
    return vec2(cos(angle), sin(angle));
}
float noise(vec2 spot) {
    vec2 corner = floor(spot);
    vec2 inside = fract(spot);
    vec2 ease = inside * inside * inside * (inside * (inside * 6.0 - 15.0) + 10.0);
    float low = mix(dot(slope(corner), inside), dot(slope(corner + vec2(1, 0)), inside - vec2(1, 0)), ease.x);
    float high = mix(dot(slope(corner + vec2(0, 1)), inside - vec2(0, 1)), dot(slope(corner + vec2(1, 1)), inside - vec2(1, 1)), ease.x);
    return 1.4 * mix(low, high, ease.y);
}
vec3 colorAt(float place) {
    float step = clamp(place, 0.0, 1.0) * 5.0;
    int index = int(min(floor(step), 4.0));
    return mix(uColors[index], uColors[index + 1], step - float(index));
}
float faintNoise() {
    return (hash(floor(gl_FragCoord.xy)) - 0.5) * 0.006;
}
vec3 screenColor(vec3 lab) {
    float l = lab.x + 0.3963377774 * lab.y + 0.2158037573 * lab.z;
    float m = lab.x - 0.1055613458 * lab.y - 0.0638541728 * lab.z;
    float s = lab.x - 0.0894841775 * lab.y - 1.291485548 * lab.z;
    vec3 cubes = vec3(l * l * l, m * m * m, s * s * s);
    vec3 light = clamp(vec3(
        dot(cubes, vec3(4.0767416621, -3.3077115913, 0.2309699292)),
        dot(cubes, vec3(-1.2684380046, 2.6097574011, -0.3413193965)),
        dot(cubes, vec3(-0.0041960863, -0.7034186147, 1.707614701))
    ), 0.0, 1.0);
    return mix(12.92 * light, 1.055 * pow(light, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, light));
}
vec3 paint(vec2 pixel);
void main() {
    vec3 color = screenColor(paint(gl_FragCoord.xy / uPixels));
    outColor = vec4(color * uFade, uFade);
}
`;

const SILK = `${HEADER}
float place(vec2 spot) {
    float across = spot.x * uView.y / uView.x;
    float wave = TURN * uTime / WAVE_SECONDS;
    float isWide = step(560.0, uView.x) * step(0.9, uView.x / uView.y);
    float center = mix(mix(0.6, 0.72, across), mix(0.06, 0.8, smoothstep(0.2, 1.0, across)), isWide);
    center += 0.055 * sin(spot.x * 3.1 - wave) + 0.02 * sin(spot.x * 6.7 - wave * 1.4 + 1.0);
    return (spot.y - center) / 0.44 + 0.5;
}
float fold(vec2 spot) {
    float bend = noise(spot * 2.3 + vec2(uTime * 0.02, 3.0));
    float wave = place(spot) * 9.0 + spot.x * 4.2 + 3.4 * bend;
    return 0.66 * sin(wave) + 0.34 * sin(wave * 1.57 + 2.4 * noise(spot * 2.9 + 7.0) - spot.x * 2.6);
}
vec3 paint(vec2 pixel) {
    vec2 spot = pixel / uView.y;
    vec2 near = vec2(0.0, 0.006);
    float band = place(spot);
    float height = fold(spot);
    float rise = (fold(spot + near) - fold(spot - near)) / (2.0 * near.y);
    float inside = smoothstep(-0.12, 0.3, band) * (1.0 - smoothstep(0.7, 1.12, band));
    float around = smoothstep(-0.6, 0.2, band) * (1.0 - smoothstep(0.8, 1.6, band));
    float light = -rise / sqrt(rise * rise + 420.0);
    float crest = pow(clamp(height * 0.5 + 0.5, 0.0, 1.0), 12.0);
    vec3 color = colorAt(band * 0.94 + 0.03 + 0.06 * height);
    vec3 night = color * mix(1.0, 0.72 + 0.36 * light, inside);
    night.x = min(night.x + 0.13 * crest * inside + 0.09 * crest * around + 0.05 * max(light, 0.0) * around, 0.93);
    vec3 day = color;
    day.x = min(day.x + (0.11 * light - 0.02) * inside - 0.022 * (1.0 - light) * around, 1.0);
    color = mix(day, night, uNight);
    color.x += faintNoise();
    return color;
}
`;

const HALFTONE = `${HEADER}
const float SPACING = 15.0;
const float TILT = 0.5236;
vec3 paint(vec2 pixel) {
    mat2 turned = mat2(cos(TILT), sin(TILT), -sin(TILT), cos(TILT));
    vec2 grid = turned * pixel / SPACING;
    vec2 cell = floor(grid);
    vec2 spot = transpose(turned) * ((cell + 0.5) * SPACING) / uView.y;
    float width = uView.x / uView.y;
    vec2 away = (spot - vec2(width + 0.06, 1.12)) * vec2(1.19 / max(width, 1.0), 1.0);
    float distance = length(away) + 0.05 * sin(atan(away.y, away.x) * 3.0 + TURN * uTime / WAVE_SECONDS);
    distance += 0.05 * noise(spot * 1.7 + uTime * 0.03);
    float step = clamp((distance - 0.2) / 1.12, 0.0, 1.0) * 5.0;
    int index = int(min(floor(step), 4.0));
    float radius = 0.76 * sqrt(step - float(index));
    float edge = 1.0 / (SPACING * uPixels);
    float isDot = 1.0 - smoothstep(radius - edge, radius + edge, length(grid - cell - 0.5));
    return mix(uColors[index], uColors[index + 1], isDot);
}
`;

const LEATHER = `${HEADER}
const vec3 PATCHES[6] = vec3[6](
    vec3(0.10, 0.05, 0.0),
    vec3(0.60, -0.06, 0.10),
    vec3(0.97, 0.42, 0.44),
    vec3(0.72, 0.98, 0.80),
    vec3(0.27, 0.86, 0.36),
    vec3(-0.02, 0.55, 0.08)
);
vec3 paint(vec2 pixel) {
    vec2 spot = pixel / uView;
    float wave = TURN * uTime / WAVE_SECONDS;
    vec2 bend = 0.08 * vec2(noise(spot * 1.9), noise(spot * 1.9 + 9.0));
    float total = 0.0;
    float place = 0.0;
    for (int index = 0; index < 6; index++) {
        float seed = float(index);
        vec2 middle = PATCHES[index].xy + 0.05 * vec2(sin(wave + seed * 2.1), cos(wave * 0.8 + seed * 1.3));
        vec2 away = spot - middle + bend;
        float weight = exp(-dot(away, away) / 0.075);
        total += weight;
        place += weight * PATCHES[index].z;
    }
    vec2 grain = floor(pixel);
    return colorAt(place / total + (hash(grain) + hash(grain + 31.0) - 1.0) * 0.13);
}
`;

const GLASS = `${HEADER}
const float RIB = 45.0;
vec3 paint(vec2 pixel) {
    float rib = floor(pixel.x / RIB);
    float inside = fract(pixel.x / RIB) - 0.5;
    float slice = max(RIB * 2.9, uView.x * 0.16);
    vec2 spot = vec2((rib + 0.5) * RIB + inside * slice, pixel.y + inside * uView.y * 0.22) / uView;
    float wave = TURN * uTime / WAVE_SECONDS;
    float place = 0.02 + 0.53 * spot.x + 0.36 * spot.y;
    place += 0.13 * sin(spot.x * 3.0 + spot.y * 2.6 - wave) + 0.05 * sin(spot.y * 5.0 + wave);
    vec3 color = colorAt(smoothstep(0.0, 1.0, (place - 0.12) / 0.98));
    float glint = exp(-(inside + 0.5) * RIB / 1.3);
    float shade = smoothstep(0.1, 0.5, inside);
    vec3 night = color * (1.0 - 0.42 * shade);
    night.x += 0.17 * glint * (0.35 + night.x);
    vec3 day = color * (1.0 - 0.09 * shade);
    day.x = min(1.0, day.x + 0.05 * glint);
    color = mix(day, night, uNight);
    color.x += faintNoise();
    return color;
}
`;

export const BACKDROP_FRAGMENT_SHADER: Readonly<Record<Backdrop, string>> = {
    [Backdrop.Glass]: GLASS,
    [Backdrop.Halftone]: HALFTONE,
    [Backdrop.Leather]: LEATHER,
    [Backdrop.Silk]: SILK,
};
