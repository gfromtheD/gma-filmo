"use client";

import { useEffect, useRef } from "react";

interface PlayerIntroProps {
  volume: number;
  muted: boolean;
  onComplete: () => void;
}

export function PlayerIntro({ volume, muted, onComplete }: PlayerIntroProps) {
  const ref = useRef<HTMLVideoElement>(null);
  const surface = useRef<HTMLCanvasElement>(null);
  const complete = useRef(onComplete);

  // Keep the central wordmark proportional and fit the two outer bands
  // to the player. Cover would crop off the light along the frame.
  useEffect(() => {
    const video = ref.current;
    const canvas = surface.current;
    const ctx = canvas?.getContext("2d", { alpha: false });
    if (!video || !canvas || !ctx) return;

    const paint = () => {
      const { videoWidth: w, videoHeight: h } = video;
      if (!w || !h || video.readyState < 2) return;
      const W = canvas.width;
      const H = canvas.height;
      const scale = Math.min(H / h, (1.65 * W) / w);
      const side = Math.round(w * 0.34);
      const edge = Math.round((W - (w - 2 * side) * scale) / 2);
      const band = Math.round((H - h * scale) / 2);
      // Portrait screens need extra height above and below the logo.
      const sy = band ? Math.round(h * 0.35) : 0;
      const dy = band ? band + Math.round(sy * scale) : 0;
      const xs = [0, side, w - side, w];
      const xd = [0, edge, W - edge, W];
      const ys = band ? [0, sy, h - sy, h] : [0, h];
      const yd = band ? [0, dy, H - dy, H] : [0, H];
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < ys.length - 1; j++) {
          ctx.drawImage(video,
            xs[i]!, ys[j]!, xs[i + 1]! - xs[i]!, ys[j + 1]! - ys[j]!,
            xd[i]!, yd[j]!, xd[i + 1]! - xd[i]!, yd[j + 1]! - yd[j]!,
          );
        }
      }
      canvas.style.visibility = "visible";
    };
    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio, 1920 / canvas.clientWidth, 1920 / canvas.clientHeight);
      canvas.width = Math.max(1, Math.round(canvas.clientWidth * ratio));
      canvas.height = Math.max(1, Math.round(canvas.clientHeight * ratio));
      paint();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    const native = typeof video.requestVideoFrameCallback === "function";
    let frame = 0;
    const tick = () => {
      paint();
      frame = native ? video.requestVideoFrameCallback(tick) : requestAnimationFrame(tick);
    };
    tick();
    return () => {
      observer.disconnect();
      if (native) video.cancelVideoFrameCallback(frame);
      else cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    complete.current = onComplete;
    if (ref.current) ref.current.volume = Math.min(1, Math.max(0, volume));
  }, [volume, onComplete]);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    let active = true;
    const finish = () => {
      if (!active) return;
      active = false;
      video.pause();
      complete.current();
    };
    // A stalled or unsupported intro must never block the feature.
    const timeout = window.setTimeout(finish, 9000);
    video.addEventListener("ended", finish);
    video.addEventListener("error", finish);
    void video.play().catch(() => {
      if (!active) return;
      video.muted = true;
      void video.play().catch(finish);
    });
    return () => {
      active = false;
      window.clearTimeout(timeout);
      video.removeEventListener("ended", finish);
      video.removeEventListener("error", finish);
      video.pause();
    };
  }, []);

  return (
    <>
      <video
        ref={ref}
        src="/intro-gma-v6.mp4"
        aria-label="GMA Filmo"
        className="pointer-events-none absolute inset-0 z-[60] h-full w-full bg-black object-fill"
        playsInline
        disablePictureInPicture
        muted={muted}
        preload="auto"
      />
      <canvas
        ref={surface}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[60] h-full w-full"
        style={{ visibility: "hidden" }}
      />
    </>
  );
}
