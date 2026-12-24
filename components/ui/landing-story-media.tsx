"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useInView, useReducedMotion } from "motion/react";

/** Fundido con el que el vídeo entra sobre la foto la primera vez. */
const FADE_MS = 700;
/** El vídeo empieza a descargarse una pantalla antes de llegar, para que al verlo ya esté listo. */
const PRELOAD_MARGIN = "100% 0px 100% 0px";

export interface StoryVideo {
  readonly mp4: string;
  readonly webm?: string;
}

interface LandingStoryMediaProps {
  readonly imageUrl: string;
  readonly imageAlt: string;
  readonly video?: StoryVideo;
  readonly className: string;
  readonly style: CSSProperties;
}

/**
 * Fondo de una escena. Con vídeo, la foto (su primer fotograma) se ve mientras carga y el vídeo entra encima con un
 * fundido y se repite en bucle; el vídeo ya está montado para que el final enlace con el principio. Se descarga una
 * pantalla antes de llegar y solo se reproduce mientras la escena está a la vista; con movimiento reducido se queda la foto.
 */
export function LandingStoryMedia({ imageUrl, imageAlt, video, className, style }: LandingStoryMediaProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const inView = useInView(videoRef, { amount: 0.25 });
  const isNear = useInView(videoRef, { margin: PRELOAD_MARGIN, once: true });
  const reducedMotion = useReducedMotion();
  const [showVideo, setShowVideo] = useState(false);
  const active = Boolean(video) && inView && !reducedMotion;

  useEffect(() => {
    const el = videoRef.current;
    if (el && isNear && !reducedMotion && el.readyState === 0) el.load();
  }, [isNear, reducedMotion]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (!active) {
      el.pause();
      return;
    }
    // Si el navegador no deja reproducir, se queda la foto.
    el.play().then(() => setShowVideo(true)).catch(() => setShowVideo(false));
    return () => el.pause();
  }, [active]);

  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={imageUrl} alt={imageAlt} loading="lazy" decoding="async" className={className} style={style} />
      {video && (
        <video ref={videoRef} muted loop playsInline preload={isNear && !reducedMotion ? "auto" : "none"} aria-hidden="true"
          className={`${className} transition-opacity ease-out`}
          style={{ ...style, opacity: showVideo && !reducedMotion ? 1 : 0, transitionDuration: `${FADE_MS}ms` }}>
          {video.webm && <source src={video.webm} type="video/webm" />}
          <source src={video.mp4} type="video/mp4" />
        </video>
      )}
    </>
  );
}
