/**
 * Constantes y shaders (GLSL) de LumenCinch, el fondo de luz del pie de página. Ver `lumen-cinch.tsx`.
 * Medidas sacadas del póster de 832×1248 en el que se basa el efecto.
 */

// ── Reference frame ─────────────────────────────────────────────────────────
export const REF_W = 1200
export const REF_H = 800
export const REF_ASPECT = REF_W / REF_H
/** The poster is 2:3; world units are poster heights, so it is this wide. */
export const PW = 832 / 1248

/**
 * Flow map from the poster: x (share of poster width) = Σ c[i][j] · u^i · (y − ½)^j,
 * stored per power of y as (c0j, c1j, c2j, c3j). Beyond y ∈ [0, 1] it continues
 * along its end slopes and eases straight, so zooming out shows the fans running on.
 */
export const FLOW_COEF = new Float32Array([
    0.30816, 0.40006, -0.05315, 0.03825,
    0.46095, 0.74368, -0.95943, 0.25752,
    -2.32926, 7.13898, -5.7034, 3.24016,
    0.39316, 3.8443, 0.64143, -5.62281,
    0.57072, -10.80117, 19.14651, -10.95897,
    -0.16449, -15.01109, 8.49324, 12.85689,
    6.02743, -4.75034, 5.28248, -2.22032,
])
/** The poster's waist, in world y. Waist Y moves the map relative to it. */
export const WAIST0 = 0.5
/** Half-height of the band that Pinch and Breathe narrow, world units. */
export const PINCH_SIGMA = 0.3

/**
 * The poster's large-scale light energy in lane space: 65 lanes (u −0.3…1.3) ×
 * 97 rows (y 0…1), stored as sqrt(E / ENV_MAX) bytes.
 */
export const ENV_U = 65
export const ENV_Y = 97
export const ENV_U0 = -0.3
export const ENV_U1 = 1.3
export const ENV_MAX = 2.6
export const ENV_B64 =
    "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"

/** Lane-space fibre texture: u −0.15…1.15 across, one 2-poster-height period down. */
export const FIB_W = 2048
export const FIB_H = 256
export const FIB_U0 = -0.15
export const FIB_U1 = 1.15
export const FIB_PERIOD = 2
/** Ribbon segments per glint. */
export const GLINT_SEG = 10

// ── GLSL ────────────────────────────────────────────────────────────────────
const HEAD = `#version 300 es
precision highp float;
precision highp int;
`

/** Shared by every pass: the flow map, its modifiers and the frame map. */
const FLOW_GLSL = `
uniform vec4 uFc[7];
uniform vec4 uShape;   // lean blend A, B; waist width ×; waist shift
uniform vec4 uMap;     // cos angle, sin angle, tilt (rad), perspective (CSS px)
uniform vec4 uMap2;    // CSS px per world unit, content centre x, y (CSS px), device px per CSS px
uniform vec2 uFrame;   // frame size, CSS px
uniform vec4 uDof;     // focus y, sharp half-band, blur gain (world), hairline sigma (CSS px)
uniform sampler2D uEnv;
const float PW = ${PW.toFixed(7)};
const float WAIST0 = ${WAIST0.toFixed(3)};
const float PINCH_SIGMA = ${PINCH_SIGMA.toFixed(3)};

uint hu(uint x) { x ^= x >> 16; x *= 0x7feb352du; x ^= x >> 15; x *= 0x846ca68bu; x ^= x >> 16; return x; }
vec4 h4(uint x) {
    uint a = hu(x); uint b = hu(a ^ 0x9e3779b9u); uint c = hu(b ^ 0x85ebca6bu); uint d = hu(c ^ 0xc2b2ae35u);
    return vec4(float(a >> 8u), float(b >> 8u), float(c >> 8u), float(d >> 8u)) * (1.0 / 16777216.0);
}

// Per-height coefficients of the cubic in u. Past the poster each lane runs on along
// its end slope and eases straight within ~0.15.
vec4 coefY(float y) {
    float yc = clamp(y, 0.0, 1.0);
    float t = yc - 0.5;
    vec4 a = uFc[6];
    vec4 da = vec4(0.0);
    for (int j = 5; j >= 0; j--) { da = da * t + a; a = a * t + uFc[j]; }
    float dy = y - yc;
    return a + da * (sign(dy) * 0.15 * (1.0 - exp(-abs(dy) / 0.15)));
}
vec2 cub(vec4 a, float u) {
    float uc = clamp(u, -0.25, 1.25);
    float d = a.y + uc * (2.0 * a.z + 3.0 * uc * a.w);
    float v = a.x + uc * (a.y + uc * (a.z + uc * a.w));
    return vec2(v + d * (u - uc), d);
}
struct Row { vec4 a; float c; float wy; };
Row rowAt(float y) {
    Row r;
    float yb = y - uShape.w;
    r.a = coefY(yb);
    r.c = (uShape.x - uShape.y) * cub(r.a, 0.5).x + uShape.y;
    float g = (yb - WAIST0) / PINCH_SIGMA;
    r.wy = 1.0 + (uShape.z - 1.0) * exp(-g * g);
    return r;
}
// Lane u at a row: x as a share of poster width, and dx/du. Lean blends the
// poster's map with its mirror image; Pinch scales it about the centre line.
vec2 laneX(Row r, float u) {
    vec2 f = cub(r.a, u);
    vec2 g = cub(r.a, 1.0 - u);
    float x = uShape.x * f.x - uShape.y * g.x + uShape.y;
    float d = uShape.x * f.y + uShape.y * g.y;
    return vec2(r.c + (x - r.c) * r.wy, max(d * r.wy, 0.02));
}
vec2 worldAt(float u, float y) {
    return vec2(PW * laneX(rowAt(y), u).x, y);
}
float dofAt(float y) {
    float d = max(abs(y - uDof.x) - uDof.y, 0.0);
    return uDof.z * pow(d, 1.3);
}
// How far into the open, defocused ends a height lies (0 at the waist, 1 by y ≈ 0.1 and 0.85).
float endsAt(float y) {
    return smoothstep(0.03, 0.2, max(abs(y - uDof.x) - uDof.y, 0.0));
}
vec2 toScreen(vec2 w) {
    vec2 q = (w - vec2(PW * 0.5, 0.5)) * uMap2.x;
    vec2 r = vec2(q.x * uMap.x - q.y * uMap.y, q.x * uMap.y + q.y * uMap.x);
    float k = uMap.w / max(uMap.w - r.y * sin(uMap.z), 1.0);
    return uMap2.yz + vec2(r.x, r.y * cos(uMap.z)) * k;
}
vec2 toWorld(vec2 s) {
    vec2 v = s - uMap2.yz;
    float st = sin(uMap.z);
    float ry = v.y * uMap.w / max(cos(uMap.z) * uMap.w + v.y * st, 1.0);
    float k = uMap.w / max(uMap.w - ry * st, 1.0);
    vec2 r = vec2(v.x / k, ry);
    vec2 q = vec2(r.x * uMap.x + r.y * uMap.y, -r.x * uMap.y + r.y * uMap.x);
    return q / uMap2.x + vec2(PW * 0.5, 0.5);
}
vec4 toClip(vec2 s) {
    return vec4(s.x / uFrame.x * 2.0 - 1.0, 1.0 - s.y / uFrame.y * 2.0, 0.0, 1.0);
}
float envRow(float u, float y) {
    vec2 tc = vec2(((u - ${ENV_U0.toFixed(2)}) / ${(ENV_U1 - ENV_U0).toFixed(2)} * ${(ENV_U - 1).toFixed(1)} + 0.5) / ${ENV_U.toFixed(1)},
                   (y * ${(ENV_Y - 1).toFixed(1)} + 0.5) / ${ENV_Y.toFixed(1)});
    return texture(uEnv, tc).r;
}
// The poster's large-scale light at lane u, height y. Past the poster's ends it
// thins as the fan spreads, easing out so no crease shows.
float envAt(float u, float y) {
    float yc = clamp(y, 0.0, 1.0);
    float e = envRow(u, yc);
    float d = abs(y - yc);
    if (d > 0.0) {
        float yi = yc < 0.5 ? 0.04 : 0.96;
        float slope = (e - envRow(u, yi)) / 0.04;
        e = max(e + slope * 0.08 * (1.0 - exp(-d / 0.08)), 0.0);
    }
    float edge = smoothstep(${ENV_U0.toFixed(2)}, ${(ENV_U0 + 0.1).toFixed(2)}, u) * (1.0 - smoothstep(${(ENV_U1 - 0.1).toFixed(2)}, ${ENV_U1.toFixed(2)}, u));
    return e * e * ${ENV_MAX.toFixed(2)} * edge / (1.0 + 1.5 * d * d / (d + 0.15));
}
`

export const GLINT_VS =
    HEAD +
    FLOW_GLSL +
    `
uniform vec4 uGl;   // lanes, slots per lane, cell length, range start
uniform vec4 uGl2;  // range length, flow offset, occupancy, seed
uniform vec4 uGl3;  // hairline sigma (CSS px), gain, cyan share, violet share
uniform vec4 uGl4;  // flicker, time, fringe per defocus px, fringe base px
uniform vec3 uCoreE;
uniform vec3 uBaseE;
uniform vec3 uAccE;
uniform vec3 uVioE;
out vec4 vA;
out float vSc;
out vec3 vCore;
out vec3 vHalo;
out float vI;
const int SEG = ${GLINT_SEG};
void main() {
    int corner = gl_VertexID % 6;
    int seg = gl_VertexID / 6;
    int rowOff = (corner == 2 || corner == 4 || corner == 5) ? 1 : 0;
    float side = (corner == 1 || corner == 3 || corner == 5) ? 1.0 : -1.0;
    uint inst = uint(gl_InstanceID);
    uint NS = uint(uGl.y);
    uint lane = inst / NS;
    uint slot = inst - lane * NS;
    uint sd = uint(uGl2.w) * 0x9E3779B1u;
    vec4 hl = h4(lane * 0x27d4eb2du + sd);
    float u = mix(-0.08, 1.08, (float(lane) + 0.5 + (hl.x - 0.5) * 0.9) / uGl.x);
    float cell = uGl.z;
    float P = uGl2.x;
    // Upward flow: the moving coordinate falls with time and wraps over the range.
    float m = (float(slot) + hl.y) * cell - uGl2.y * (0.8 + 0.4 * hl.z);
    float cyc = floor(m / P);
    float mw = m - cyc * P;
    uint cu = uint(int(cyc) + 65536);
    vec4 hs = h4(inst * 0x165667b1u + cu * 0x61c88647u + sd);
    vec4 hs2 = h4(hu(inst ^ 0x5bd1e995u) + cu * 0x2545f491u + sd);
    float yc = uGl.w + mw;
    // Wide clumps gather in the middle lanes; the flanks carry only slender spindles.
    float flank = smoothstep(0.25, 0.5, abs(u - 0.5));
    float wq = hs.w * (1.0 - 0.75 * flank);
    // Wider spindles run longer; where the fan spreads the lanes, spindles stretch with it.
    float spread = laneX(rowAt(yc), u).y / 0.38;
    float len = cell * (0.12 + 0.5 * hs.y * hs.y) * (1.0 + 2.0 * wq * wq) * pow(max(spread, 0.5), 0.9);
    float env = envAt(u, yc);
    float fade = smoothstep(0.0, 0.25, mw) * smoothstep(0.0, 0.25, P - mw);
    if (hs.x > uGl2.z || env * fade < 0.004) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }

    float tau = float(seg + rowOff) / float(SEG);
    float y = yc + (tau - 0.5) * len;
    vec2 lx = laneX(rowAt(y), u);
    vec2 w0 = vec2(PW * lx.x, y);
    vec2 s0 = toScreen(w0);
    vec2 s1 = toScreen(worldAt(u, y + 0.004));
    vec2 t = s1 - s0;
    t = t / max(length(t), 1e-5);
    vec2 n = vec2(-t.y, t.x);
    float a = sin(3.14159265 * tau);
    a *= a;
    float dofPx = dofAt(y) * uMap2.x;
    float wU = 0.003 * pow(12.0, wq);
    float body = max(uGl3.x, wU * lx.y * PW * uMap2.x) * (0.35 + 0.65 * sqrt(a));
    float sig = sqrt(body * body + dofPx * dofPx);
    // The white-hot centre line stays a hairline (plus defocus) however wide the glow.
    vSc = sqrt(uGl3.x * uGl3.x + dofPx * dofPx);
    float delta = (uGl4.w + uGl4.z * dofPx) * (u < 0.5 ? -1.0 : 1.0);
    float ext = 3.0 * sig + abs(delta) + 1.0;
    gl_Position = toClip(s0 + n * side * ext);
    vA = vec4(side * ext, tau, sig, delta);
    float fl = 1.0 - uGl4.x + uGl4.x * (0.5 + 0.5 * sin(6.2831853 * (uGl4.y * (0.15 + 0.5 * hs2.x) + hs2.y)));
    vI = uGl3.y * env * fade * fl * (0.25 + 0.75 * hs.z * hs.z) * (body / sig);
    // Cool fringes belong to the defocused ends.
    float ends = endsAt(yc);
    float cool = 2.0 * ends;
    float hj = hs2.w - 0.5;
    vec3 halo = uBaseE * vec3(1.0, 1.0 + 0.9 * hj, 1.0 + 1.2 * hj);
    vec3 core = uCoreE;
    float slim = 1.0 - smoothstep(0.35, 0.6, wq);
    if (hs2.z < uGl3.z * cool * slim) { halo = uAccE; core = mix(uCoreE, uAccE, 0.7); }
    else if (hs2.z < (uGl3.z + uGl3.w) * cool * slim) { halo = uVioE; core = mix(uCoreE, uVioE, 0.7); }
    float clump = smoothstep(0.5, 0.85, wq);
    vCore = core * (uGl3.x / vSc) * 0.6;
    vHalo = mix(halo, core * 0.6, clump);
}
`

export const GLINT_FS =
    HEAD +
    `
in vec4 vA;
in float vSc;
in vec3 vCore;
in vec3 vHalo;
in float vI;
uniform float uOut;
out vec4 o;
void main() {
    float a = sin(3.14159265 * vA.y);
    a *= a;
    float s = max(vA.z, 0.3);
    float sc = max(min(vSc, s), 0.3);
    vec3 d = vec3(vA.x - vA.w, vA.x, vA.x + vA.w);
    vec3 E = vI * a * (vCore * exp(-0.5 * d * d / (sc * sc)) * sqrt(a) + vHalo * exp(-0.5 * d * d / (s * s)));
    o = vec4(clamp(E, vec3(0.0), vec3(64.0)) * uOut, 0.0);
}
`

export const DUST_VS =
    HEAD +
    FLOW_GLSL +
    `
uniform vec4 uDu;   // range length, flow offset, point size (device px), strength
uniform vec4 uDu2;  // seed, time, range start, spray share
uniform vec3 uDustE;
out vec3 vC;
void main() {
    uint id = uint(gl_VertexID);
    uint sd = uint(uDu2.x) * 0x297a2d39u;
    vec4 h = h4(id * 0x2c1b3c6du + sd);
    vec4 h2 = h4(hu(id ^ 0x51ed270bu) + sd);
    float u = mix(-0.03, 1.03, h.w);
    float spray = 0.0;
    if (h.x < uDu2.w) {
        float o = 0.13 * h2.y * h2.y;
        u = h2.x < 0.5 ? -0.02 - o : 1.02 + o;
        spray = h2.y;
    }
    float P = uDu.x;
    float m = h.y * P - uDu.y * (0.25 + 0.15 * h.z);
    float mw = m - floor(m / P) * P;
    float y = uDu2.z + mw;
    vec2 wd = worldAt(u, y);
    vec2 s = toScreen(wd);
    float tw = max(0.0, 0.55 + 0.45 * sin(6.2831853 * (uDu2.y * (0.3 + 1.4 * h2.z) + h2.w)));
    float fade = smoothstep(0.0, 0.2, mw) * smoothstep(0.0, 0.2, P - mw);
    float b = uDu.w * tw * fade * (0.25 + 0.75 * h.z) * (1.0 - 0.8 * spray);
    gl_PointSize = uDu.z * (0.8 + 0.7 * h2.x * h2.x);
    gl_Position = b < 0.003 ? vec4(2.0, 2.0, 2.0, 1.0) : toClip(s);
    vC = uDustE * b;
}
`

export const DUST_FS =
    HEAD +
    `
in vec3 vC;
uniform float uOut;
out vec4 o;
void main() {
    vec2 r = gl_PointCoord - 0.5;
    o = vec4(vC * exp(-dot(r, r) * 5.0) * uOut, 0.0);
}
`

export const QUAD_VS =
    HEAD +
    `
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`

/** 4×4 box down-sample: four bilinear taps one source texel either side of the block centre. */
export const DOWN_FS =
    HEAD +
    `
uniform sampler2D uSrc;
uniform vec2 uSrcPx;   // 1 / source size
uniform vec2 uDstRes;
out vec4 o;
void main() {
    vec2 uv = gl_FragCoord.xy / uDstRes;
    vec2 d = uSrcPx;
    o = 0.25 * (texture(uSrc, uv + vec2(-d.x, -d.y)) + texture(uSrc, uv + vec2(d.x, -d.y)) +
                texture(uSrc, uv + vec2(-d.x, d.y)) + texture(uSrc, uv + d));
}
`

/** Separable Gaussian, σ = 2.5 texels, 11 taps. */
export const BLUR_FS =
    HEAD +
    `
uniform sampler2D uSrc;
uniform vec2 uStep;    // one texel along the blur axis, in uv
uniform vec2 uDstRes;
out vec4 o;
void main() {
    vec2 uv = gl_FragCoord.xy / uDstRes;
    vec4 acc = texture(uSrc, uv) * 0.16;
    float w[5] = float[5](0.1478, 0.1078, 0.0688, 0.0384, 0.0187);
    for (int i = 0; i < 5; i++) {
        vec2 off = uStep * float(i + 1);
        acc += (texture(uSrc, uv + off) + texture(uSrc, uv - off)) * w[i];
    }
    o = acc / (0.16 + 2.0 * 0.3815);
}
`

/** The light field: fine fibres sampled in lane space plus the haze, written first so the bloom spreads all of it. */
export const FIELD_FS =
    HEAD +
    FLOW_GLSL +
    `
uniform sampler2D uFib;
uniform sampler2D uBed;
uniform vec2 uBuf;
uniform vec4 uFibP;    // flow offset, bed gain, gain, fringe per defocus px
uniform vec3 uMidE;
uniform vec3 uK0;      // fibre kinds as light: white core,
uniform vec3 uK1;      // warm,
uniform vec3 uK2;      // cyan and
uniform vec3 uK3;      // violet; in focus the cool ones read near-white:
uniform vec3 uK2s;
uniform vec3 uK3s;
uniform vec4 uHazeN;   // haze light per unit of red, and its red energy
uniform vec3 uCoreN;   // core light, per unit of red
uniform vec3 uBaseN;   // halo light, per unit of red
uniform vec2 uField;   // light pulse, output scale
out vec4 o;
const float FIB_SPAN = ${(FIB_U1 - FIB_U0).toFixed(3)};
void main() {
    float pxc = uMap2.w;
    vec2 css = vec2(gl_FragCoord.x, uBuf.y - gl_FragCoord.y) / pxc;
    vec2 w = toWorld(css);
    float y = w.y;
    Row r = rowAt(y);
    float xf = w.x / PW;
    // Nothing is lit outside the envelope's lanes: skip those pixels before solving for u.
    float xl = laneX(r, ${(ENV_U0 - 0.02).toFixed(2)}).x;
    float xr = laneX(r, ${(ENV_U1 + 0.02).toFixed(2)}).x;
    if (xf < min(xl, xr) || xf > max(xl, xr)) { o = vec4(0.0); return; }
    float x0 = laneX(r, 0.0).x;
    float x1 = laneX(r, 1.0).x;
    float u = (xf - x0) / max(x1 - x0, 1e-3);
    vec2 f = laneX(r, u);
    u -= (f.x - xf) / f.y;
    f = laneX(r, u);
    u -= (f.x - xf) / f.y;
    f = laneX(r, u);

    float env = envAt(u, y) * uField.x;
    if (env < 1e-3) { o = vec4(0.0); return; }
    float envB = env * sqrt(env / 0.8);
    float devPerWorld = uMap2.x * pxc;
    float pxPerU = f.y * PW * devPerWorld;
    float dofPx = dofAt(y) * devPerWorld;
    float hairPx = uDof.w * pxc;
    float texPerPx = ${FIB_W.toFixed(1)} / FIB_SPAN / pxPerU;
    float lod = log2(max(1.0, max(texPerPx, 3.4 * sqrt(hairPx * hairPx + dofPx * dofPx) * texPerPx)));
    float cs = endsAt(y);
    vec2 tc = vec2((u - ${FIB_U0.toFixed(3)}) / FIB_SPAN, (y + uFibP.x) / ${FIB_PERIOD.toFixed(2)});
    float dU = uFibP.w * dofPx / pxPerU / FIB_SPAN * (u < 0.5 ? -1.0 : 1.0);
    vec4 fr = textureLod(uFib, tc - vec2(dU, 0.0), lod);
    vec4 fg = textureLod(uFib, tc, lod);
    vec4 fb = textureLod(uFib, tc + vec2(dU, 0.0), lod);
    fr *= fr; fg *= fg; fb *= fb;
    float bed = textureLod(uBed, tc, lod).r;
    float wh = smoothstep(0.5, 1.8, env) * mix(0.35, 1.0, cs);
    vec3 fib = vec3(fr.x, fg.x, fb.x) * uK0 + vec3(fr.y, fg.y, fb.y) * mix(uK1, uK0, wh)
             + vec3(fr.z, fg.z, fb.z) * mix(uK2s, uK2, cs) + vec3(fr.w, fg.w, fb.w) * mix(uK3s, uK3, cs);
    vec3 tint = mix(mix(vec3(1.0), uHazeN.rgb / max(uCoreN, vec3(0.05)), 0.7), vec3(1.0), wh);
    vec3 E = (fib * tint * uFibP.z * env / 0.8 + uMidE * (bed * bed * uFibP.y * (1.0 - 0.6 * cs))) * envB;
    vec3 haze = uHazeN.w * mix(mix(uHazeN.rgb, uBaseN, 0.1), uCoreN, wh * 0.7);
    E += haze * mix(env, envB, 0.5) * mix(1.0, 0.15, cs);
    // A degenerate colour pick must never poison the bloom.
    if (any(isnan(E)) || any(isinf(E))) E = vec3(0.0);
    o = vec4(min(E, vec3(64.0)) * uField.y, 0.0);
}
`

/** Soft clip of all the light, then the ground, stars, vignette and grain. */
export const COMP_FS =
    HEAD +
    `
uniform sampler2D uScene;
uniform sampler2D uBloomA;
uniform sampler2D uBloomB;
uniform vec2 uBuf;
uniform vec4 uLook;    // exposure, bloom, scene scale, device px per CSS px
uniform vec4 uBg;      // ground (straight rgb), alpha
uniform vec4 uFx;      // grain, vignette, stars, time
uniform vec3 uDustE;
uniform float uSeed;
out vec4 o;
uint hu(uint x) { x ^= x >> 16; x *= 0x7feb352du; x ^= x >> 15; x *= 0x846ca68bu; x ^= x >> 16; return x; }
vec4 h4(uint x) {
    uint a = hu(x); uint b = hu(a ^ 0x9e3779b9u); uint c = hu(b ^ 0x85ebca6bu); uint d = hu(c ^ 0xc2b2ae35u);
    return vec4(float(a >> 8u), float(b >> 8u), float(c >> 8u), float(d >> 8u)) * (1.0 / 16777216.0);
}
void main() {
    float pxc = uLook.w;
    vec2 css = vec2(gl_FragCoord.x, uBuf.y - gl_FragCoord.y) / pxc;
    vec2 uv = gl_FragCoord.xy / uBuf;
    // A lens scatters light rather than adding it: a share of it leaves the sharp image for the glow.
    vec3 E = (texture(uScene, uv).rgb * (1.0 - uLook.y) + uLook.y * (0.5 * texture(uBloomA, uv).rgb + 0.5 * texture(uBloomB, uv).rgb)) * uLook.z;
    vec3 lit = 1.0 - exp(-E * uLook.x);

    // Stars: the ground's own scatter, fixed to the frame.
    vec2 cell = floor(css / 14.0);
    vec4 hs = h4(uint(int(cell.x) + 4096) * 0x8da6b343u + uint(int(cell.y) + 4096) * 0xd8163841u + uint(uSeed) * 0xcb1ab31fu);
    float star = 0.0;
    if (hs.x < uFx.z) {
        vec2 c = (cell + 0.15 + 0.7 * hs.yz) * 14.0;
        vec2 dd = (css - c) * pxc;
        float rad = 0.35 * pxc + 0.2;
        float tw = 0.8 + 0.2 * sin(uFx.w * (0.4 + hs.w) * 2.0 + hs.y * 40.0);
        star = (0.08 + 0.55 * hs.w * hs.w * hs.w) * tw * exp(-dot(dd, dd) / (2.0 * rad * rad));
    }
    lit = 1.0 - (1.0 - lit) * (1.0 - star * uDustE / max(max(uDustE.r, uDustE.g), max(uDustE.b, 1e-3)));

    // Light over the ground (screen), then vignette and grain on the whole frame.
    float la = max(max(lit.r, lit.g), lit.b);
    vec3 rgb = lit + uBg.rgb * uBg.a * (1.0 - lit);
    float al = uBg.a + la * (1.0 - uBg.a);
    float vd = length(uv - 0.5) * 1.4142;
    rgb *= 1.0 - uFx.y * smoothstep(0.35, 1.0, vd);
    vec4 hg = h4(uint(gl_FragCoord.x) * 0x9e3779b1u + uint(gl_FragCoord.y) * 0x85ebca77u + uint(uFx.w * 24.0) * 0xc2b2ae3du);
    rgb += (hg.x - 0.5) * uFx.x * al;
    o = vec4(clamp(rgb, 0.0, al), al);
}
`
