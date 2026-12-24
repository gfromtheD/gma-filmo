/**
 * Piezas de apoyo de LumenCinch (ver `lumen-cinch.tsx`): valores por defecto, colores, la textura de fibras, la
 * compilación de shaders, los uniforms y la copia en CPU del mapa de flujo para saber si el puntero está sobre la luz.
 */
import type { CSSProperties } from "react"
import { ENV_B64, ENV_MAX, ENV_U, ENV_U0, ENV_U1, ENV_Y, FIB_H, FIB_U0, FIB_U1, FIB_W, FLOW_COEF, PINCH_SIGMA, PW, WAIST0 } from "@/components/ui/lumen-cinch-shaders"

// ── Defaults ────────────────────────────────────────────────────────────────
export const DEFAULTS = {
    background: "#131212",
    baseColor: "#FF6800",
    accentColor: "#FF0000",
    speed: 40,
    scale: 130,
    density: 200,
    pinch: 41,
    fringe: 100,
}

export const DEFAULT_PLACEMENT = { x: 0, y: 0, angle: 0, tilt: 0 }
export type Placement = typeof DEFAULT_PLACEMENT

/** Tuning constants behind the look. Out of the box these are the poster. */
export const DEFAULT_ADVANCED = {
    seed: 1,
    lanes: 46,
    occupancy: 55,
    waistY: 50,
    lean: 100,
    streakLength: 18,
    streakWidth: 1,
    defocus: 100,
    coreColor: "#EADBB9",
    violetColor: "#8A6CFF",
    midColor: "#8D6A61",
    hazeColor: "#6E4A40",
    dustColor: "#D8D0C8",
    cyanShare: 15,
    violetShare: 10,
    exposure: 140,
    bloom: 75,
    haze: 60,
    fibres: 100,
    dust: 50,
    stars: 50,
    grain: 12,
    vignette: 10,
    flowSpeed: 40,
    flicker: 30,
    breathe: 6,
    breathePeriod: 6000,
    twist: 2,
    hover: 100,
}
export type Advanced = typeof DEFAULT_ADVANCED

export interface LumenCinchProps {
    /** Ground colour behind the light. */
    background?: string
    /** Warm halo of the streaks: the colour that burns to white where they bunch. */
    baseColor?: string
    /** Cool fringe some streaks carry, mostly where they open out of focus. */
    accentColor?: string
    /** Overall pace: flow, breathing, flicker. 0 stops it. */
    speed?: number
    /** How big the hourglass draws; 100% is the poster framing. */
    scale?: number
    /** How many streaks fill the column, % of the poster's count. */
    density?: number
    /** How tightly the waist cinches. 50 is the poster. */
    pinch?: number
    /** Strength of the prismatic colour split on defocused streaks. */
    fringe?: number
    placement?: Partial<Placement>
    advanced?: Partial<Advanced>
    style?: CSSProperties
}

// ── Small helpers ───────────────────────────────────────────────────────────
export type RGB = [number, number, number]
const COLOR_CACHE = new Map<string, { c: RGB; a: number } | null>()

export function parseColorA(input: unknown, fallback: RGB): { c: RGB; a: number } {
    if (typeof input !== "string") return { c: fallback, a: 1 }
    let hit = COLOR_CACHE.get(input)
    if (hit === undefined) {
        hit = parseColorRaw(input)
        COLOR_CACHE.set(input, hit)
    }
    return hit ?? { c: fallback, a: 1 }
}
export function parseColor(input: unknown, fallback: RGB): RGB {
    return parseColorA(input, fallback).c
}

function parseColorRaw(raw: string): { c: RGB; a: number } | null {
    let s = raw.trim()
    const v = /^var\(\s*--[^,]+,\s*(.+)\)$/.exec(s)
    if (v) s = v[1]!.trim()
    if (s.charAt(0) === "#") {
        const h = s.slice(1)
        const ch = (i: number) => h.charAt(i)
        const x = (t: string) => parseInt(t, 16) / 255
        let c: RGB
        let a = 1
        if (h.length === 3 || h.length === 4) {
            c = [x(ch(0) + ch(0)), x(ch(1) + ch(1)), x(ch(2) + ch(2))]
            if (h.length === 4) a = x(ch(3) + ch(3))
        } else if (h.length === 6 || h.length === 8) {
            c = [x(h.slice(0, 2)), x(h.slice(2, 4)), x(h.slice(4, 6))]
            if (h.length === 8) a = x(h.slice(6, 8))
        } else return null
        return c.every(Number.isFinite) && Number.isFinite(a) ? { c, a } : null
    }
    const m = /^(rgba?|hsla?)\(([^)]*)\)$/i.exec(s)
    if (!m) return null
    const parts = m[2]!.split(/[\s,/]+/).filter(Boolean)
    if (parts.length < 3) return null
    const part = (i: number) => parts[i] ?? "0"
    const pn = (p: string, scale: number) => (p.endsWith("%") ? (parseFloat(p) / 100) * scale : parseFloat(p))
    const a = parts.length > 3 ? pn(part(3), 1) : 1
    let rgb: RGB
    if (m[1]!.toLowerCase().startsWith("rgb")) {
        rgb = [pn(part(0), 255) / 255, pn(part(1), 255) / 255, pn(part(2), 255) / 255]
    } else {
        const hh = (((parseFloat(part(0)) % 360) + 360) % 360) / 360
        const ss = pn(part(1), 1)
        const ll = pn(part(2), 1)
        const q = ll < 0.5 ? ll * (1 + ss) : ll + ss - ll * ss
        const p = 2 * ll - q
        const f = (t: number) => {
            t = (t + 1) % 1
            if (t < 1 / 6) return p + (q - p) * 6 * t
            if (t < 1 / 2) return q
            if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6
            return p
        }
        rgb = [f(hh + 1 / 3), f(hh), f(hh - 1 / 3)]
    }
    if (!rgb.every(Number.isFinite) || !Number.isFinite(a)) return null
    return { c: rgb.map((c) => Math.min(1, Math.max(0, c))) as RGB, a: Math.min(1, Math.max(0, a)) }
}

/**
 * A colour as light: run backwards through the composite's soft clip, so one streak at nominal strength shows exactly
 * the chosen colour, faint ones deepen and bunched ones burn toward white.
 */
export function asLight(c: RGB): RGB {
    const f = (v: number) => -Math.log(1 - Math.min(v, 0.96) * 0.97)
    return [f(c[0]), f(c[1]), f(c[2])]
}

export function num(v: unknown, d: number, lo = -Infinity, hi = Infinity): number {
    const n = typeof v === "number" && Number.isFinite(v) ? v : d
    return Math.min(hi, Math.max(lo, n))
}

function mulberry32(seed: number) {
    let a = seed >>> 0
    return () => {
        a = (a + 0x6d2b79f5) >>> 0
        let t = a
        t = Math.imul(t ^ (t >>> 15), t | 1)
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}

/** One level deep: parents re-render with fresh-but-equal objects. */
export function sameProps(a: LumenCinchProps, b: LumenCinchProps | null): boolean {
    if (!b) return false
    const ka = Object.keys(a) as (keyof LumenCinchProps)[]
    if (ka.length !== Object.keys(b).length) return false
    for (const k of ka) {
        const x = a[k]
        const y = b[k]
        if (x === y || k === "style") continue
        if (x && y && typeof x === "object" && typeof y === "object") {
            const ox = x as Record<string, unknown>
            const oy = y as Record<string, unknown>
            const kx = Object.keys(ox)
            if (kx.length !== Object.keys(oy).length) return false
            for (const kk of kx) if (ox[kk] !== oy[kk]) return false
            continue
        }
        return false
    }
    return true
}

/** The baked envelope as bytes (decoded once, on the client). */
let envBytes: Uint8Array | null = null
export function envData(): Uint8Array {
    if (envBytes) return envBytes
    const s = atob(ENV_B64)
    const out = new Uint8Array(ENV_U * ENV_Y)
    for (let i = 0; i < out.length && i < s.length; i++) out[i] = s.charCodeAt(i)
    envBytes = out
    return out
}

/**
 * Fibres in lane space: lines down the flow, each brightening and fading along its length on whole cycles of the
 * period so the texture wraps without a seam. `bright` holds four kinds (white, warm, cyan, violet), one per channel;
 * `bed` is a denser, dimmer layer of fine lines, one channel.
 */
export function buildFibres(nBright: number, nBed: number, seed: number): { bright: Uint8Array; bed: Uint8Array } {
    const rnd = mulberry32(seed * 9973 + 17)
    const span = FIB_U1 - FIB_U0
    const lay = (acc: Float32Array, ch: number, stride: number, u: number, sig: number, amp: number, gate: number) => {
        const x = ((u - FIB_U0) / span) * FIB_W
        const k1 = 1 + Math.floor(rnd() * 3)
        const k2 = 4 + Math.floor(rnd() * 6)
        const k3 = 11 + Math.floor(rnd() * 14)
        const p1 = rnd()
        const p2 = rnd()
        const p3 = rnd()
        const x0 = Math.floor(x - 3 * sig)
        const x1 = Math.ceil(x + 3 * sig)
        const wts: number[] = []
        for (let xi = x0; xi <= x1; xi++) wts.push(Math.exp(-0.5 * ((xi + 0.5 - x) / sig) ** 2) / (sig * 2.5066))
        for (let row = 0; row < FIB_H; row++) {
            const s = row / FIB_H
            const n =
                0.5 * Math.sin(2 * Math.PI * (k1 * s + p1)) + 0.32 * Math.sin(2 * Math.PI * (k2 * s + p2)) + 0.18 * Math.sin(2 * Math.PI * (k3 * s + p3))
            const t = Math.min(1, Math.max(0, (n + gate) / 0.8))
            const a = amp * t * t * (3 - 2 * t)
            if (a <= 0.002) continue
            for (let xi = x0, k = 0; xi <= x1; xi++, k++) {
                if (xi < 0 || xi >= FIB_W) continue
                acc[(row * FIB_W + xi) * stride + ch]! += a * wts[k]!
            }
        }
    }
    const accB = new Float32Array(FIB_W * FIB_H * 4)
    for (let f = 0; f < nBright; f++) {
        const u = -0.05 + 1.1 * ((f + rnd()) / nBright)
        const r = rnd()
        const ch = r < 0.4 ? 0 : r < 0.62 ? 1 : r < 0.82 ? 2 : 3
        lay(accB, ch, 4, u, 0.8 + 0.7 * rnd(), 0.35 + 0.65 * rnd(), 0.02)
    }
    const accD = new Float32Array(FIB_W * FIB_H)
    for (let f = 0; f < nBed; f++) lay(accD, 0, 1, -0.06 + 1.12 * rnd(), 0.6 + 0.5 * rnd(), 0.2 + 0.6 * rnd(), 0.35)
    const enc = (acc: Float32Array) => {
        const out = new Uint8Array(acc.length)
        for (let i = 0; i < acc.length; i++) out[i] = Math.min(255, Math.round(Math.sqrt(Math.min(1, acc[i]! * 1.6)) * 255))
        return out
    }
    return { bright: enc(accB), bed: enc(accD) }
}

// ── GL plumbing ─────────────────────────────────────────────────────────────
export function compile(gl: WebGL2RenderingContext, vs: string, fs: string): WebGLProgram {
    const sh = (type: number, src: string) => {
        const s = gl.createShader(type)
        if (!s) throw new Error("createShader failed")
        gl.shaderSource(s, src)
        gl.compileShader(s)
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) {
            const log = gl.getShaderInfoLog(s) || "shader compile failed"
            gl.deleteShader(s)
            throw new Error(log)
        }
        return s
    }
    const p = gl.createProgram()
    if (!p) throw new Error("createProgram failed")
    const v = sh(gl.VERTEX_SHADER, vs)
    const f = sh(gl.FRAGMENT_SHADER, fs)
    gl.attachShader(p, v)
    gl.attachShader(p, f)
    gl.bindAttribLocation(p, 0, "aPos")
    gl.linkProgram(p)
    gl.deleteShader(v)
    gl.deleteShader(f)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) {
        throw new Error(gl.getProgramInfoLog(p) || "link failed")
    }
    return p
}

/** Uniform setter that uploads only on change (doubles, not float32). */
export class Uniforms {
    private loc = new Map<string, WebGLUniformLocation | null>()
    private last = new Map<string, Float64Array>()
    constructor(
        private gl: WebGL2RenderingContext,
        private prog: WebGLProgram
    ) {}
    private get(name: string) {
        let l = this.loc.get(name)
        if (l === undefined) {
            l = this.gl.getUniformLocation(this.prog, name)
            this.loc.set(name, l)
        }
        return l
    }
    private changed(name: string, a: number, b = 0, c = 0, d = 0) {
        let v = this.last.get(name)
        if (!v) {
            v = new Float64Array([NaN, NaN, NaN, NaN])
            this.last.set(name, v)
        }
        if (v[0] === a && v[1] === b && v[2] === c && v[3] === d) return false
        v[0] = a
        v[1] = b
        v[2] = c
        v[3] = d
        return true
    }
    f1(n: string, a: number) {
        if (this.changed(n, a)) this.gl.uniform1f(this.get(n), a)
    }
    f2(n: string, a: number, b: number) {
        if (this.changed(n, a, b)) this.gl.uniform2f(this.get(n), a, b)
    }
    f3(n: string, a: number, b: number, c: number) {
        if (this.changed(n, a, b, c)) this.gl.uniform3f(this.get(n), a, b, c)
    }
    f4(n: string, a: number, b: number, c: number, d: number) {
        if (this.changed(n, a, b, c, d)) this.gl.uniform4f(this.get(n), a, b, c, d)
    }
    i1(n: string, a: number) {
        if (this.changed(n, a, -1)) this.gl.uniform1i(this.get(n), a)
    }
    /** Static arrays: uploaded once per program. */
    v4(n: string, data: Float32Array) {
        if (this.changed(n, -7, data.length)) this.gl.uniform4fv(this.get(n), data)
    }
}

export interface Target {
    tex: WebGLTexture
    fbo: WebGLFramebuffer
    w: number
    h: number
}

/** Everything the frame map needs, in CSS px. */
export interface FrameMap {
    unit: number
    cx: number
    cy: number
    ca: number
    sa: number
    tilt: number
    persp: number
}

export function frameToWorld(m: FrameMap, sx: number, sy: number): [number, number] {
    const vx = sx - m.cx
    const vy = sy - m.cy
    const st = Math.sin(m.tilt)
    const ry = (vy * m.persp) / Math.max(Math.cos(m.tilt) * m.persp + vy * st, 1)
    const k = m.persp / Math.max(m.persp - ry * st, 1)
    const rx = vx / k
    const qx = rx * m.ca + ry * m.sa
    const qy = -rx * m.sa + ry * m.ca
    return [qx / m.unit + PW * 0.5, qy / m.unit + 0.5]
}

/** uShape: lean blend A, B; waist width ×; waist shift. Shared by the shaders and the hit test. */
export type Shape = [number, number, number, number]

export function shapeOf(p: LumenCinchProps, adv: Advanced, ph: number, out: Shape): Shape {
    const lean0 = num(adv.lean, DEFAULT_ADVANCED.lean, 0, 200) / 100
    const lean = lean0 + (num(adv.twist, DEFAULT_ADVANCED.twist, 0, 20) / 100) * 5 * Math.sin(ph) * (lean0 > 0 ? 1 : 0)
    out[0] = (1 + lean) / 2
    out[1] = (1 - lean) / 2
    out[2] = (1.5 - num(p.pinch, DEFAULTS.pinch, 0, 100) / 100) * (1 + (num(adv.breathe, DEFAULT_ADVANCED.breathe, 0, 30) / 100) * Math.sin(ph))
    out[3] = num(adv.waistY, DEFAULT_ADVANCED.waistY, 30, 70) / 100 - WAIST0
    return out
}

// ── Hover hit test: CPU copies of the shaders' coefY / cub / rowAt / laneX / envAt ──
const HIT_A = new Float64Array(4)
const HIT_DA = new Float64Array(4)
const HIT_ROW = { a: new Float64Array(4), c: 0, wy: 1 }
const HIT_CUB: [number, number] = [0, 0]

function hitCoefY(y: number, out: Float64Array) {
    const yc = Math.min(1, Math.max(0, y))
    const t = yc - 0.5
    for (let i = 0; i < 4; i++) {
        HIT_A[i] = FLOW_COEF[24 + i]!
        HIT_DA[i] = 0
    }
    for (let j = 5; j >= 0; j--) {
        for (let i = 0; i < 4; i++) {
            HIT_DA[i] = HIT_DA[i]! * t + HIT_A[i]!
            HIT_A[i] = HIT_A[i]! * t + FLOW_COEF[j * 4 + i]!
        }
    }
    const dy = y - yc
    const run = Math.sign(dy) * 0.15 * (1 - Math.exp(-Math.abs(dy) / 0.15))
    for (let i = 0; i < 4; i++) out[i] = HIT_A[i]! + HIT_DA[i]! * run
}
function hitCub(a: Float64Array, u: number): [number, number] {
    const [a0, a1, a2, a3] = [a[0]!, a[1]!, a[2]!, a[3]!]
    const uc = Math.min(1.25, Math.max(-0.25, u))
    const d = a1 + uc * (2 * a2 + 3 * uc * a3)
    const v = a0 + uc * (a1 + uc * (a2 + uc * a3))
    HIT_CUB[0] = v + d * (u - uc)
    HIT_CUB[1] = d
    return HIT_CUB
}
function hitRowAt(sh: Shape, y: number) {
    const yb = y - sh[3]
    hitCoefY(yb, HIT_ROW.a)
    HIT_ROW.c = (sh[0] - sh[1]) * hitCub(HIT_ROW.a, 0.5)[0] + sh[1]
    const g = (yb - WAIST0) / PINCH_SIGMA
    HIT_ROW.wy = 1 + (sh[2] - 1) * Math.exp(-g * g)
}
const HIT_LANE: [number, number] = [0, 0]
function hitLaneX(sh: Shape, u: number): [number, number] {
    const r = HIT_ROW
    const [fx, fd] = hitCub(r.a, u)
    const [gx, gd] = hitCub(r.a, 1 - u)
    const x = sh[0] * fx - sh[1] * gx + sh[1]
    const d = sh[0] * fd + sh[1] * gd
    HIT_LANE[0] = r.c + (x - r.c) * r.wy
    HIT_LANE[1] = Math.max(d * r.wy, 0.02)
    return HIT_LANE
}
function hitEnvRow(env: Uint8Array, u: number, y: number): number {
    const fx = Math.min(ENV_U - 1, Math.max(0, ((u - ENV_U0) / (ENV_U1 - ENV_U0)) * (ENV_U - 1)))
    const fy = Math.min(ENV_Y - 1, Math.max(0, y * (ENV_Y - 1)))
    const x0 = Math.min(ENV_U - 2, Math.floor(fx))
    const y0 = Math.min(ENV_Y - 2, Math.floor(fy))
    const tx = fx - x0
    const ty = fy - y0
    const at = (x: number, yy: number) => env[yy * ENV_U + x]! / 255
    const top = at(x0, y0) * (1 - tx) + at(x0 + 1, y0) * tx
    const bot = at(x0, y0 + 1) * (1 - tx) + at(x0 + 1, y0 + 1) * tx
    return top * (1 - ty) + bot * ty
}
function hitEnvAt(env: Uint8Array, u: number, y: number): number {
    const yc = Math.min(1, Math.max(0, y))
    let e = hitEnvRow(env, u, yc)
    const d = Math.abs(y - yc)
    if (d > 0) {
        const slope = (e - hitEnvRow(env, u, yc < 0.5 ? 0.04 : 0.96)) / 0.04
        e = Math.max(e + slope * 0.08 * (1 - Math.exp(-d / 0.08)), 0)
    }
    const ss = (a: number, b: number, x: number) => {
        const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
        return t * t * (3 - 2 * t)
    }
    const edge = ss(ENV_U0, ENV_U0 + 0.1, u) * (1 - ss(ENV_U1 - 0.1, ENV_U1, u))
    return (e * e * ENV_MAX * edge) / (1 + (1.5 * d * d) / (d + 0.15))
}
/** The poster's light energy at a world point, looking `laneReach` either side across the lanes. */
export function lightAt(env: Uint8Array, sh: Shape, wx: number, wy: number, laneReach: number): number {
    hitRowAt(sh, wy)
    const xf = wx / PW
    const xl = hitLaneX(sh, ENV_U0 - 0.02)[0]
    const xr = hitLaneX(sh, ENV_U1 + 0.02)[0]
    if (xf < Math.min(xl, xr) || xf > Math.max(xl, xr)) return 0
    const x0 = hitLaneX(sh, 0)[0]
    const x1 = hitLaneX(sh, 1)[0]
    let u = (xf - x0) / Math.max(x1 - x0, 1e-3)
    for (let i = 0; i < 2; i++) {
        const [fx, fd] = hitLaneX(sh, u)
        u -= (fx - xf) / fd
    }
    return Math.max(hitEnvAt(env, u - laneReach, wy), hitEnvAt(env, u, wy), hitEnvAt(env, u + laneReach, wy))
}
