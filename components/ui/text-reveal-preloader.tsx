"use client";

// Adapted from Dot's Text Reveal Preloader (https://bydot.co/component/text-reveal-preloader).
// The soundtrack drives every letter, including the exit, instead of queuing word timers.
import { useEffect, useRef } from "react";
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
  letterStagger?: number;
}

const rise = cubicBezier(0.22, 1, 0.36, 1);
const lift = cubicBezier(0.76, 0, 0.24, 1);
const curtain = cubicBezier(0.85, 0, 0.15, 1);
const duration = 5;
const hits = [0.12, 0.47, 0.83];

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
  direction?: "bottom" | "right" | "top";
  skew: number;
  color: string;
  index: number;
  reduced: boolean;
}) {
  const single = !direction;
  const leave = single ? hit + 0.19 : 4.06;
  const times = [
    hit - (single ? 0.11 : 0.1),
    hit + (single ? 0.15 : 0.4),
    leave,
    leave + (single ? 0.16 : 0.45),
  ];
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

function TypedLetter({
  clock,
  at,
  children,
}: {
  clock: MotionValue<number>;
  at: number;
  children: string;
}) {
  const opacity = useTransform(clock, [at, at + 0.055], [0, 1]);
  return <motion.span style={{ opacity }}>{children}</motion.span>;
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
  letterStagger = 0.18,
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
  const filmoY = useTransform(clock, [4.06, 4.51], ["0%", "-135%"], {
    ease: lift,
  });
  const filmoOpacity = useTransform(clock, [4.06, 4.51], [1, 0], {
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
      {hits.map((hit, i) => (
        <div
          key={hit}
          aria-hidden="true"
          style={{
            gridArea: "1/1",
            overflow: "hidden",
            padding: "0.1em",
            fontSize: "min(25cqw,35cqh)",
          }}
        >
          <Letter
            clock={clock}
            hit={hit}
            index={i}
            color={accentColor}
            skew={skew}
            reduced={reduced}
          >
            {"GMA".charAt(i)}
          </Letter>
        </div>
      ))}
      <motion.div
        aria-hidden="true"
        style={{
          gridArea: "1/1",
          display: "flex",
          alignItems: "baseline",
          overflow: "hidden",
          padding: "0.1em",
          fontSize: "min(13.5cqw,24cqh)",
        }}
      >
        {(["bottom", "right", "top"] as const).map((direction, i) => (
          <Letter
            key={direction}
            clock={clock}
            hit={[1.18, 1.52, 1.9][i]!}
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
            fontStyle: "italic",
            fontWeight: 600,
            marginLeft: "0.18em",
            opacity: filmoOpacity,
            y: reduced ? 0 : filmoY,
          }}
        >
          {[..."Filmo"].map((char, i) => (
            <TypedLetter key={i} clock={clock} at={2.32 + i * letterStagger}>
              {char}
            </TypedLetter>
          ))}
        </motion.span>
      </motion.div>
    </motion.div>
  );
}

export default TextRevealPreloader;
