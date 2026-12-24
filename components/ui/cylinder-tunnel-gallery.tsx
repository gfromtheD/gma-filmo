"use client"

// Cylinder Tunnel Gallery (kedhar-components), adapted for GMA: our posters in 16:9, dark palette, content overlaid
// inside the tunnel, and `three` loaded on demand so the hero text still arrives with the server HTML.
import { useEffect, useRef } from "react"
import type { CSSProperties, ReactNode } from "react"
import type * as Three from "three"

// `three` empieza a bajar en cuanto se carga este archivo en el navegador, no al montar el componente (tras hidratar).
let threeModule: Promise<typeof Three> | null = null
const loadThree = () => (threeModule ??= import("three"))
if (typeof window !== "undefined") void loadThree()

// #region tunnel
/** 16:9 tiles: 14 around (≈2.50 wide) and 26 rings along 39.4 units (≈1.41 tall). */
export const TUBE = { radius: 6, length: 39.4, around: 14, rings: 26, fill: 0.93 }

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)
const smooth = (a: number, b: number, v: number) => {
  const k = clamp01((v - a) / (b - a))
  return k * k * (3 - 2 * k)
}

/** Camera for dive progress p (0 = at the mouth looking down the tube, 1 = turned to face the wall). */
export function cameraAt(p: number) {
  const dive = smooth(0, 0.62, p)
  const turn = smooth(0.55, 1, p)
  const z = -2 - dive * (TUBE.length - 16) - turn * 4
  return { z, y: -turn * TUBE.radius * 0.18, pitch: turn * (Math.PI / 2) }
}

/** Trigger mode: straight down the axis towards the dark far end, no turn (p = 1 is right in front of the end disc). */
export function diveAt(p: number) {
  return { z: -2 - clamp01(p) * (TUBE.length - 3.5), y: 0, pitch: 0 }
}

/** Trigger mode: how dark the screen is at dive progress p (the dark end swallows the view before the hand-over). */
export function darknessAt(p: number) {
  return smooth(0.5, 1, p)
}

/** Trigger mode: fired on `window` when the dive ends, with the screen black and the next section already in place
 * underneath (so it can play its own entrance while the black opens up). */
export const TUNNEL_EXIT_EVENT = "ctg:exit"

/** Centre and orientation of tile (ring, i): on the inner wall, facing the axis, image-up along +z.
 * Rings alternate by half a tile, like brickwork. */
export function tileAt(ring: number, i: number) {
  const step = (Math.PI * 2) / TUBE.around
  const theta = i * step + (ring % 2 ? step / 2 : 0)
  const pitch = TUBE.length / TUBE.rings
  return {
    x: TUBE.radius * Math.cos(theta),
    y: TUBE.radius * Math.sin(theta),
    z: -(ring + 0.5) * pitch,
    theta,
    w: TUBE.radius * step * TUBE.fill,
    h: pitch * TUBE.fill,
  }
}

/** Which photo a tile shows: neighbours around and along the tube never repeat. */
export function photoFor(ring: number, i: number, n: number) {
  return (i * 3 + ring * 5 + (ring % 2) * 7) % n
}

/** The unattended loop: dive in, hold on the wall, float back out (period in s). */
export function autoDive(t: number, period = 11) {
  const c = (t % period) / period
  if (c < 0.12) return 0
  if (c < 0.5) return smooth(0.12, 0.5, c)
  if (c < 0.66) return 1
  return 1 - smooth(0.66, 1, c)
}
// #endregion

export type TunnelImage = { src: string; alt?: string }

export type CylinderTunnelGalleryProps = {
  /** Keep this array stable (memoise it): a new array rebuilds the whole scene. */
  images: readonly TunnelImage[]
  /** "scroll": the dive follows page scroll through a pinned track. "auto": it loops on its own.
   * "trigger": the first scroll down at the top of the page plays the whole dive, then scrolls past the tunnel;
   * the tunnel is then reset behind the scenes, so coming back up finds the hero ready (no rewind). */
  mode?: "scroll" | "auto" | "trigger"
  /** In trigger mode: ignore scroll gestures (e.g. while a form is open over the tunnel). */
  paused?: boolean
  /** Scroll length of the track in scroll mode (a CSS length). Equal to `height` = no dive. */
  track?: string
  /** Height of the pinned view. */
  height?: string
  /** Twist speed in turns per minute. */
  spin?: number
  /** Scene colours: what shows before the first frame, the grout between tiles and the far end. */
  background?: string
  grout?: string
  /** Rendered inside the pinned view, over the tunnel. It fades out as the dive starts. */
  children?: ReactNode
  /** Let the overlay scroll on its own (tall content such as a form). Off by default: it would swallow the page scroll. */
  overlayScroll?: boolean
  className?: string
  style?: CSSProperties
}

/** Progress after which the overlay is fully gone (and stops catching clicks). */
const OVERLAY_GONE_AT = 0.3
/** Trigger mode: length of the dive (ms). */
const DIVE_MS = 1240
/** Trigger mode: once the screen is black, the black opens from the centre outwards over the next section. */
const REVEAL_MS = 1150
/** Width of the soft edge of that opening, as a fraction of the half-diagonal of the screen. */
const REVEAL_SOFTNESS = 0.45
const easeOutCubic = (k: number) => 1 - (1 - clamp01(k)) ** 3
/** Trigger mode: a swipe must travel this far (px) before it counts as "scroll down". */
const SWIPE_PX = 12
const DOWN_KEYS = new Set(["ArrowDown", "PageDown", " ", "End"])
/** Device pixel ratio cap for the tunnel canvas. */
const MAX_PIXEL_RATIO = 1.5
/** If some poster is still missing after this long (ms), the tunnel shows anyway with what it has. */
const REVEAL_TIMEOUT_MS = 4000
/** The tile under the pointer is looked up at most this often (ms), not on every frame. */
const PICK_INTERVAL_MS = 80


const CSS =
  ".ctg-root{position:relative;display:block;width:100%}" +
  ".ctg-pin{position:sticky;top:0;width:100%;overflow:hidden}" +
  // the tunnel only shows up complete: transparent until every poster is loaded, decoded and on the GPU
  ".ctg-canvas{position:absolute;inset:0;width:100%;height:100%;display:block;opacity:0;transition:opacity .7s ease-out}" +
  ".ctg-root[data-ctg-ready] .ctg-canvas{opacity:1}" +
  "@media (prefers-reduced-motion:reduce){.ctg-canvas{transition:none}}" +
  ".ctg-veil{position:absolute;inset:0;pointer-events:none;opacity:max(0,calc(1 - var(--ctg-p,0) * 3.4));" +
  "background:linear-gradient(#0e0e11cc,transparent 22%,transparent 78%,#0e0e11aa)," +
  "radial-gradient(ellipse 62% 56% at 50% 52%,#0e0e11e6 15%,rgba(14,14,17,.72) 50%,rgba(14,14,17,.12) 100%)}" +
  ".ctg-land{position:absolute;inset:0;pointer-events:none;background:linear-gradient(transparent 45%,#070709 96%);" +
  "opacity:clamp(0,calc((var(--ctg-p,0) - .78) * 4.5),1)}" +
  ".ctg-overlay{position:absolute;inset:0;display:flex;flex-direction:column;opacity:max(0,calc(1 - var(--ctg-p,0) * 3.4))}" +
  ".ctg-root[data-ctg-gone] .ctg-overlay{visibility:hidden}" +
  ".ctg-overlay[data-scroll]{overflow-y:auto}" +
  // fixed black: it fills up at the end of the dive and then opens from the centre (a soft-edged hole that grows)
  ".ctg-black{position:fixed;inset:0;z-index:60;pointer-events:none;background:#050506;opacity:var(--ctg-black,0);" +
  "--ctg-mask:radial-gradient(circle at 50% 50%,transparent calc(var(--ctg-hole,-9999) * 1px)," +
  "#000 calc((var(--ctg-hole,-9999) + var(--ctg-soft,0)) * 1px));" +
  "-webkit-mask-image:var(--ctg-mask);mask-image:var(--ctg-mask)}" +
  ".ctg-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}"

/** A white rounded-rectangle mask, so tiles get soft corners without extra geometry. */
function roundedMask(THREE: typeof Three) {
  const c = document.createElement("canvas")
  c.width = 224
  c.height = 126
  const g = c.getContext("2d")
  if (g) {
    g.fillStyle = "#000"
    g.fillRect(0, 0, c.width, c.height)
    g.fillStyle = "#fff"
    g.beginPath()
    g.roundRect(3, 3, c.width - 6, c.height - 6, 9)
    g.fill()
  }
  return new THREE.CanvasTexture(c)
}

/** Columns across each tile: enough for the bend to read as a smooth curve, not as facets. */
const TILE_SEGMENTS = 24

/** A tile bent onto the wall: every column lies on the tube's circle instead of on a flat chord.
 * Local axes as in `basis`: x along the wall, y along the tube, z toward the axis. */
function bentTile(THREE: typeof Three, w: number, h: number, radius: number) {
  const geo = new THREE.PlaneGeometry(w, h, TILE_SEGMENTS, 1)
  const pos = geo.attributes.position
  if (!pos) return geo
  for (let k = 0; k < pos.count; k++) {
    const a = pos.getX(k) / radius
    pos.setX(k, radius * Math.sin(a))
    pos.setZ(k, radius * (1 - Math.cos(a)))
  }
  pos.needsUpdate = true
  geo.computeBoundingSphere()
  return geo
}

/** Crop the texture like `object-fit: cover` so posters are never stretched onto the tile. */
function coverFit(texture: Three.Texture, tileAspect: number) {
  const image = texture.image as { width?: number; height?: number } | undefined
  if (!image?.width || !image.height) return
  const aspect = image.width / image.height
  if (aspect > tileAspect) texture.repeat.set(tileAspect / aspect, 1)
  else texture.repeat.set(1, aspect / tileAspect)
  texture.offset.set((1 - texture.repeat.x) / 2, (1 - texture.repeat.y) / 2)
  texture.needsUpdate = true
}

export default function CylinderTunnelGallery({
  images,
  mode = "scroll",
  track = "320svh",
  height = "100svh",
  spin = 1.4,
  background = "#0e0e11",
  grout = "#0a0a0c",
  children,
  overlayScroll = false,
  paused = false,
  className,
  style,
}: CylinderTunnelGalleryProps) {
  const rootRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const pausedRef = useRef(paused)
  pausedRef.current = paused

  useEffect(() => {
    const root = rootRef.current
    const canvas = canvasRef.current
    if (!root || !canvas || images.length === 0) return
    let cleanup: (() => void) | null = null
    let disposed = false
    void loadThree().then((THREE) => {
      if (!disposed) cleanup = mountTunnel(THREE, root, canvas, images, mode, spin, background, grout, () => pausedRef.current)
    })
    return () => {
      disposed = true
      cleanup?.()
      root.style.removeProperty("--ctg-p")
      root.removeAttribute("data-ctg-gone")
      root.removeAttribute("data-ctg-ready")
      for (const name of ["--ctg-black", "--ctg-hole", "--ctg-soft"]) root.style.removeProperty(name)
    }
  }, [images, mode, spin, background, grout])

  return (
    <div
      ref={rootRef}
      className={"ctg-root" + (className ? " " + className : "")}
      style={{ height: mode === "scroll" ? track : height, ...style }}
    >
      <style>{CSS}</style>
      <div className="ctg-pin" style={{ height, minHeight: height, background }}>
        <canvas ref={canvasRef} className="ctg-canvas" aria-hidden="true" />
        <div className="ctg-veil" aria-hidden="true" />
        {mode !== "trigger" && <div className="ctg-land" aria-hidden="true" />}
        {children && <div className="ctg-overlay" data-scroll={overlayScroll || undefined}>{children}</div>}
      </div>
      {/* fixed: it stays over the screen while the page jumps to the next section underneath */}
      {mode === "trigger" && <div className="ctg-black" aria-hidden="true" />}
      <ul className="ctg-sr">
        {images.map((im, i) => (
          <li key={i}>{im.alt ?? "Imagen " + (i + 1)}</li>
        ))}
      </ul>
    </div>
  )
}

function mountTunnel(
  THREE: typeof Three,
  root: HTMLDivElement,
  canvas: HTMLCanvasElement,
  list: readonly TunnelImage[],
  mode: NonNullable<CylinderTunnelGalleryProps["mode"]>,
  spin: number,
  background: string,
  grout: string,
  isPaused: () => boolean,
): () => void {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)")
  let gl: Three.WebGLRenderer
  try {
    gl = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false })
  } catch {
    return () => undefined
  }
  // 1.5× is indistinguishable on a moving tunnel and draws ~44 % fewer pixels than 2× on retina screens
  gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO))
  gl.outputColorSpace = THREE.SRGBColorSpace
  gl.setClearColor(new THREE.Color(background), 1)
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 200)
  camera.rotation.order = "YXZ"
  const tube = new THREE.Group()
  scene.add(tube)

  // the grout: a cylinder just behind the tiles, seen from inside (the tiles are bent onto the circle,
  // so they never dip behind it)
  const wallGeo = new THREE.CylinderGeometry(TUBE.radius + 0.2, TUBE.radius + 0.2, TUBE.length + 2, 64, 1, true)
  wallGeo.rotateX(Math.PI / 2)
  wallGeo.translate(0, 0, -TUBE.length / 2)
  const wallMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(grout), side: THREE.BackSide })
  tube.add(new THREE.Mesh(wallGeo, wallMat))
  // the far end: a black disc
  const endGeo = new THREE.CircleGeometry(TUBE.radius + 0.5, 64)
  const endMat = new THREE.MeshBasicMaterial({ color: 0x050506 })
  const end = new THREE.Mesh(endGeo, endMat)
  end.position.z = -TUBE.length + 0.02
  tube.add(end)

  const sample = tileAt(0, 0)
  const tileAspect = sample.w / sample.h
  const loader = new THREE.TextureLoader()
  const mask = roundedMask(THREE)
  // Every poster is loaded, decoded off the main thread and uploaded to the GPU before the tunnel is shown, so it never
  // appears half-empty and no frame of the animation stalls on an image arriving late.
  const textures = list.map(() => {
    const t = new THREE.Texture()
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy())
    return t
  })
  let ready = false
  let disposed = false
  const loadPoster = async (src: string, t: Three.Texture) => {
    const image = (await loader.loadAsync(src)).image as HTMLImageElement
    await image.decode?.().catch(() => undefined)
    if (disposed) return
    t.image = image
    t.needsUpdate = true
    coverFit(t, tileAspect)
  }
  const showTunnel = () => {
    if (ready || disposed) return
    ready = true
    textures.forEach((t) => { if (t.image) gl.initTexture(t) })
    root.setAttribute("data-ctg-ready", "")
  }
  const revealTimer = window.setTimeout(showTunnel, REVEAL_TIMEOUT_MS)
  void Promise.allSettled(list.map((im, k) => loadPoster(im.src, textures[k]!))).then(showTunnel)
  const tileGeo = bentTile(THREE, sample.w, sample.h, TUBE.radius)
  const n = textures.length
  const groups: { mesh: Three.InstancedMesh; slots: { ring: number; i: number }[] }[] = []
  const byPhoto: { ring: number; i: number }[][] = textures.map(() => [])
  for (let ring = 0; ring < TUBE.rings; ring++) for (let i = 0; i < TUBE.around; i++) byPhoto[photoFor(ring, i, n)]?.push({ ring, i })
  const mats: Three.MeshBasicMaterial[] = []
  const m4 = new THREE.Matrix4()
  const basis = (t: ReturnType<typeof tileAt>, lift: number, scale: number) => {
    const s = Math.sin(t.theta), c = Math.cos(t.theta)
    // x along the wall, y along the tube, z toward the axis
    m4.makeBasis(new THREE.Vector3(s * scale, -c * scale, 0), new THREE.Vector3(0, 0, scale), new THREE.Vector3(-c, -s, 0))
    m4.setPosition(t.x * (1 - lift), t.y * (1 - lift), t.z)
    return m4
  }
  textures.forEach((tex, k) => {
    const slots = byPhoto[k]
    if (!slots || slots.length === 0) return
    const mat = new THREE.MeshBasicMaterial({ map: tex, alphaMap: mask, alphaTest: 0.5 })
    mats.push(mat)
    const mesh = new THREE.InstancedMesh(tileGeo, mat, slots.length)
    slots.forEach((sl, j) => mesh.setMatrixAt(j, basis(tileAt(sl.ring, sl.i), 0, 1)))
    mesh.instanceMatrix.needsUpdate = true
    tube.add(mesh)
    groups.push({ mesh, slots })
  })

  // hover: the tile under the pointer lifts off the wall a little
  const ray = new THREE.Raycaster()
  const ndc = new THREE.Vector2(9, 9)
  let hovered: { g: number; j: number } | null = null
  let hoverAmt = 0
  const setTile = (g: number, j: number, amt: number) => {
    const group = groups[g]
    const sl = group?.slots[j]
    if (!group || !sl) return
    group.mesh.setMatrixAt(j, basis(tileAt(sl.ring, sl.i), 0.06 * amt, 1 + 0.08 * amt))
    group.mesh.instanceMatrix.needsUpdate = true
  }

  let W = 1, H = 1
  const resize = (w: number, h: number) => {
    W = Math.max(1, w)
    H = Math.max(1, h)
    gl.setSize(W, H, false)
    camera.aspect = W / H
    camera.updateProjectionMatrix()
  }
  const ro = new ResizeObserver(([e]) => { if (e) resize(e.contentRect.width, e.contentRect.height) })
  ro.observe(canvas)

  let p = 0
  let black = 0
  let reveal = 0
  const shown = { black: -1, hole: -1e9, soft: -1 }
  const setVar = (key: keyof typeof shown, name: string, value: number, digits: number) => {
    if (Math.abs(value - shown[key]) < 10 ** -digits) return
    shown[key] = value
    root.style.setProperty(name, value.toFixed(digits))
  }
  let scrollP = 0
  const readScroll = () => {
    if (mode !== "scroll") return
    const r = root.getBoundingClientRect()
    const run = r.height - window.innerHeight
    scrollP = run > 0 ? clamp01(-r.top / run) : 0
  }
  window.addEventListener("scroll", readScroll, { passive: true })
  window.addEventListener("resize", readScroll)
  readScroll()

  const onMove = (e: PointerEvent) => {
    ndc.set((e.offsetX / W) * 2 - 1, -(e.offsetY / H) * 2 + 1)
  }
  const onLeave = () => ndc.set(9, 9)
  canvas.addEventListener("pointermove", onMove)
  canvas.addEventListener("pointerleave", onLeave)

  // trigger mode: a timed tween instead of the scroll position
  let tween: { from: number; start: number } | null = null
  const atTop = () => root.getBoundingClientRect().top >= -1
  // with the screen black, jump to the next section and open the black over it (null = not running)
  let dissolve: number | null = null
  // Only forwards: once past, the tunnel goes back to its mouth off-screen (hero text included), so scrolling back up
  // finds the start ready without replaying anything.
  const scrollPast = () => {
    window.scrollTo({ top: root.getBoundingClientRect().bottom + window.scrollY, behavior: "instant" })
    p = 0
    dissolve = reduce.matches ? null : performance.now()
    window.dispatchEvent(new Event(TUNNEL_EXIT_EVENT))
  }
  const dive = () => {
    if (reduce.matches) { tween = null; scrollPast(); return }
    tween = { from: p, start: performance.now() }
  }
  /** True when this gesture belongs to the tunnel (and must not scroll the page). */
  const claim = () => {
    if (mode !== "trigger" || isPaused()) return false
    if (tween || dissolve != null) return true
    if (!atTop() || p > 0.01) return false
    dive()
    return true
  }
  const onWheel = (e: WheelEvent) => { if (e.deltaY > 0 && claim()) e.preventDefault() }
  let touchY: number | null = null
  const onTouchStart = (e: TouchEvent) => { touchY = e.touches[0]?.clientY ?? null }
  const onTouchMove = (e: TouchEvent) => {
    const y = e.touches[0]?.clientY
    if (touchY == null || y == null) return
    if (tween || dissolve != null || touchY - y > SWIPE_PX) { if (claim()) e.preventDefault() }
  }
  const onKey = (e: KeyboardEvent) => {
    const target = e.target as HTMLElement | null
    if (!DOWN_KEYS.has(e.key) || target?.closest("input, textarea, select, [contenteditable]")) return
    if (e.key === " " && target?.closest("button, a")) return
    if (claim()) e.preventDefault()
  }
  if (mode === "trigger") {
    window.addEventListener("wheel", onWheel, { passive: false })
    window.addEventListener("touchstart", onTouchStart, { passive: true })
    window.addEventListener("touchmove", onTouchMove, { passive: false })
    window.addEventListener("keydown", onKey)
  }

  let twist = 0
  let last = performance.now()
  const born = last
  let raf = 0
  let lastPick = 0
  let visible = true
  let shownP = -1
  const frame = () => {
    const now = performance.now()
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    const target = reduce.matches ? (mode === "auto" ? 0 : scrollP) : mode === "auto" ? autoDive((now - born) / 1000) : scrollP
    if (mode === "trigger") {
      if (tween) {
        const k = (now - tween.start) / DIVE_MS
        // the dive keeps speeding up into the dark
        p = tween.from + (1 - tween.from) * clamp01(k) ** 2
        black = darknessAt(p)
        reveal = 0
        if (k >= 1) {
          tween = null
          scrollPast()
        }
      }
      if (dissolve != null) {
        const k = (now - dissolve) / REVEAL_MS
        black = 1
        reveal = easeOutCubic(k)
        if (k >= 1) { dissolve = null; black = 0 }
      } else if (!tween) {
        black = 0
      }
    } else {
      // ease the scroll input so the dive glides instead of stepping
      p += (target - p) * (reduce.matches ? 1 : Math.min(1, dt * 6))
    }
    if (Math.abs(p - shownP) > 0.0005) {
      shownP = p
      root.style.setProperty("--ctg-p", p.toFixed(4))
      root.toggleAttribute("data-ctg-gone", p >= OVERLAY_GONE_AT)
    }
    if (!reduce.matches) twist += dt * spin * ((Math.PI * 2) / 60)
    tube.rotation.z = twist
    const cam = mode === "trigger" ? diveAt(p) : cameraAt(p)
    camera.position.set(0, cam.y, cam.z)
    camera.rotation.set(cam.pitch, 0, 0)
    if (mode === "trigger") {
      // the hole grows from fully closed (its soft edge still off the centre) to past the corners of the screen
      const full = Math.hypot(W, H) / 2
      const soft = full * REVEAL_SOFTNESS
      setVar("black", "--ctg-black", black, 3)
      setVar("soft", "--ctg-soft", soft, 0)
      setVar("hole", "--ctg-hole", -soft + reveal * (full + soft), 0)
    }
    // hover pick: throttled, it walks every tile of the tube
    if (ready && now - lastPick >= PICK_INTERVAL_MS) {
      lastPick = now
      let hit: { g: number; j: number } | null = null
      if (ndc.x < 2) {
        ray.setFromCamera(ndc, camera)
        let best = Infinity
        groups.forEach((gr, g) => {
          const first = ray.intersectObject(gr.mesh, false)[0]
          if (first && first.distance < best && first.instanceId != null) {
            best = first.distance
            hit = { g, j: first.instanceId }
          }
        })
      }
      const h = hit as { g: number; j: number } | null
      if (!h || !hovered || h.g !== hovered.g || h.j !== hovered.j) {
        if (hovered) setTile(hovered.g, hovered.j, 0)
        hovered = h
        hoverAmt = 0
      }
    }
    if (hovered) {
      hoverAmt += (1 - hoverAmt) * Math.min(1, dt * 10)
      setTile(hovered.g, hovered.j, reduce.matches ? 1 : hoverAmt)
    }
    // until the posters are ready the canvas is transparent: the dive logic above keeps running, the drawing waits
    if (ready) gl.render(scene, camera)
    // keep running until the black has opened, even once the tunnel is off-screen
    raf = visible || dissolve != null || tween ? requestAnimationFrame(frame) : 0
  }
  const io = new IntersectionObserver(([e]) => {
    visible = e?.isIntersecting ?? true
    if (visible && !raf) {
      last = performance.now()
      raf = requestAnimationFrame(frame)
    }
  })
  io.observe(canvas)
  raf = requestAnimationFrame(frame)
  return () => {
    disposed = true
    window.clearTimeout(revealTimer)
    cancelAnimationFrame(raf)
    io.disconnect()
    ro.disconnect()
    window.removeEventListener("scroll", readScroll)
    window.removeEventListener("resize", readScroll)
    window.removeEventListener("wheel", onWheel)
    window.removeEventListener("touchstart", onTouchStart)
    window.removeEventListener("touchmove", onTouchMove)
    window.removeEventListener("keydown", onKey)
    canvas.removeEventListener("pointermove", onMove)
    canvas.removeEventListener("pointerleave", onLeave)
    groups.forEach((g) => g.mesh.dispose())
    mats.forEach((m) => m.dispose())
    textures.forEach((t) => t.dispose())
    mask.dispose()
    tileGeo.dispose()
    wallGeo.dispose()
    wallMat.dispose()
    endGeo.dispose()
    endMat.dispose()
    gl.dispose()
  }
}
