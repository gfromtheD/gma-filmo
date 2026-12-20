"use client";

// Edge Blur Marquee Hero by Cycloto (https://cycloto.com), adapted for GMA.
import { useEffect, useRef, type ReactNode } from "react";

type ImageEntry = { src: string; alt: string };
interface Props {
  images: ImageEntry[];
  children: ReactNode;
  paused?: boolean;
  speed?: number;
  curve?: number;
  blur?: number;
}

const fragment = `
precision highp float;
uniform sampler2D atlas;
uniform vec2 res, grid, size;
uniform vec3 pos;
uniform float count, gap, curve, blur;
vec4 card(vec2 d) {
  float pitch = size.y + gap;
  float row = floor(d.y / pitch + .5);
  if(abs(row) > 1.) return vec4(0.);
  float stepX = size.x + gap;
  float f = d.x / stepX + (row < -.5 ? pos.x : row < .5 ? pos.y : pos.z);
  float slot = floor(f + .5);
  vec2 local = vec2((f-slot)*stepX, d.y-row*pitch);
  float r = min(16.,size.y*.07);
  vec2 q = abs(local) - size*.5 + r;
  float a = clamp(r+.5-length(max(q,0.)),0.,1.);
  float i = floor(mod(slot+.5,count));
  vec2 uv = clamp(local/size+.5,.003,.997);
  vec2 cell = vec2(mod(i,grid.x),floor(i/grid.x));
  return vec4(texture2D(atlas,(cell+uv)/grid).rgb*a,a);
}
void main() {
  vec2 p = vec2(gl_FragCoord.x,res.y-gl_FragCoord.y)/res;
  vec2 d = (p-.5)*res;
  float x = abs(p.x*2.-1.);
  float e = smoothstep(.54,1.,x);
  // Bend the rails and widen the outer cards without reversing the projection.
  d.y /= (1.+curve*x*x)*(1.+.32*e*e);
  d.x /= 1.+.19*x*x;
  vec4 c = card(d);
  if(e>.001) {
    vec2 shift = vec2(blur*e,.32*blur*e);
    c = c*.5 + .25*(card(d+shift)+card(d-shift));
  }
  gl_FragColor = c * smoothstep(0.,.065,1.-x)
    * smoothstep(0.,.18,p.y)*smoothstep(0.,.19,1.-p.y);
}`;

function prepare(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl", { antialias: false });
  if (!gl) return;
  const program = gl.createProgram();
  if (!program) return;
  for (const [type, source] of [
    [
      gl.VERTEX_SHADER,
      "attribute vec2 point; void main(){gl_Position=vec4(point,0.,1.);}",
    ],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) {
      gl.deleteProgram(program);
      return;
    }
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return;
  }
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  const texture = gl.createTexture();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
    gl.STATIC_DRAW,
  );
  const point = gl.getAttribLocation(program, "point");
  gl.enableVertexAttribArray(point);
  gl.vertexAttribPointer(point, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const loc = (name: string) => gl.getUniformLocation(program, name);
  const pos = loc("pos");
  return {
    upload(sheet: HTMLCanvasElement, n: number) {
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        sheet,
      );
      gl.uniform2f(loc("grid"), 4, Math.ceil(n / 4));
      gl.uniform1f(loc("count"), n);
      return gl.getError() === gl.NO_ERROR;
    },
    resize(
      w: number,
      h: number,
      width: number,
      height: number,
      gap: number,
      curve: number,
      blur: number,
    ) {
      const ratio = Math.min(devicePixelRatio, 1.35, 1920 / Math.max(w, h));
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(loc("res"), canvas.width, canvas.height);
      gl.uniform2f(loc("size"), width * ratio, height * ratio);
      gl.uniform1f(loc("gap"), gap * ratio);
      gl.uniform1f(loc("curve"), curve / 100);
      gl.uniform1f(loc("blur"), blur * ratio);
    },
    draw(offsets: Float32Array) {
      gl.uniform3fv(pos, offsets);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    dispose() {
      gl.deleteTexture(texture);
      gl.deleteBuffer(buffer);
      gl.useProgram(null);
      gl.deleteProgram(program);
    },
  };
}

export function EdgeBlurMarqueeHero({
  images,
  children,
  paused = false,
  speed = 32,
  curve = 82,
  blur = 3,
}: Props) {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const fallback = useRef<HTMLDivElement>(null);
  const sources = JSON.stringify(
    [...new Set(images.map((item) => item.src).filter(Boolean))].slice(0, 12),
  );
  useEffect(() => {
    const root = stage.current,
      surface = canvas.current,
      flat = fallback.current;
    if (!root || !surface || !flat) return;
    const urls: string[] = JSON.parse(sources);
    if (!urls.length) return;
    const gpu = prepare(surface);
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const offsets = new Float32Array([0.15, 4.55, 8.35]);
    const velocities = new Float32Array(3);
    let frame = 0,
      last = 0,
      visible = false,
      disposed = false,
      ready = false,
      lost = false;
    let width = 0,
      height = 0,
      gap = 0,
      n = 0;
    let drag: { row: number; x: number; time: number; id: number } | undefined;
    const rows = [0, 1, 2].map(() => {
      const track = document.createElement("div");
      track.style.cssText = "position:absolute;display:flex;left:50%;top:50%";
      return track;
    });
    function draw() {
      if (!n) return;
      if (ready) gpu?.draw(offsets);
      else
        rows.forEach((track, i) => {
          const shift = ((offsets[i]! % n) + n) % n;
          track.style.transform =
            "translate3d(" +
            (-width / 2 -
              (shift +
                n * Math.ceil(root!.clientWidth / (2 * n * (width + gap)))) *
                (width + gap)) +
            "px," +
            ((i - 1) * (height + gap) - height / 2) +
            "px,0)";
        });
    }
    function tick(time: number) {
      frame = 0;
      const dt = last ? Math.min((time - last) / 1000, 0.06) : 0;
      last = time;
      for (let i = 0; i < 3; i++) {
        if (drag?.row === i) continue;
        const target = (i === 1 ? speed : -speed) / (width + gap);
        velocities[i] = target + (velocities[i]! - target) * Math.exp(-dt * 3);
        offsets[i] = (offsets[i]! + velocities[i]! * dt) % n;
      }
      draw();
      frame = requestAnimationFrame(tick);
    }
    const resume = () => {
      cancelAnimationFrame(frame);
      last = 0;
      if (visible && n && !paused && !motion.matches && !document.hidden)
        frame = requestAnimationFrame(tick);
      else draw();
    };
    let pictures: HTMLImageElement[] = [];
    const resize = () => {
      const w = root.clientWidth,
        h = root.clientHeight;
      if (!w || !h || !n) return;
      gap = w < 810 ? 10 : 18;
      height = Math.min(
        (h - 2 * gap) / 3,
        Math.max(Math.min(204, h * 0.24), w * 0.225),
      );
      width = (height * 16) / 9;
      surface.hidden = !ready;
      flat.hidden = ready;
      if (ready)
        gpu?.resize(
          w,
          h,
          width,
          height,
          gap,
          w < 640 ? curve * 0.52 : curve,
          blur,
        );
      else {
        flat.replaceChildren(...rows);
        const copies = 2 * Math.ceil(w / (2 * n * (width + gap))) + 2;
        rows.forEach((track) => {
          track.style.gap = gap + "px";
          track.replaceChildren();
          for (let j = 0; j < copies; j++)
            for (const img of pictures) {
              const copy = img.cloneNode() as HTMLImageElement;
              copy.style.cssText =
                "flex:none;object-fit:cover;border-radius:12px;width:" +
                width +
                "px;height:" +
                height +
                "px";
              track.append(copy);
            }
        });
      }
      draw();
    };
    const lose = () => {
      lost = true;
      ready = false;
      resize();
    };
    surface.addEventListener("webglcontextlost", lose);
    const observer = new ResizeObserver(resize);
    observer.observe(root);
    const io = new IntersectionObserver((entries) => {
      visible = !!entries[0]?.isIntersecting;
      resume();
    });
    io.observe(root);
    motion.addEventListener("change", resume);
    document.addEventListener("visibilitychange", resume);
    const down = (e: PointerEvent) => {
      if (paused || !n || e.button !== 0 || drag) return;
      const box = root.getBoundingClientRect();
      const y = e.clientY - box.top - box.height / 2;
      const x = ((e.clientX - box.left) / box.width) * 2 - 1;
      const row = Math.min(
        2,
        Math.max(
          0,
          1 +
            Math.round(
              y /
                ((height + gap) *
                  (1 +
                    ((box.width < 640 ? curve * 0.52 : curve) * x * x) / 100)),
            ),
        ),
      );
      drag = { row, x: e.clientX, time: e.timeStamp, id: e.pointerId };
      root.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (!drag || drag.id !== e.pointerId) return;
      const delta = (drag.x - e.clientX) / (width + gap);
      offsets[drag.row] = offsets[drag.row]! + delta;
      velocities[drag.row] = Math.max(
        -5,
        Math.min(5, (delta * 1000) / Math.max(1, e.timeStamp - drag.time)),
      );
      drag.x = e.clientX;
      drag.time = e.timeStamp;
      draw();
    };
    const up = () => {
      drag = undefined;
    };
    root.addEventListener("pointerdown", down);
    root.addEventListener("pointermove", move);
    root.addEventListener("lostpointercapture", up);

    // Pack each short once, sharing the texture across all three rows.
    const pending = urls.map((src) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.src = src;
      return img;
    });
    const decoded = new Set<HTMLImageElement>();
    let timer = 0;
    const pack = () => {
      timer = 0;
      if (disposed || !decoded.size) return;
      const available = pending.filter((img) => decoded.has(img));
      // Keep slots stable even when one poster loads late or fails.
      pictures = pending.map((img, i) =>
        decoded.has(img) ? img : available[i % available.length]!,
      );
      if (!n) {
        n = pending.length;
        offsets[1] = Math.ceil(n / 3) + 0.55;
        offsets[2] = Math.ceil((2 * n) / 3) + 0.35;
      }
      if (gpu && !lost) {
        const sheet = document.createElement("canvas");
        sheet.width = 4 * 512;
        sheet.height = Math.ceil(n / 4) * 288;
        const ctx = sheet.getContext("2d");
        if (ctx) {
          pictures.forEach((img, i) => {
            const w = img.naturalWidth,
              h = img.naturalHeight;
            const s = Math.min(w / 512, h / 288);
            ctx.drawImage(
              img,
              (w - 512 * s) / 2,
              (h - 288 * s) / 2,
              512 * s,
              288 * s,
              (i % 4) * 512,
              Math.floor(i / 4) * 288,
              512,
              288,
            );
          });
          ready = gpu.upload(sheet, n);
        }
      }
      resize();
      resume();
    };
    for (const img of pending) {
      void img.decode().then(
        () => {
          if (disposed) return;
          decoded.add(img);
          if (!timer) timer = window.setTimeout(pack, n ? 300 : 140);
        },
        () => undefined,
      );
    }
    return () => {
      window.clearTimeout(timer);
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      io.disconnect();
      motion.removeEventListener("change", resume);
      document.removeEventListener("visibilitychange", resume);
      root.removeEventListener("pointerdown", down);
      root.removeEventListener("pointermove", move);
      root.removeEventListener("lostpointercapture", up);
      surface.removeEventListener("webglcontextlost", lose);
      flat.replaceChildren();
      gpu?.dispose();
    };
  }, [sources, speed, curve, blur, paused]);

  return (
    <>
      <div
        ref={stage}
        aria-hidden="true"
        className="absolute inset-0 overflow-hidden touch-pan-y select-none"
        style={{ cursor: paused ? "default" : "grab" }}
      >
        <canvas ref={canvas} className="absolute inset-0 h-full w-full" />
        <div
          ref={fallback}
          className="absolute inset-0 [--veil:86%] sm:[--veil:60%] lg:[--veil:49%]"
          style={{
            maskImage:
              "linear-gradient(transparent,black 18%,black 80%,transparent)",
          }}
        />
        <div
          className="absolute inset-0 [--veil:86%] sm:[--veil:60%] lg:[--veil:49%]"
          style={{
            background: paused
              ? "rgba(14,14,17,.91)"
              : "linear-gradient(#0e0e11aa,transparent 23%,transparent 80%,#0e0e1188),radial-gradient(ellipse var(--veil) 57% at 50% 52%,#0e0e11 18%,rgba(14,14,17,.91) 46%,rgba(14,14,17,.21) 100%)",
          }}
        />
      </div>
      {children}
    </>
  );
}

export default EdgeBlurMarqueeHero;
