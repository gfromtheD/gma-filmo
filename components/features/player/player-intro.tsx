"use client";

import { useEffect, useRef } from "react";

interface PlayerIntroProps {
  volume: number;
  muted: boolean;
  onComplete: () => void;
}

export function PlayerIntro({ volume, muted, onComplete }: PlayerIntroProps) {
  const ref = useRef<HTMLVideoElement>(null);
  const complete = useRef(onComplete);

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
    <video
      ref={ref}
      src="/intro-gma-v5.mp4"
      aria-label="GMA Filmo"
      className="pointer-events-none absolute inset-0 z-[60] h-full w-full bg-black object-contain"
      playsInline
      disablePictureInPicture
      muted={muted}
      preload="auto"
    />
  );
}
