export const CITY_LIGHT_VERTEX_SHADER = `#version 300 es
precision highp float;
uniform float uTime;
uniform vec2 uView;
uniform float uRadius;
uniform float uPixels;
uniform float uCore;
in vec4 aLight;
out float vLight;
out float vCore;
void main() {
    float turn = aLight.x - 0.157 - sin(uTime * 0.07) * 0.227;
    float tilt = -0.279;
    vec3 ground = vec3(cos(aLight.y) * sin(turn), sin(aLight.y), cos(aLight.y) * cos(turn));
    vec2 seen = vec2(ground.x, ground.y * cos(tilt) - ground.z * sin(tilt));
    float front = ground.y * sin(tilt) + ground.z * cos(tilt);
    vec2 spot = vec2(uView.x * 0.5 + seen.x * uRadius, uRadius - seen.y * uRadius);
    float side = seen.x * uRadius / (uView.x * 0.55);
    float below = spot.y / (uView.x * 0.29);
    float twinkle = 0.86 + 0.14 * sin(uTime * 1.3 + aLight.x * 9000.0);
    vCore = uCore;
    vLight = step(0.0, front) * twinkle * aLight.z * max(0.0, 1.0 - below * 0.55) * max(0.0, 1.0 - side * side);
    gl_Position = vec4(spot.x / uView.x * 2.0 - 1.0, 1.0 - spot.y / uView.y * 2.0, 0.0, 1.0);
    gl_PointSize = uPixels * aLight.w * clamp(uView.x / 1280.0, 0.6, 1.3);
}
`;

export const POINT_FRAGMENT_SHADER = `#version 300 es
precision highp float;
uniform float uInk;
uniform float uStrength;
in float vLight;
in float vCore;
out vec4 outColor;
void main() {
    float edge = smoothstep(0.5, vCore, length(gl_PointCoord - 0.5));
    float alpha = edge * vLight * uStrength;
    outColor = vec4(vec3(uInk * alpha), alpha);
}
`;
