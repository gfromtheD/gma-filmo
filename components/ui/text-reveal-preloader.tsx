"use client";

// Adapted from Dot's Text Reveal Preloader (https://bydot.co/component/text-reveal-preloader).
// The soundtrack drives every letter, including the exit, instead of queuing word timers.
import { useEffect, useId, useRef } from "react";
import {
  cubicBezier,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type MotionValue,
} from "framer-motion";

interface TextRevealPreloaderProps {
  audioSrc: string;
  onComplete: () => void;
  volume?: number;
  muted?: boolean;
  textColor?: string;
  accentColor?: string;
  backgroundColor?: string;
  skew?: number;
}

const rise = cubicBezier(0.22, 1, 0.36, 1);
const lift = cubicBezier(0.76, 0, 0.24, 1);
const curtain = cubicBezier(0.85, 0, 0.15, 1);
const duration = 5;

function Letter({
  clock,
  children,
  hit,
  direction,
  skew,
  color,
  index,
  reduced,
}: {
  clock: MotionValue<number>;
  children: string;
  hit: number;
  direction: "bottom" | "right" | "top";
  skew: number;
  color: string;
  index: number;
  reduced: boolean;
}) {
  const times = [hit - 0.1, hit + 0.4, 4.21, 4.56];
  const movement = useTransform(clock, times, [1, 0, 0, -1], {
    ease: [rise, rise, lift],
  });
  const x = useTransform(movement, (value) =>
    direction === "right" ? Math.max(value, 0) * 155 + "%" : "0%",
  );
  const y = useTransform(movement, (value) => {
    if (value > 0 && direction === "right") return "0%";
    return value * (value > 0 && direction === "top" ? -135 : 135) + "%";
  });
  const tilt = useTransform(movement, (value) => value * skew);
  const rotate = useTransform(
    movement,
    (value) => value * (index % 2 ? -3 : 3),
  );
  const scale = useTransform(movement, (value) => 1 - 0.1 * Math.abs(value));
  const opacity = useTransform(movement, (value) => 1 - Math.abs(value));
  return (
    <motion.span
      style={{
        display: "inline-block",
        color,
        opacity,
        transformOrigin: "bottom center",
        ...(!reduced && { x, y, skewY: tilt, rotate, scale }),
      }}
    >
      {children}
    </motion.span>
  );
}

// Original copperplate lettering. Hairlines follow the pen, while each
// downstroke uncovers its own tapered outline without revealing crossings.
const strokes = [
  // Capital F: loop, descending flourish and crossbar.
  [
    1.12,
    1.46,
    "M44 51 C18 60 17 20 64 21 C95 21 135 51 164 16",
    "M31 33 C38 25 48 21 64 21 C95 21 135 51 164 16 C138 61 74 13 31 33Z",
  ],
  [
    1.46,
    1.91,
    "M104 30 C83 43 78 132 34 137 C7 140 7 110 28 111 C50 112 74 144 114 93",
    "M104 30 C97 35 93 71 81 96 C67 128 49 137 34 137 C64 131 68 86 83 56 C91 39 100 30 104 30Z",
  ],
  [1.91, 2.03, "M51 83 Q67 73 104 76", "M51 83 Q64 69 104 76 Q70 75 51 83Z"],
  // i and ascending loop of l.
  [
    2.03,
    2.24,
    "M114 93 Q124 82 130 75 C120 95 94 138 123 126 Q137 120 165 82",
    "M123 76 L137 73 C126 94 99 133 123 126 C85 146 110 99 123 76Z",
  ],
  [
    2.24,
    2.56,
    "M165 82 C227 35 218 -7 183 40 C162 70 122 149 161 125 Q176 116 188 98",
    "M188 34 C168 70 131 144 161 125 C114 154 151 72 188 34Z",
  ],
  // Two arches of m, then the joining stroke into o.
  [
    2.56,
    2.74,
    "M188 98 C211 66 224 66 210 94 L192 126",
    "M209 76 C222 76 195 104 185 128 L199 126 C214 96 236 65 209 76Z",
  ],
  [
    2.74,
    2.92,
    "M192 126 C225 70 259 55 238 95 L221 126",
    "M238 76 C251 74 223 104 214 128 L228 126 C239 107 267 65 238 76Z",
  ],
  [
    2.92,
    3.14,
    "M221 126 C254 70 290 54 266 98 C245 138 268 135 294 100",
    "M267 76 C280 75 234 124 257 129 Q264 132 273 125 C249 137 304 61 267 76Z",
  ],
  [
    3.14,
    3.47,
    "M294 100 C304 82 316 73 328 75 C354 79 319 140 295 127 C279 119 304 74 328 75",
    "M328 75 C304 71 269 124 295 127 C285 119 311 76 328 75Z",
  ],
  [3.47, 3.68, "M328 75 C309 86 337 119 385 70"],
  [3.68, 3.76, "M142 53 L139 59"],
] as const;

function PenStroke({
  clock,
  stroke,
  index,
}: {
  clock: MotionValue<number>;
  stroke: (typeof strokes)[number];
  index: number;
}) {
  const [start, end, path, ink] = stroke;
  const id = useId().replace(/:/g, "");
  const progress = useTransform(clock, [start, end], [0, 1]);
  const opacity = useTransform(clock, [start, start + 0.02], [0, 1]);
  return (
    <motion.g style={{ opacity }}>
      <motion.path
        d={path}
        fill="none"
        stroke="currentColor"
        strokeWidth={index === strokes.length - 1 ? 9 : 2.6}
        strokeLinecap="round"
        style={{ pathLength: progress }}
      />
      {ink && (
        <>
          <mask
            id={id}
            maskUnits="userSpaceOnUse"
            x="0"
            y="0"
            width="400"
            height="160"
          >
            <motion.path
              d={path}
              fill="none"
              stroke="white"
              strokeWidth="32"
              strokeLinecap="round"
              style={{ pathLength: progress }}
            />
          </mask>
          <path d={ink} fill="currentColor" mask={`url(#${id})`} />
        </>
      )}
    </motion.g>
  );
}

function FilmoSignature({
  clock,
  reduced,
}: {
  clock: MotionValue<number>;
  reduced: boolean;
}) {
  const still = useMotionValue(5);
  const opacity = useTransform(clock, [1.12, 1.55], [0, 1]);
  return (
    <motion.svg
      viewBox="0 0 400 160"
      aria-hidden="true"
      style={{
        display: "block",
        width: "2.85em",
        opacity: reduced ? opacity : 1,
      }}
    >
      {strokes.map((stroke, index) => (
        <PenStroke
          key={index}
          index={index}
          stroke={stroke}
          clock={reduced ? still : clock}
        />
      ))}
    </motion.svg>
  );
}

export function TextRevealPreloader({
  audioSrc,
  onComplete,
  volume = 0.9,
  muted = false,
  textColor = "#fff",
  accentColor = "#22B16B",
  backgroundColor = "#000",
  skew = 6,
}: TextRevealPreloaderProps) {
  const clock = useMotionValue(0);
  const reduced = !!useReducedMotion();
  const audio = useRef<HTMLAudioElement>(null);
  const complete = useRef(onComplete);
  useEffect(() => {
    complete.current = onComplete;
  }, [onComplete]);
  useEffect(() => {
    if (audio.current) {
      audio.current.muted = muted;
      audio.current.volume = Math.min(1, Math.max(0, volume));
    }
  }, [volume, muted]);

  useEffect(() => {
    const track = audio.current;
    if (!track) return;
    let stopped = false;
    let frame = 0;
    let fallback: number | undefined;
    let lastAdvance = performance.now();
    let previous = 0;
    clock.set(0);
    const finish = () => {
      if (stopped) return;
      stopped = true;
      cancelAnimationFrame(frame);
      track.pause();
      clock.set(duration);
      complete.current();
    };
    // If autoplay is denied or the MP3 stalls, continue silently from the same frame.
    const silent = () => {
      if (stopped || fallback !== undefined) return;
      fallback = performance.now() - clock.get() * 1000;
      track.pause();
    };
    const tick = () => {
      if (stopped) return;
      const now = performance.now();
      if (track.currentTime !== previous) lastAdvance = now;
      previous = track.currentTime;
      if (now - lastAdvance > 1500) silent();
      const elapsed =
        fallback === undefined ? previous : (now - fallback) / 1000;
      if (elapsed >= duration || track.ended) return finish();
      clock.set(elapsed);
      frame = requestAnimationFrame(tick);
    };
    track.addEventListener("ended", finish);
    track.addEventListener("error", silent);
    void track.play().catch(silent);
    frame = requestAnimationFrame(tick);
    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      track.removeEventListener("ended", finish);
      track.removeEventListener("error", silent);
      track.pause();
    };
  }, [audioSrc, clock]);

  const y = useTransform(clock, [4.38, 5], ["0%", "-100%"], { ease: curtain });
  const opacity = useTransform(clock, [4.38, 5], [1, 0]);
  const filmoY = useTransform(clock, [4.21, 4.56], ["0%", "-135%"], {
    ease: lift,
  });
  const filmoOpacity = useTransform(clock, [4.21, 4.56], [1, 0], {
    ease: lift,
  });
  return (
    <motion.div
      role="status"
      aria-label="GMA Filmo"
      className="absolute inset-0 z-[60] grid place-items-center overflow-hidden pointer-events-none select-none"
      style={{
        backgroundColor,
        containerType: "size",
        fontFamily: "var(--font-satoshi), sans-serif",
        fontWeight: 900,
        lineHeight: 1,
        letterSpacing: "-0.055em",
        ...(reduced ? { opacity } : { y }),
      }}
    >
      <audio ref={audio} src={audioSrc} preload="auto" />
      <motion.div
        aria-hidden="true"
        style={{
          gridArea: "1/1",
          display: "flex",
          alignItems: "center",
          overflow: "hidden",
          padding: "0.1em",
          fontSize: "min(13.5cqw,24cqh)",
        }}
      >
        {(["bottom", "right", "top"] as const).map((direction, i) => (
          <Letter
            key={direction}
            clock={clock}
            hit={[0.12, 0.46, 0.84][i]!}
            direction={direction}
            index={i}
            color={accentColor}
            skew={skew}
            reduced={reduced}
          >
            {"GMA".charAt(i)}
          </Letter>
        ))}
        <motion.span
          style={{
            color: textColor,

            marginLeft: "0.07em",
            opacity: filmoOpacity,
            y: reduced ? 0 : filmoY,
          }}
        >
          <FilmoSignature clock={clock} reduced={reduced} />
        </motion.span>
      </motion.div>
    </motion.div>
  );
}

export default TextRevealPreloader;
