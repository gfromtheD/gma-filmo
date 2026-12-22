"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { SoundHigh as Volume2, SoundOff as VolumeX } from "@/components/ui/icons";
import { GmaIcon } from "@/components/ui/gma-icon";
import { useMediaPlayback } from "@/hooks/use-media-playback";
import { DragSlider, PlayTriangle, Skip10, formatPlayerTime } from "@/components/features/detail/extra-player-controls";

const HIDE_CONTROLS_MS = 2800;
const SKIP_SECONDS = 10;

interface ExtraVideoPlayerProps {
  readonly src: string;
  /** Vídeo del motor (HLS en el VPS): se reproduce con `useMediaPlayback` en lugar de `src`. */
  readonly managedEndpoint?: string;
  readonly poster?: string;
  /** Texto que se muestra dentro del reproductor solo en pantalla completa (fuera de ella va en la cabecera del visor). */
  readonly heading?: { readonly kind: string; readonly title: string; readonly counter?: string | null };
}

/** Botones táctiles de 44 px en el móvil; más compactos cuando el reproductor es ancho. */
const ROUND_BUTTON =
  "flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white/65 transition-[background-color,color] duration-150 hover:bg-[#22B16B]/15 hover:text-[#22B16B] focus-visible:outline-2 focus-visible:outline-[#22B16B] [@media(pointer:fine)]:@[40rem]:h-9 [@media(pointer:fine)]:@[40rem]:w-9";
const TIME_BUTTON =
  "min-h-11 [@media(pointer:fine)]:min-h-0 text-[0.75rem] tabular-nums text-white/60 transition-colors hover:text-[#22B16B] focus-visible:outline-2 focus-visible:outline-[#22B16B] @[40rem]:text-[0.8125rem] @[40rem]:text-white/50";

/**
 * Reproductor de un extra con los controles y atajos del reproductor principal
 * (espacio, ← → ±10 s, M, F). Es independiente: no guarda progreso ni lanza donaciones.
 */
export function ExtraVideoPlayer({ src, managedEndpoint, poster, heading }: ExtraVideoPlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [videoElement, setVideoElement] = useState<HTMLVideoElement | null>(null);
  const managed = useMediaPlayback(videoElement, managedEndpoint ?? null, Boolean(managedEndpoint) && videoElement !== null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [showRemaining, setShowRemaining] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const revealControls = useCallback(() => {
    setShowControls(true);
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => {
      if (videoRef.current && !videoRef.current.paused) setShowControls(false);
    }, HIDE_CONTROLS_MS);
  }, []);

  useEffect(() => () => { if (hideTimer.current) clearTimeout(hideTimer.current); }, []);

  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) void video.play().catch(() => undefined);
    else video.pause();
  }, []);

  const seekTo = useCallback((seconds: number) => {
    const video = videoRef.current;
    if (!video || !Number.isFinite(video.duration)) return;
    video.currentTime = Math.max(0, Math.min(video.duration, seconds));
  }, []);

  const skip = useCallback((delta: number) => {
    const video = videoRef.current;
    if (video) seekTo(video.currentTime + delta);
  }, [seekTo]);

  const toggleFullscreen = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void container.requestFullscreen?.().catch(() => undefined);
  }, []);

  useEffect(() => {
    const onChange = () => setIsFullscreen(document.fullscreenElement === containerRef.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  // Atajos: los mismos que el reproductor principal.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      const onControl = Boolean(target?.closest("button, [role=slider], input, textarea, select"));
      switch (event.key) {
        case " ":
          if (onControl) return; // el botón enfocado ya reacciona al espacio
          event.preventDefault();
          togglePlay();
          break;
        case "ArrowLeft":
          if (onControl) return;
          event.preventDefault();
          skip(-SKIP_SECONDS);
          break;
        case "ArrowRight":
          if (onControl) return;
          event.preventDefault();
          skip(SKIP_SECONDS);
          break;
        case "m": case "M":
          setMuted((value) => !value);
          break;
        case "f": case "F":
          toggleFullscreen();
          break;
        default:
          return;
      }
      revealControls();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [revealControls, skip, toggleFullscreen, togglePlay]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.volume = volume;
    video.muted = muted;
  }, [volume, muted]);

  const remaining = duration - currentTime;
  const timeLabel = showRemaining
    ? formatPlayerTime(currentTime)
    : duration > 0 && Number.isFinite(remaining) ? `-${formatPlayerTime(remaining)}` : "—:—";
  const progress = duration > 0 ? currentTime / duration : 0;
  const controlsVisible = showControls || !playing;

  return (
    <div
      ref={containerRef}
      onPointerMove={revealControls}
      className="@container relative aspect-video w-full overflow-hidden rounded-2xl bg-black"
    >
      <video
        ref={(element) => { videoRef.current = element; setVideoElement(element); }}
        src={managedEndpoint ? undefined : src}
        poster={poster}
        autoPlay
        playsInline
        preload="metadata"
        onClick={togglePlay}
        onDoubleClick={toggleFullscreen}
        onPlay={() => { setPlaying(true); revealControls(); }}
        onPause={() => { setPlaying(false); setShowControls(true); }}
        onTimeUpdate={(event) => setCurrentTime(event.currentTarget.currentTime)}
        onDurationChange={(event) => setDuration(event.currentTarget.duration)}
        onProgress={(event) => {
          const { buffered: ranges, duration: total } = event.currentTarget;
          if (ranges.length > 0 && total > 0) setBuffered(ranges.end(ranges.length - 1) / total);
        }}
        className="h-full w-full cursor-pointer object-contain"
      />
      {managed.error && (
        <div role="alert" className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-black/80 px-6 text-center">
          <p className="max-w-xs text-[0.875rem] font-semibold text-white/85">{managed.error}</p>
          {!managed.revoked && (
            <button type="button" onClick={managed.retry} className="rounded-[0.25rem] bg-[#22B16B] px-5 py-2 text-[0.8125rem] font-bold text-[#031A0E] hover:bg-[#2AC57A]">Reintentar</button>
          )}
        </div>
      )}

      {/* En pantalla completa el título va arriba a la izquierda: en la franja negra si el vídeo es vertical,
          sobre el vídeo si es horizontal (el contenedor ocupa toda la pantalla). */}
      {isFullscreen && heading && (
        <div
          className="pointer-events-none absolute inset-x-0 top-0 bg-gradient-to-b from-black/80 to-transparent px-4 pb-8 pt-[max(0.75rem,env(safe-area-inset-top))] transition-opacity duration-300 motion-reduce:transition-none"
          style={{ opacity: controlsVisible ? 1 : 0 }}
        >
          <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-[#22B16B]">
            {heading.kind}
            {heading.counter && <span className="ml-2 font-medium normal-case tracking-normal text-white/60">{heading.counter}</span>}
          </p>
          <p className="line-clamp-2 text-[1rem] font-semibold leading-snug text-white">{heading.title}</p>
        </div>
      )}

      <div
        className="absolute inset-x-0 bottom-0 px-3 pb-1.5 pt-12 transition-opacity duration-300 @[40rem]:px-5 @[40rem]:pb-4 @[40rem]:pt-20 motion-reduce:transition-none"
        style={{
          background: "linear-gradient(0deg, rgba(0,0,0,0.92) 0%, transparent 100%)",
          opacity: controlsVisible ? 1 : 0,
          pointerEvents: controlsVisible ? "auto" : "none",
        }}
        onFocusCapture={revealControls}
      >
        {/* Tiempo: arriba a la derecha en un reproductor ancho; en el móvil va en la fila de controles. */}
        <div className="mb-1 hidden justify-end @[40rem]:flex">
          <button type="button" aria-label="Alternar tiempo" onClick={() => setShowRemaining((value) => !value)} className={TIME_BUTTON}>
            {timeLabel}
          </button>
        </div>

        <div className="flex flex-col @[40rem]:flex-row @[40rem]:items-center @[40rem]:gap-2">
          {/* Progreso: en el móvil ocupa su propia fila (arriba); en ancho va en línea tras el volumen. */}
          <div className="order-first min-w-0 @[40rem]:order-5 @[40rem]:flex-1">
            <DragSlider
              variant="progress"
              label="Progreso del vídeo"
              value={progress}
              buffered={buffered}
              keyStep={duration > 0 ? 5 / duration : 0.02}
              valueText={`${formatPlayerTime(currentTime)} de ${formatPlayerTime(duration)}`}
              className="w-full"
              tooltipFor={(fraction) => formatPlayerTime(fraction * duration)}
              onChange={(fraction) => seekTo(fraction * duration)}
            />
          </div>

          <div className="flex items-center gap-1 @[40rem]:contents">
            <button type="button" onClick={() => skip(-SKIP_SECONDS)} aria-label="Retroceder 10s" className={`${ROUND_BUTTON} @[40rem]:order-1`}>
              <Skip10 direction="back" />
            </button>

            <button
              type="button"
              onClick={togglePlay}
              aria-label={playing ? "Pausar" : "Reproducir"}
              className="flex h-12 w-12 shrink-0 items-center justify-center text-white outline-none transition-transform duration-100 hover:scale-110 focus-visible:outline-2 focus-visible:outline-[#22B16B] active:scale-95 motion-reduce:transition-none motion-reduce:transform-none @[40rem]:order-2 @[40rem]:h-[3.25rem] @[40rem]:w-[3.25rem]"
            >
              {playing ? <GmaIcon name="pause" size={24} /> : <PlayTriangle size={28} />}
            </button>

            <button type="button" onClick={() => skip(SKIP_SECONDS)} aria-label="Avanzar 10s" className={`${ROUND_BUTTON} @[40rem]:order-3`}>
              <Skip10 direction="forward" />
            </button>

            {/* Volumen: solo con ratón y reproductor ancho (en el móvil se usa el volumen del dispositivo). */}
            <div
              className="hidden shrink-0 @[40rem]:order-4 items-center gap-0.5 rounded-full border border-white/12 px-1.5 py-0.5 backdrop-blur-md @[40rem]:flex @[40rem]:items-center [@media(hover:none)]:!hidden"
              style={{ background: "rgba(255,255,255,0.07)", boxShadow: "inset 0 1px 0 rgba(255,255,255,0.08)" }}
            >
              <button
                type="button"
                onClick={() => setMuted((value) => !value)}
                aria-label={muted ? "Activar sonido" : "Silenciar"}
                className="flex h-7 w-7 items-center justify-center rounded-full text-white/60 transition-colors hover:text-[#22B16B] focus-visible:outline-2 focus-visible:outline-[#22B16B]"
              >
                {muted ? <VolumeX size={15} strokeWidth={1.75} /> : <Volume2 size={15} strokeWidth={1.75} />}
              </button>
              <DragSlider
                variant="volume"
                label="Volumen"
                value={muted ? 0 : volume}
                keyStep={0.05}
                className="mx-1"
                onChange={(next) => { setVolume(next); setMuted(next === 0); }}
              />
            </div>

            <button type="button" aria-label="Alternar tiempo" onClick={() => setShowRemaining((value) => !value)} className={`${TIME_BUTTON} ml-auto min-h-11 px-2 @[40rem]:hidden`}>
              {timeLabel}
            </button>

            <button type="button" onClick={toggleFullscreen} aria-label="Pantalla completa" className={`${ROUND_BUTTON} @[40rem]:order-6`}>
              <GmaIcon name="fullscreen" size={20} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
