"use client";

import { useEffect, useRef, useState } from "react"
import {
    BLUR_FS, COMP_FS, DOWN_FS, DUST_FS, DUST_VS, ENV_U, ENV_Y, FIELD_FS, FIB_H, FIB_W, FLOW_COEF, GLINT_FS, GLINT_SEG,
    GLINT_VS, QUAD_VS, REF_ASPECT, REF_H, REF_W,
} from "@/components/ui/lumen-cinch-shaders"
import {
    DEFAULTS, DEFAULT_ADVANCED, DEFAULT_PLACEMENT, Uniforms, asLight, buildFibres, compile, envData, frameToWorld,
    lightAt, num, parseColor, parseColorA, sameProps, shapeOf,
    type Advanced, type FrameMap, type LumenCinchProps, type RGB, type Shape, type Target,
} from "@/components/ui/lumen-cinch-gl"

export type { LumenCinchProps } from "@/components/ui/lumen-cinch-gl"

/**
 * LumenCinch: un haz de filamentos de luz que se estrecha en una cintura y se abre otra vez, en una S suave. Fibras
 * finas con brillo donde se estrecha y husos anchos desenfocados arriba y abajo. Renderizado en WebGL2: campo de
 * fibras, destellos instanciados, purpurina en puntos, bloom a ¼ y ⅛ y composición final (recorte suave, estrellas,
 * fondo, viñeta y grano). Solo dibuja mientras está a la vista, baja resolución si la GPU no llega y, con movimiento
 * reducido, se queda quieto. Sin WebGL se ve el color de fondo.
 */

/** Glints and glitter live on this stretch of the flow (world y), wrapping. */
const RANGE_Y0 = -0.75
const RANGE_LEN = 2.5
/** Bright fibres per glint lane, and dim bed fibres per lane, at Streaks 100%. */
const FIBRES_PER_LANE = 2.4
const BED_PER_LANE = 4
/** Glitter points per poster height of flow at Dust 50%. */
const DUST_PER_UNIT = 30000
/** Perspective for the Placement tilt, as a multiple of the frame's long side. */
const TILT_PERSPECTIVE = 1.5
/** Device-pixel budget for the canvas: every pass is bandwidth-bound and the light is soft. */
const MAX_PIXELS = 2.6e6
const QUALITY_LEVELS = [1, 0.85, 0.72, 0.6]
/** Flow speed at Flow Speed 100% and Speed 50, in poster heights per second. */
const FLOW_RATE = 1
/** Glints draw at 60 fps once they cross the frame faster than this (CSS px/s). */
const SMOOTH_FLOW_PX = 45
/** Hover rush: over the light the streaks stream up to 1 + HOVER_RUSH times faster, on a critically damped spring. */
const HOVER_RUSH = 3
/** The pointer is "on the light" within this reach (poster heights), and this far either side across the lanes. */
const LIGHT_REACH = 0.025
const LANE_REACH = 0.06
const LIGHT_ON = 0.3
const LIGHT_OFF = 0.2
const CLOCK_RUSH = 0.35
const HOVER_IN = 0.35
const HOVER_OUT = 0.7

export function LumenCinch(props: LumenCinchProps) {
    const { background = DEFAULTS.background, style } = props
    const rootRef = useRef<HTMLDivElement>(null)
    const canvasRef = useRef<HTMLCanvasElement>(null)
    const propsRef = useRef(props)
    propsRef.current = props
    const wakeRef = useRef<() => void>(() => {})
    // The GPU draws the ground itself; CSS shows it until the first frame lands and whenever WebGL is unavailable.
    const [gpu, setGpu] = useState(false)

    useEffect(() => {
        wakeRef.current()
    })

    useEffect(() => {
        const rootEl = rootRef.current
        const canvasEl = canvasRef.current
        if (!rootEl || !canvasEl) return
        const root: HTMLDivElement = rootEl
        const canvas: HTMLCanvasElement = canvasEl
        const mq = typeof window.matchMedia === "function" ? window.matchMedia("(prefers-reduced-motion: reduce)") : null
        let reduced = !!(mq && mq.matches)
        const onMq = () => {
            reduced = !!(mq && mq.matches)
            wake()
        }
        mq?.addEventListener?.("change", onMq)

        let gl: WebGL2RenderingContext | null = null
        let glintProg: WebGLProgram | null = null
        let dustProg: WebGLProgram | null = null
        let downProg: WebGLProgram | null = null
        let blurProg: WebGLProgram | null = null
        let compProg: WebGLProgram | null = null
        let fieldProg: WebGLProgram | null = null
        let uGlint: Uniforms | null = null
        let uDust: Uniforms | null = null
        let uDown: Uniforms | null = null
        let uBlur: Uniforms | null = null
        let uComp: Uniforms | null = null
        let uField: Uniforms | null = null
        let quadVao: WebGLVertexArrayObject | null = null
        let emptyVao: WebGLVertexArrayObject | null = null
        let envTex: WebGLTexture | null = null
        let fibTex: WebGLTexture | null = null
        let bedTex: WebGLTexture | null = null
        let fibKey = ""
        let scene: Target | null = null
        const q4: [Target | null, Target | null] = [null, null]
        const q8: [Target | null, Target | null] = [null, null]
        let floatOK = false
        let lost = false
        let timerExt: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null = null
        const queries: { q: WebGLQuery; level: number }[] = []

        // Light buffers are R11G11B10F where it renders, RGBA16F otherwise, RGBA8 at a quarter scale last.
        let packedOK = true
        const makeTarget = (w: number, h: number, float: boolean): Target | null => {
            if (!gl) return null
            const tex = gl.createTexture()
            const fbo = gl.createFramebuffer()
            if (!tex || !fbo) return null
            gl.bindTexture(gl.TEXTURE_2D, tex)
            if (float && packedOK) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R11F_G11F_B10F, w, h, 0, gl.RGB, gl.HALF_FLOAT, null)
            else gl.texImage2D(gl.TEXTURE_2D, 0, float ? gl.RGBA16F : gl.RGBA8, w, h, 0, gl.RGBA, float ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null)
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
            gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
            gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
            const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE
            gl.bindFramebuffer(gl.FRAMEBUFFER, null)
            if (!ok) {
                gl.deleteTexture(tex)
                gl.deleteFramebuffer(fbo)
                if (float && packedOK) {
                    packedOK = false
                    return makeTarget(w, h, float)
                }
                return null
            }
            return { tex, fbo, w, h }
        }
        const dropTarget = (t: Target | null) => {
            if (!t || !gl) return
            gl.deleteTexture(t.tex)
            gl.deleteFramebuffer(t.fbo)
        }

        const initGL = (): boolean => {
            gl = canvas.getContext("webgl2", {
                alpha: true,
                antialias: false,
                depth: false,
                stencil: false,
                premultipliedAlpha: true,
                preserveDrawingBuffer: false,
                powerPreference: "low-power",
            })
            if (!gl) return false
            try {
                glintProg = compile(gl, GLINT_VS, GLINT_FS)
                dustProg = compile(gl, DUST_VS, DUST_FS)
                downProg = compile(gl, QUAD_VS, DOWN_FS)
                blurProg = compile(gl, QUAD_VS, BLUR_FS)
                compProg = compile(gl, QUAD_VS, COMP_FS)
                fieldProg = compile(gl, QUAD_VS, FIELD_FS)
            } catch (e) {
                // Sin shaders no hay luz: se queda el color de fondo, que es un final digno.
                if (!gl.isContextLost()) console.error("LumenCinch:", e)
                gl = null
                return false
            }
            uGlint = new Uniforms(gl, glintProg)
            uDust = new Uniforms(gl, dustProg)
            uDown = new Uniforms(gl, downProg)
            uBlur = new Uniforms(gl, blurProg)
            uComp = new Uniforms(gl, compProg)
            uField = new Uniforms(gl, fieldProg)
            floatOK = !!gl.getExtension("EXT_color_buffer_float") || !!gl.getExtension("EXT_color_buffer_half_float")
            gl.getExtension("OES_texture_float_linear")
            timerExt = gl.getExtension("EXT_disjoint_timer_query_webgl2") as typeof timerExt
            const quad = gl.createBuffer()
            quadVao = gl.createVertexArray()
            gl.bindVertexArray(quadVao)
            gl.bindBuffer(gl.ARRAY_BUFFER, quad)
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
            gl.enableVertexAttribArray(0)
            gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
            emptyVao = gl.createVertexArray()
            gl.bindVertexArray(null)

            // The poster's envelope: one byte per cell, sqrt-encoded.
            envTex = gl.createTexture()
            gl.bindTexture(gl.TEXTURE_2D, envTex)
            gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, ENV_U, ENV_Y, 0, gl.RED, gl.UNSIGNED_BYTE, envData())
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
            fibTex = gl.createTexture()
            bedTex = gl.createTexture()
            for (const t of [fibTex, bedTex]) {
                gl.bindTexture(gl.TEXTURE_2D, t)
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
                gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT)
            }
            fibKey = ""
            packedOK = true
            scene = null
            q4[0] = q4[1] = q8[0] = q8[1] = null
            queries.length = 0
            for (const [u, prog] of [
                [uGlint, glintProg],
                [uDust, dustProg],
                [uField, fieldProg],
            ] as [Uniforms, WebGLProgram][]) {
                gl.useProgram(prog)
                u.v4("uFc", FLOW_COEF)
            }
            return true
        }

        // ── Size & resolution ──
        let W = 0
        let H = 0
        let shown = 1
        let quality = 0
        let bufW = 0
        let bufH = 0
        let pxPerCss = 1
        const measureShown = (): boolean => {
            if (W <= 0) return false
            const r = root.getBoundingClientRect()
            const s = Math.min(2, Math.max(1, r.width / W))
            if (Math.abs(s - shown) / shown > 0.05) {
                shown = s
                return true
            }
            return false
        }
        // Resizing wipes the canvas; draw() applies a pending resize right before it paints.
        let resizePending = true
        const applyResize = () => {
            resizePending = false
            if (!gl || W <= 0 || H <= 0) return
            const dpr = Math.min(window.devicePixelRatio || 1, 2)
            let k = dpr * shown * QUALITY_LEVELS[quality]!
            const px = W * H * k * k
            if (px > MAX_PIXELS) k *= Math.sqrt(MAX_PIXELS / px)
            const bw = Math.max(1, Math.round(W * k))
            const bh = Math.max(1, Math.round(H * k))
            pxPerCss = bw / W
            if (bw === bufW && bh === bufH && scene) return
            bufW = bw
            bufH = bh
            canvas.width = bw
            canvas.height = bh
            for (const t of [scene, q4[0], q4[1], q8[0], q8[1]]) dropTarget(t)
            scene = makeTarget(bw, bh, floatOK)
            if (!scene && floatOK) {
                floatOK = false
                scene = makeTarget(bw, bh, false)
            }
            const w4 = Math.max(1, Math.ceil(bw / 4))
            const h4 = Math.max(1, Math.ceil(bh / 4))
            const w8 = Math.max(1, Math.ceil(bw / 8))
            const h8 = Math.max(1, Math.ceil(bh / 8))
            q4[0] = makeTarget(w4, h4, floatOK)
            q4[1] = makeTarget(w4, h4, floatOK)
            q8[0] = makeTarget(w8, h8, floatOK)
            q8[1] = makeTarget(w8, h8, floatOK)
        }

        // ── Pointer: the rush follows it onto the light. Leaving is caught three ways (root leave, window leave and
        //    the cursor tested against the frame's rect), since a host can swallow pointerleave. ──
        let ptrInside = false
        let ptrClientX = 0
        let ptrClientY = 0
        let ptrMoved = false
        let ptrU = 0.5
        let ptrV = 0.5
        let onLight = false
        let hover = 0
        let hoverVel = 0
        let hoverTarget = 0
        const onEnter = (e: PointerEvent) => {
            ptrClientX = e.clientX
            ptrClientY = e.clientY
            ptrMoved = true
            ptrInside = true
            start()
        }
        const onLeave = () => {
            if (!ptrInside) return
            ptrInside = false
            start()
        }
        // Touch has no hover: a press rushes it and lifting the finger lets it go.
        const onUp = (e: PointerEvent) => {
            if (e.pointerType !== "mouse") onLeave()
        }
        const onPageMove = (e: PointerEvent) => {
            if (!ptrInside) return
            ptrClientX = e.clientX
            ptrClientY = e.clientY
            ptrMoved = true
            start()
        }
        const onPageOut = (e: MouseEvent) => {
            if (!e.relatedTarget) onLeave()
        }
        root.addEventListener("pointermove", onEnter)
        root.addEventListener("pointerenter", onEnter)
        root.addEventListener("pointerleave", onLeave)
        root.addEventListener("pointerdown", onEnter)
        root.addEventListener("pointerup", onUp)
        root.addEventListener("pointercancel", onLeave)
        window.addEventListener("pointermove", onPageMove, { passive: true, capture: true })
        document.addEventListener("mouseout", onPageOut)
        window.addEventListener("blur", onLeave)

        // ── Frame map ──
        const map: FrameMap = { unit: 1, cx: 0, cy: 0, ca: 1, sa: 0, tilt: 0, persp: 1 }
        const updateMap = (p: LumenCinchProps) => {
            const pl = { ...DEFAULT_PLACEMENT, ...p.placement }
            // Contain the 1200×800 composition: S is its height, the poster's height at 100%.
            const S = Math.min(H, W / REF_ASPECT)
            map.unit = S * (num(p.scale, DEFAULTS.scale, 10, 300) / 100)
            map.cx = W / 2 + (num(pl.x, 0, -50, 50) / 100) * W
            map.cy = H / 2 + (num(pl.y, 0, -50, 50) / 100) * H
            const ang = (num(pl.angle, 0, -180, 180) * Math.PI) / 180
            map.ca = Math.cos(ang)
            map.sa = Math.sin(ang)
            map.tilt = (num(pl.tilt, 0, -80, 80) * Math.PI) / 180
            map.persp = TILT_PERSPECTIVE * Math.max(W, H, 1)
        }
        const shapeTmp: Shape = [0, 0, 0, 0]
        const setFlowUniforms = (u: Uniforms, p: LumenCinchProps, adv: Advanced, ph: number) => {
            const sh = shapeOf(p, adv, ph, shapeTmp)
            u.f4("uShape", sh[0], sh[1], sh[2], sh[3])
            u.f4("uMap", map.ca, map.sa, map.tilt, map.persp)
            u.f4("uMap2", map.unit, map.cx, map.cy, pxPerCss)
            u.f2("uFrame", W, H)
            u.f4("uDof", 0.475, 0.17, 0.011 * (num(adv.defocus, DEFAULT_ADVANCED.defocus, 0, 300) / 100), 0.45 * num(adv.streakWidth, DEFAULT_ADVANCED.streakWidth, 1, 20))
            u.i1("uEnv", 7)
        }

        // ── Loop state ──
        let raf = 0
        let running = false
        let visible = true
        let clock = 0
        let flowPos = 0
        let lastTick = -1
        let due = 0
        let lastDrawAt = 0
        let lastRate = 0
        let dirty = true
        let lastProps: LumenCinchProps | null = null
        let lateEma = 1
        let gpuEma = 0
        let goodFor = 0
        let slowFor = 0
        let banUntil = 0
        let drawn = 0
        let painted = false
        let measuredAt = 0
        let warm = 0

        const pass = (t: Target | null, prog: WebGLProgram) => {
            if (!gl || !t) return
            gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo)
            gl.viewport(0, 0, t.w, t.h)
            gl.useProgram(prog)
            gl.bindVertexArray(quadVao)
            gl.drawArrays(gl.TRIANGLES, 0, 3)
        }

        const draw = () => {
            if (resizePending) applyResize()
            if (!gl || lost || !glintProg || !dustProg || !downProg || !blurProg || !compProg || !fieldProg) return
            if (!uGlint || !uDust || !uDown || !uBlur || !uComp || !uField || !scene) return
            if (W <= 0 || H <= 0) return
            const p = propsRef.current
            const adv: Advanced = { ...DEFAULT_ADVANCED, ...p.advanced }
            updateMap(p)
            const seed = Math.round(num(adv.seed, DEFAULT_ADVANCED.seed, 0, 99))
            const dens = num(p.density, DEFAULTS.density, 10, 200) / 100
            const lanesBase = num(adv.lanes, DEFAULT_ADVANCED.lanes, 10, 200)
            const NL = Math.max(2, Math.round(lanesBase * dens))

            // Fibres: rebuilt only when their count or seed changes.
            const nFib = Math.max(6, Math.round(lanesBase * FIBRES_PER_LANE * dens))
            const nBed = Math.max(8, Math.round(lanesBase * BED_PER_LANE * dens))
            const fk = `${nFib}|${nBed}|${seed}`
            if (fk !== fibKey) {
                fibKey = fk
                const fib = buildFibres(nFib, nBed, seed)
                gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
                gl.bindTexture(gl.TEXTURE_2D, fibTex)
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, FIB_W, FIB_H, 0, gl.RGBA, gl.UNSIGNED_BYTE, fib.bright)
                gl.generateMipmap(gl.TEXTURE_2D)
                gl.bindTexture(gl.TEXTURE_2D, bedTex)
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, FIB_W, FIB_H, 0, gl.RED, gl.UNSIGNED_BYTE, fib.bed)
                gl.generateMipmap(gl.TEXTURE_2D)
            }

            let q: WebGLQuery | null = null
            if (timerExt && queries.length < 4) {
                q = gl.createQuery()
                if (q) gl.beginQuery(timerExt.TIME_ELAPSED_EXT, q)
            }

            const period = num(adv.breathePeriod, DEFAULT_ADVANCED.breathePeriod, 500, 30000) / 1000
            const ph = (2 * Math.PI * clock) / period
            const outScale = floatOK ? 1 : 0.25
            const fringeK = num(p.fringe, DEFAULTS.fringe, 0, 100) / 100
            const coreE = asLight(parseColor(adv.coreColor, [1, 0.91, 0.82]))
            const baseE = asLight(parseColor(p.baseColor, [1, 0.54, 0.23]))
            const accE = asLight(parseColor(p.accentColor, [0.37, 0.88, 0.88]))
            const vioE = asLight(parseColor(adv.violetColor, [0.54, 0.42, 1]))
            const midE = asLight(parseColor(adv.midColor, [0.55, 0.42, 0.38]))
            const hazeE = asLight(parseColor(adv.hazeColor, [0.43, 0.25, 0.2]))
            const dustE = asLight(parseColor(adv.dustColor, [0.85, 0.82, 0.78]))

            gl.activeTexture(gl.TEXTURE7)
            gl.bindTexture(gl.TEXTURE_2D, envTex)

            // ── Light buffer: fibres and haze, then glints and glitter added on top ──
            gl.bindFramebuffer(gl.FRAMEBUFFER, scene.fbo)
            gl.viewport(0, 0, scene.w, scene.h)
            gl.useProgram(fieldProg)
            setFlowUniforms(uField, p, adv, ph)
            gl.activeTexture(gl.TEXTURE3)
            gl.bindTexture(gl.TEXTURE_2D, fibTex)
            gl.activeTexture(gl.TEXTURE4)
            gl.bindTexture(gl.TEXTURE_2D, bedTex)
            uField.i1("uFib", 3)
            uField.i1("uBed", 4)
            uField.f2("uBuf", bufW, bufH)
            const fibK = num(adv.fibres, DEFAULT_ADVANCED.fibres, 0, 300) / 100
            const fibGain = fibK * 34 * Math.pow(110 / nFib, 0.5)
            const bedGain = fibK * 18 * Math.pow(184 / nBed, 0.5)
            uField.f4("uFibP", flowPos * 0.6, bedGain, fibGain, 1.6 * fringeK)
            uField.f3("uMidE", midE[0], midE[1], midE[2])
            // Warm and cool kinds carry the core's red energy, so the hue picks the colour.
            const atCore = (c: RGB, k: number): RGB => {
                const m = (k * coreE[0]) / Math.max(c[0], c[1], c[2], 1e-3)
                return [c[0] * m, c[1] * m, c[2] * m]
            }
            const kinds: [RGB, RGB, RGB, RGB] = [coreE, atCore(baseE, 0.8), atCore(accE, 1), atCore(vioE, 1)]
            uField.f3("uK0", kinds[0][0], kinds[0][1], kinds[0][2])
            uField.f3("uK1", kinds[1][0], kinds[1][1], kinds[1][2])
            uField.f3("uK2", kinds[2][0], kinds[2][1], kinds[2][2])
            uField.f3("uK3", kinds[3][0], kinds[3][1], kinds[3][2])
            // In focus the cool fibres are mostly white.
            const cool = (k: RGB): RGB => [k[0] * 0.25 + coreE[0] * 0.75, k[1] * 0.25 + coreE[1] * 0.75, k[2] * 0.25 + coreE[2] * 0.75]
            const k2s = cool(kinds[2])
            const k3s = cool(kinds[3])
            uField.f3("uK2s", k2s[0], k2s[1], k2s[2])
            uField.f3("uK3s", k3s[0], k3s[1], k3s[2])
            const hazeAmt = (num(adv.haze, DEFAULT_ADVANCED.haze, 0, 200) / 100) * 1.35
            const nrm = (c: RGB): RGB => {
                const m = Math.max(c[0], c[1], c[2], 1e-3)
                return [c[0] / m, c[1] / m, c[2] / m]
            }
            const hazeN = nrm(hazeE)
            uField.f4("uHazeN", hazeN[0], hazeN[1], hazeN[2], Math.max(hazeE[0], hazeE[1], hazeE[2]) * hazeAmt)
            const coreN = nrm(coreE)
            const baseN = nrm(baseE)
            uField.f3("uCoreN", coreN[0], coreN[1], coreN[2])
            uField.f3("uBaseN", baseN[0], baseN[1], baseN[2])
            uField.f2("uField", 0.94 + 0.06 * Math.sin(ph), outScale)
            gl.bindVertexArray(quadVao)
            gl.drawArrays(gl.TRIANGLES, 0, 3)
            gl.enable(gl.BLEND)
            gl.blendFunc(gl.ONE, gl.ONE)
            gl.bindVertexArray(emptyVao)

            const cell = Math.max(0.03, num(adv.streakLength, DEFAULT_ADVANCED.streakLength, 5, 60) / 100) * 1.4
            const NS = Math.max(1, Math.min(64, Math.ceil(RANGE_LEN / cell)))
            gl.useProgram(glintProg)
            setFlowUniforms(uGlint, p, adv, ph)
            uGlint.f4("uGl", NL, NS, RANGE_LEN / NS, RANGE_Y0)
            uGlint.f4("uGl2", RANGE_LEN, flowPos, num(adv.occupancy, DEFAULT_ADVANCED.occupancy, 5, 100) / 100, seed)
            uGlint.f4(
                "uGl3",
                0.45 * num(adv.streakWidth, DEFAULT_ADVANCED.streakWidth, 1, 20),
                3.2 * Math.pow(46 / NL, 0.5),
                num(adv.cyanShare, DEFAULT_ADVANCED.cyanShare, 0, 100) / 100,
                num(adv.violetShare, DEFAULT_ADVANCED.violetShare, 0, 100) / 100
            )
            uGlint.f4("uGl4", num(adv.flicker, DEFAULT_ADVANCED.flicker, 0, 100) / 100, clock, 0.45 * fringeK, 0.6 * fringeK)
            const gBase = atCore(baseE, 0.8)
            const gAcc = atCore(accE, 1)
            const gVio = atCore(vioE, 1)
            uGlint.f3("uCoreE", coreE[0], coreE[1], coreE[2])
            uGlint.f3("uBaseE", gBase[0], gBase[1], gBase[2])
            uGlint.f3("uAccE", gAcc[0], gAcc[1], gAcc[2])
            uGlint.f3("uVioE", gVio[0], gVio[1], gVio[2])
            uGlint.f1("uOut", outScale)
            gl.drawArraysInstanced(gl.TRIANGLES, 0, GLINT_SEG * 6, NL * NS)

            const dustAmt = num(adv.dust, DEFAULT_ADVANCED.dust, 0, 200) / 50
            if (dustAmt > 0) {
                // Glitter dots keep their CSS size, so their count follows the on-screen size of the flow.
                const zoom = Math.min(3, Math.max(0.03, (map.unit / REF_H) ** 2))
                const nDust = Math.round(DUST_PER_UNIT * RANGE_LEN * Math.min(2, dustAmt) * zoom)
                gl.useProgram(dustProg)
                setFlowUniforms(uDust, p, adv, ph)
                uDust.f4("uDu", RANGE_LEN, flowPos, Math.max(1, 0.75 * pxPerCss), 1.1 * Math.max(1, dustAmt / 2))
                uDust.f4("uDu2", seed, clock, RANGE_Y0, 0.06)
                uDust.f3("uDustE", dustE[0], dustE[1], dustE[2])
                uDust.f1("uOut", outScale)
                gl.drawArrays(gl.POINTS, 0, nDust)
            }
            gl.disable(gl.BLEND)

            // ── Bloom: ¼ and ⅛ size ──
            const bloomAmt = num(adv.bloom, DEFAULT_ADVANCED.bloom, 0, 200) / 100
            if (bloomAmt > 0 && q4[0] && q4[1] && q8[0] && q8[1]) {
                gl.activeTexture(gl.TEXTURE0)
                gl.useProgram(downProg)
                uDown.i1("uSrc", 0)
                gl.bindTexture(gl.TEXTURE_2D, scene.tex)
                uDown.f2("uSrcPx", 1 / scene.w, 1 / scene.h)
                uDown.f2("uDstRes", q4[0].w, q4[0].h)
                pass(q4[0], downProg)
                gl.bindTexture(gl.TEXTURE_2D, q4[0].tex)
                uDown.f2("uSrcPx", 1 / q4[0].w, 1 / q4[0].h)
                uDown.f2("uDstRes", q8[0].w, q8[0].h)
                pass(q8[0], downProg)
                gl.useProgram(blurProg)
                uBlur.i1("uSrc", 0)
                for (const [pair, sx, sy] of [
                    [q4, 1 / q4[0].w, 1 / q4[0].h],
                    [q8, 1 / q8[0].w, 1 / q8[0].h],
                ] as [[Target | null, Target | null], number, number][]) {
                    const a = pair[0]
                    const b = pair[1]
                    if (!a || !b) continue
                    uBlur.f2("uDstRes", a.w, a.h)
                    gl.bindTexture(gl.TEXTURE_2D, a.tex)
                    uBlur.f2("uStep", sx, 0)
                    pass(b, blurProg)
                    gl.bindTexture(gl.TEXTURE_2D, b.tex)
                    uBlur.f2("uStep", 0, sy)
                    pass(a, blurProg)
                }
            }

            // ── Composite ──
            gl.bindFramebuffer(gl.FRAMEBUFFER, null)
            gl.viewport(0, 0, bufW, bufH)
            gl.useProgram(compProg)
            gl.activeTexture(gl.TEXTURE0)
            gl.bindTexture(gl.TEXTURE_2D, scene.tex)
            gl.activeTexture(gl.TEXTURE1)
            gl.bindTexture(gl.TEXTURE_2D, q4[0] ? q4[0].tex : scene.tex)
            gl.activeTexture(gl.TEXTURE2)
            gl.bindTexture(gl.TEXTURE_2D, q8[0] ? q8[0].tex : scene.tex)
            uComp.i1("uScene", 0)
            uComp.i1("uBloomA", 1)
            uComp.i1("uBloomB", 2)
            uComp.f2("uBuf", bufW, bufH)
            uComp.f4("uLook", num(adv.exposure, DEFAULT_ADVANCED.exposure, 20, 400) / 140, Math.min(0.9, 0.6 * bloomAmt), 1 / outScale, pxPerCss)
            const bg = parseColorA(p.background, [0.075, 0.07, 0.07])
            uComp.f4("uBg", bg.c[0], bg.c[1], bg.c[2], bg.a)
            uComp.f4(
                "uFx",
                (num(adv.grain, DEFAULT_ADVANCED.grain, 0, 100) / 100) * 0.12,
                num(adv.vignette, DEFAULT_ADVANCED.vignette, 0, 100) / 100,
                0.06 * (num(adv.stars, DEFAULT_ADVANCED.stars, 0, 200) / 50),
                clock
            )
            uComp.f3("uDustE", dustE[0], dustE[1], dustE[2])
            uComp.f1("uSeed", seed)
            gl.bindVertexArray(quadVao)
            gl.drawArrays(gl.TRIANGLES, 0, 3)
            gl.bindVertexArray(null)

            if (q && timerExt) {
                gl.endQuery(timerExt.TIME_ELAPSED_EXT)
                queries.push({ q, level: quality })
            }
            drawn++
            // Hand the ground to the GPU only once a frame is actually on the canvas.
            if (!painted) {
                painted = true
                setGpu(true)
            }
        }

        const pollQueries = () => {
            if (!gl || !timerExt) return
            const disjoint = gl.getParameter(timerExt.GPU_DISJOINT_EXT)
            while (queries.length) {
                const { q, level } = queries[0]!
                if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) break
                const ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6
                gl.deleteQuery(q)
                queries.shift()
                if (!disjoint && level === quality && warm > 30) gpuEma = gpuEma ? gpuEma * 0.9 + ms * 0.1 : ms
            }
        }

        /** Overall pace at Speed, before the rush. */
        const paceOf = (p: LumenCinchProps): number => num(p.speed, DEFAULTS.speed, 0, 100) / 50
        /** Extra flow pace from the hover rush, as a multiple of the pace (0 at rest). */
        const rushOf = (adv: Advanced): number => HOVER_RUSH * (num(adv.hover, DEFAULT_ADVANCED.hover, 0, 100) / 100) * hover

        /** How often to draw: 60 while the rush changes pace or streaks cross fast, 30 for slow drift, 0 when still. */
        const wantRate = (p: LumenCinchProps): number => {
            const adv = { ...DEFAULT_ADVANCED, ...p.advanced }
            const spd = paceOf(p) * (1 + rushOf(adv))
            if (reduced || spd <= 0) return 0
            if (hover !== hoverTarget) return 60
            const flowPx = FLOW_RATE * (num(adv.flowSpeed, DEFAULT_ADVANCED.flowSpeed, 0, 200) / 100) * spd * map.unit
            return flowPx > SMOOTH_FLOW_PX ? 60 : 30
        }

        const tick = (now: number) => {
            raf = 0
            if (!running) return
            const dt = lastTick < 0 ? 1 / 60 : Math.min(0.1, (now - lastTick) / 1000)
            lastTick = now
            const p = propsRef.current
            const adv = { ...DEFAULT_ADVANCED, ...p.advanced }
            const spd = paceOf(p)
            const rush = rushOf(adv)
            if (!reduced) {
                clock = (clock + dt * spd * (1 + CLOCK_RUSH * rush)) % 36000
                flowPos = (flowPos + dt * spd * (1 + rush) * FLOW_RATE * (num(adv.flowSpeed, DEFAULT_ADVANCED.flowSpeed, 0, 200) / 100)) % 3600
            }

            // One rect read per frame, only when the pointer moved.
            if (ptrMoved) {
                ptrMoved = false
                const r = root.getBoundingClientRect()
                if (r.width <= 0 || r.height <= 0 || ptrClientX < r.left || ptrClientX >= r.right || ptrClientY < r.top || ptrClientY >= r.bottom) ptrInside = false
                else {
                    ptrU = (ptrClientX - r.left) / r.width
                    ptrV = (ptrClientY - r.top) / r.height
                }
            }
            updateMap(p)
            // On the light? Tested every frame while the pointer is in, since the light breathes under a still cursor.
            onLight = false
            if (ptrInside && !reduced && W > 0 && H > 0) {
                const sh = shapeOf(p, adv, (2 * Math.PI * clock) / (num(adv.breathePeriod, DEFAULT_ADVANCED.breathePeriod, 500, 30000) / 1000), shapeTmp)
                const [wx, wy] = frameToWorld(map, ptrU * W, ptrV * H)
                const env = envData()
                const R = LIGHT_REACH
                const e = Math.max(
                    lightAt(env, sh, wx, wy, LANE_REACH),
                    lightAt(env, sh, wx - R, wy, LANE_REACH),
                    lightAt(env, sh, wx + R, wy, LANE_REACH),
                    lightAt(env, sh, wx, wy - R, LANE_REACH),
                    lightAt(env, sh, wx, wy + R, LANE_REACH)
                )
                onLight = e > (hoverTarget > 0 ? LIGHT_OFF : LIGHT_ON)
            }
            hoverTarget = onLight ? 1 : 0
            // The rush on a critically damped spring, in fixed ~4 ms substeps so it runs the same at any refresh rate.
            const wh = 4.74 / (hoverTarget > hover ? HOVER_IN : HOVER_OUT)
            const steps = Math.ceil(dt * 240)
            const h = steps > 0 ? dt / steps : 0
            for (let i = 0; i < steps; i++) {
                hoverVel += (wh * wh * (hoverTarget - hover) - 2 * wh * hoverVel) * h
                hover += hoverVel * h
            }
            if (hover > 1) {
                hover = 1
                hoverVel = Math.min(hoverVel, 0)
            } else if (hover < 0) {
                hover = 0
                hoverVel = Math.max(hoverVel, 0)
            }
            if (Math.abs(hoverTarget - hover) < 0.001 && Math.abs(hoverVel) < 0.01) {
                hover = hoverTarget
                hoverVel = 0
            }

            if (!sameProps(p, lastProps)) {
                lastProps = p
                dirty = true
            }
            const rate = wantRate(p)
            const period = rate > 0 ? 1000 / rate : 0
            if (rate > 0 && due > now + period) due = now + period
            let doDraw = dirty
            if (!doDraw && rate > 0 && now >= due - 3) doDraw = true
            if (rate === 0 && lastRate > 0) doDraw = true
            lastRate = rate
            if (doDraw) {
                if (rate > 0) {
                    due += period
                    if (due < now - period) due = now + period
                }
                pollQueries()
                adaptQuality(now, period, lastDrawAt > 0 ? (now - lastDrawAt) / 1000 : 0)
                lastDrawAt = now
                draw()
                dirty = false
                warm++
            }
            if (drawn - measuredAt >= 30) {
                measuredAt = drawn
                if (measureShown()) resizePending = true
            }
            if (rate > 0 || dirty) raf = requestAnimationFrame(tick)
            else {
                running = false
                lastTick = -1
                lastDrawAt = 0
            }
        }

        /** Step resolution down when frames run late and the GPU is the cause; win it back later. */
        const adaptQuality = (now: number, period: number, dt: number) => {
            if (period <= 0 || warm < 30 || dt <= 0 || dt > 0.25) return
            const late = (dt * 1000) / period
            lateEma = lateEma * 0.9 + late * 0.1
            const gpuShare = timerExt ? gpuEma / period : late
            if (lateEma > 1.3 && gpuShare > 0.6) {
                slowFor += dt
                goodFor = 0
            } else {
                slowFor = 0
                goodFor += dt
            }
            if (slowFor > 0.5 && quality < QUALITY_LEVELS.length - 1) {
                quality++
                slowFor = goodFor = 0
                banUntil = now + 4000
                gpuEma = 0
                resizePending = true
            } else if (goodFor > 4 && quality > 0 && now > banUntil && hover === hoverTarget && (!timerExt || gpuEma < period * 0.45)) {
                quality--
                goodFor = 0
                gpuEma = 0
                banUntil = now + 8000
                resizePending = true
            }
        }

        /** Run the loop without forcing a draw (the pointer only needs the loop running). */
        const start = () => {
            if (running || !visible || lost || !gl) return
            running = true
            lastTick = -1
            due = 0
            raf = requestAnimationFrame(tick)
        }
        const wake = () => {
            dirty = true
            if (running || !visible || lost || !gl) return
            running = true
            lastTick = -1
            due = 0
            raf = requestAnimationFrame(tick)
        }
        wakeRef.current = () => {
            if (!sameProps(propsRef.current, lastProps)) wake()
        }

        // ── Observers ──
        const ro = new ResizeObserver((entries) => {
            const cr = entries[entries.length - 1]!.contentRect
            W = cr.width
            H = cr.height
            measureShown()
            resizePending = true
            draw()
            wake()
        })
        ro.observe(root)
        const io =
            typeof IntersectionObserver === "function"
                ? new IntersectionObserver((entries) => {
                      visible = entries[entries.length - 1]!.isIntersecting && document.visibilityState !== "hidden"
                      if (visible) wake()
                  })
                : null
        io?.observe(root)
        const onVis = () => {
            visible = document.visibilityState !== "hidden"
            if (visible) wake()
        }
        document.addEventListener("visibilitychange", onVis)

        const onLost = (e: Event) => {
            e.preventDefault()
            lost = true
            painted = false
            setGpu(false)
            running = false
            if (raf) cancelAnimationFrame(raf)
            raf = 0
        }
        const onRestored = () => {
            lost = false
            if (initGL()) {
                bufW = bufH = 0
                resizePending = true
                wake()
            }
        }
        canvas.addEventListener("webglcontextlost", onLost)
        canvas.addEventListener("webglcontextrestored", onRestored)

        if (initGL()) {
            const r = root.getBoundingClientRect()
            W = root.clientWidth || r.width
            H = root.clientHeight || r.height
            measureShown()
            resizePending = true
            wake()
        }

        return () => {
            running = false
            if (raf) cancelAnimationFrame(raf)
            wakeRef.current = () => {}
            ro.disconnect()
            io?.disconnect()
            mq?.removeEventListener?.("change", onMq)
            document.removeEventListener("visibilitychange", onVis)
            root.removeEventListener("pointermove", onEnter)
            root.removeEventListener("pointerenter", onEnter)
            root.removeEventListener("pointerleave", onLeave)
            root.removeEventListener("pointerdown", onEnter)
            root.removeEventListener("pointerup", onUp)
            root.removeEventListener("pointercancel", onLeave)
            window.removeEventListener("pointermove", onPageMove, { capture: true })
            document.removeEventListener("mouseout", onPageOut)
            window.removeEventListener("blur", onLeave)
            canvas.removeEventListener("webglcontextlost", onLost)
            canvas.removeEventListener("webglcontextrestored", onRestored)
            if (gl) {
                for (const t of [scene, q4[0], q4[1], q8[0], q8[1]]) dropTarget(t)
                for (const pr of [glintProg, dustProg, downProg, blurProg, compProg, fieldProg]) if (pr) gl.deleteProgram(pr)
                if (envTex) gl.deleteTexture(envTex)
                if (fibTex) gl.deleteTexture(fibTex)
                if (bedTex) gl.deleteTexture(bedTex)
            }
        }
    }, [])

    // The root fills any frame and the hourglass is contained in it.
    return (
        <div
            ref={rootRef}
            style={{
                position: "relative",
                width: "100%",
                height: "100%",
                aspectRatio: `${REF_W} / ${REF_H}`,
                ...style,
                overflow: "hidden",
                background: gpu ? undefined : background,
                touchAction: "pan-y",
            }}
        >
            <canvas ref={canvasRef} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: "block", pointerEvents: "none" }} />
        </div>
    )
}
