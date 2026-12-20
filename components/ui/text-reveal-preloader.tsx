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
const hits = [0.12, 0.41, 0.71];

function Letter({
  clock,
  children,
  hit,
  leave,
  skew,
  color,
  index,
  reduced,
}: {
  clock: MotionValue<number>;
  children: string;
  hit: number;
  leave: number;
  skew: number;
  color: string;
  index: number;
  reduced: boolean;
}) {
  const single = leave < 1;
  const times = [
    hit - (single ? 0.09 : 0.14),
    hit + (single ? 0.09 : 0.25),
    leave,
    leave + (single ? 0.13 : 0.45),
  ];
  const movement = useTransform(clock, times, [1, 0, 0, -1], {
    ease: [rise, rise, lift],
  });
  const y = useTransform(movement, (value) => value * 135 + "%");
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
        ...(!reduced && { y, skewY: tilt, rotate, scale }),
      }}
    >
      {children}
    </motion.span>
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
  letterStagger = 0.045,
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
  const settle = useTransform(clock, [1.45, 1.9, 2.18], [1, 1.045, 1], {
    ease: [lift, rise],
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
            fontSize: "min(30cqw,42cqh)",
          }}
        >
          <Letter
            clock={clock}
            hit={hit}
            leave={hit + 0.155}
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
          alignItems: "center",
          overflow: "hidden",
          padding: "0.1em",
          fontSize: "min(15cqw,28cqh)",
          scale: reduced ? 1 : settle,
        }}
      >
        {["GMA", "FILMO"].map((word, group) => (
          <span
            key={word}
            style={{ display: "flex", marginLeft: group ? "0.22em" : 0 }}
          >
            {[...word].map((char, i) => (
              <Letter
                key={i}
                clock={clock}
                hit={(group ? 1.45 : 1.01) + i * letterStagger}
                leave={4.06}
                index={i}
                color={group ? textColor : accentColor}
                skew={skew}
                reduced={reduced}
              >
                {char}
              </Letter>
            ))}
          </span>
        ))}
      </motion.div>
    </motion.div>
  );
}

export default TextRevealPreloader;
