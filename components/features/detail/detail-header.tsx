"use client";

import type { ReactNode } from "react";
import { ShareAndroid as Share2 } from "@/components/ui/icons";
import { PosterArt } from "@/components/ui/poster-art";
import { GmaIcon } from "@/components/ui/gma-icon";
import { SaveIcon } from "@/components/ui/save-icon";
import { shortSynopsis } from "@/lib/detail/short-synopsis";
import { getDirectorName } from "@/lib/credits";
import type { MovieMedia } from "@/types/catalog";

interface DetailHeaderProps {
  readonly movie: MovieMedia;
  readonly avgScore: number | null;
  readonly voteCount: number;
  readonly inList: boolean;
  readonly onPlay: () => void;
  readonly onToggleList: () => void;
  readonly onRate: () => void;
  readonly onShare: () => void;
  /** Acción extra junto a Guardar (p. ej. «A una lista»); se pinta con el mismo estilo que el resto. */
  readonly listAction?: ReactNode;
}

export const DETAIL_TERTIARY_ACTION =
  "flex flex-col items-center justify-center gap-1.5 rounded-[0.25rem] px-3 text-[0.75rem] font-normal lg:text-[0.875rem] lg:font-medium text-white transition-colors hover:text-[#22B16B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white lg:h-10 lg:flex-row lg:gap-2.5 lg:px-3 h-16";

const TERTIARY =
  "flex flex-col items-center justify-center gap-1.5 rounded-[0.25rem] px-3 text-[0.75rem] font-normal lg:text-[0.875rem] lg:font-medium text-white transition-colors hover:text-[#22B16B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white lg:h-10 lg:flex-row lg:gap-2.5 lg:px-3";

/**
 * Cabecera de ficha: imagen a todo ancho con fundidos, póster, nota de la
 * comunidad, título, metadatos, sinopsis y acciones. Solo presentación.
 */
export function DetailHeader({
  movie,
  avgScore,
  voteCount,
  inList,
  onPlay,
  onToggleList,
  onRate,
  onShare,
  listAction,
}: DetailHeaderProps) {
  const director = getDirectorName(movie);
  const genre = movie.categories.find((c) => c !== "Cortometraje") ?? movie.genre ?? null;
  const subtitle = [director, genre].filter(Boolean).join(" · ");
  const meta = [String(movie.year), movie.runtime].filter(Boolean).join(" · ");

  return (
    <section className="relative isolate -mt-14 pt-14 lg:-mt-[var(--gma-header-h)] lg:pt-[var(--gma-header-h)] lg:min-h-[max(calc(35rem+var(--gma-header-h)),calc(100svh-3.75rem))] lg:overflow-hidden">
      {/* Móvil: banda 16:9 a ancho completo (medida en Filmin) que sube por detrás de la cabecera; escritorio: fondo a
          sección completa. En móvil un espaciador 16:9 en el flujo mantiene el contenido donde estaba. */}
      <div
        className="absolute inset-x-0 top-0 h-[calc(56.25vw+var(--gma-header-h))] overflow-hidden lg:inset-0 lg:h-auto"
        style={{
          maskImage: "linear-gradient(to bottom, black 55%, transparent 100%)",
          WebkitMaskImage: "linear-gradient(to bottom, black 55%, transparent 100%)",
        }}
      >
        <PosterArt fill style={movie.style} title={movie.title} kind={movie.kind} ratio="landscape" imageUrl={movie.imageUrl} />
      </div>
      <div aria-hidden="true" className="aspect-video w-full lg:hidden" />
      <div
        aria-hidden="true"
        style={{ maskImage: "linear-gradient(to bottom, black 55%, transparent 100%)", WebkitMaskImage: "linear-gradient(to bottom, black 55%, transparent 100%)" }}
        className="pointer-events-none absolute inset-x-0 top-0 z-[1] h-[calc(56.25vw+var(--gma-header-h))] bg-[linear-gradient(180deg,transparent_55%,color-mix(in_srgb,var(--gma-bg)_40%,transparent)_100%)] lg:inset-0 lg:h-auto lg:bg-[linear-gradient(90deg,var(--gma-bg)_0%,color-mix(in_srgb,var(--gma-bg)_86%,transparent)_26%,transparent_72%),linear-gradient(180deg,transparent_52%,color-mix(in_srgb,var(--gma-bg)_45%,transparent)_100%)]"
      />

      {/* Igual que el hero de Inicio: la cabecera es transparente y este degradado oscuro hace legibles los menús sobre
          cualquier imagen (también las muy claras). */}
      <div
        aria-hidden="true"
        data-header-scrim=""
        className="pointer-events-none absolute inset-x-0 top-0 z-[1] h-32"
        style={{ backgroundImage: "linear-gradient(180deg, color-mix(in srgb, var(--gma-bg) 60%, transparent) 0%, transparent 100%)" }}
      />

      <div className="relative z-[2] flex flex-col px-4 pb-8 pt-16 lg:min-h-[inherit] lg:justify-end lg:px-16 lg:pt-40">
        <div className="flex items-end gap-6">
          <div className="hidden aspect-[2/3] w-32 shrink-0 overflow-hidden rounded-[0.1875rem] shadow-xl lg:block">
            <PosterArt fill style={movie.style} title={movie.title} kind={movie.kind} ratio="portrait" imageUrl={movie.portraitImageUrl ?? movie.imageUrl} />
          </div>

          <div className="min-w-0">
            {avgScore !== null && (
              <div className="mb-5 flex items-center gap-3 lg:mb-2">
                <span className="inline-flex h-10 min-w-10 items-center justify-center rounded-[0.1875rem] border border-white px-1.5 text-[1.125rem] font-extrabold leading-none text-white lg:rounded-none lg:text-[1.25rem]">
                  {String(avgScore).replace(".", ",")}
                </span>
                <span className="text-[1rem] leading-6 text-white lg:text-[0.9375rem] lg:font-medium lg:leading-tight">{voteCount} votos</span>
              </div>
            )}
            <h1 className="text-[2rem] font-extrabold leading-9 text-white lg:text-[clamp(2rem,3.4vw,3rem)] lg:leading-[1.1]">{movie.title}</h1>
            {subtitle && <p className="mt-2.5 text-[1.125rem] leading-[1.6875rem] text-white lg:mt-3 lg:text-[1.375rem] lg:font-medium lg:leading-normal">{subtitle}</p>}
            <div className="mt-4 flex flex-wrap items-center gap-2 text-[1rem] leading-6 text-white lg:mt-3 lg:font-medium lg:leading-normal">
              <span>{meta}</span>
              {(movie.tags ?? []).map((t) => (
                <span key={t} className="rounded-[0.1875rem] bg-gma-border px-2 py-0.5 text-[0.75rem] uppercase lg:bg-white/10 lg:font-bold">
                  {t}
                </span>
              ))}
            </div>
          </div>
        </div>

        {shortSynopsis(movie.synopsis) && (
          <p className="mt-5 hidden line-clamp-3 max-w-[47.5rem] lg:block text-[1rem] leading-[1.5] text-[#C4C4C4]">{shortSynopsis(movie.synopsis)}</p>
        )}

        <div className="mt-6 flex flex-col gap-2 lg:flex-row lg:items-center lg:gap-4">
          <button
            type="button"
            onClick={onPlay}
            className="inline-flex h-14 items-center justify-center gap-3 rounded-[0.25rem] bg-[#22B16B] px-6 text-[1.25rem] font-extrabold uppercase text-[#031A0E] lg:text-[1.125rem] transition-colors hover:bg-[#2AC57A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white lg:min-w-[16.25rem]"
          >
            <GmaIcon name="play" size={20} />
            Ver ahora
          </button>

          <div className={`grid gap-1 lg:ml-auto lg:flex lg:gap-3 ${listAction ? "grid-cols-4" : "grid-cols-3"}`}>
            <button type="button" onClick={onToggleList} aria-pressed={inList} className={`${TERTIARY} h-16`}>
              <SaveIcon saved={inList} size={22} />
              {inList ? "Guardada" : "Guardar"}
            </button>
            {listAction}
            <button type="button" onClick={onRate} className={`${TERTIARY} h-16`}>
              <GmaIcon name="star" size={22} />
              Valorar
            </button>
            <button type="button" onClick={onShare} className={`${TERTIARY} h-16`}>
              <Share2 size={22} aria-hidden="true" />
              Compartir
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
