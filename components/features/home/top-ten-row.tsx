"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { GmaIcon } from "@/components/ui/gma-icon";
import { PosterArt } from "@/components/ui/poster-art";
import { SectionHeader } from "@/components/ui/section-header";
import { getDirectorName } from "@/lib/credits";
import { useScrollRow } from "@/hooks/use-scroll-row";
import { layoutViewportWidth, topTenScale } from "@/lib/home/carousel-geometry";
import type { MovieMedia } from "@/types/catalog";

interface TopTenRowProps {
  readonly title: string;
  readonly subtitle?: string;
  readonly items: readonly MovieMedia[];
  readonly hrefFor: (item: MovieMedia) => string;
}

/** Espera al entrar en una tarjeta antes de expandirla (evita saltos al cruzar la fila con el cursor). */
const EXPAND_DELAY_MS = 90;

/** Cada bloque del texto de la tarjeta ancha entra con un muelle, uno tras otro (el mismo movimiento que las carpetas de Mi lista). */
const reveal = (index: number): CSSProperties => ({ animation: `top-ten-rise 620ms cubic-bezier(0.34, 1.36, 0.5, 1) ${220 + index * 70}ms both` });

const ARROW_CLASS =
  "absolute top-[calc(9.375rem*var(--s))] z-10 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-black/70 text-white opacity-0 backdrop-blur-sm transition-opacity duration-200 hover:bg-black/90 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-white group-hover/row:opacity-100 disabled:pointer-events-none disabled:!opacity-0 lg:flex motion-reduce:transition-none";

/** Velo en degradado desde la izquierda (medido en la referencia) para leer el texto sobre la imagen. */
const WIDE_WASH =
  "linear-gradient(90deg, color-mix(in srgb, var(--gma-bg) 94%, transparent) 0%, color-mix(in srgb, var(--gma-bg) 78%, transparent) 48%, color-mix(in srgb, var(--gma-bg) 42%, transparent) 78%, color-mix(in srgb, var(--gma-bg) 8%, transparent) 100%), linear-gradient(transparent 55%, rgba(0,0,0,0.5) 100%)";

/**
 * Top 10: una tarjeta ancha (la activa, con descripción y botón de ver) y el resto en formato vertical
 * tipo carátula. Al pasar el cursor por una vertical se expande y la que estaba abierta se recoge.
 * En móvil son solo carátulas verticales.
 *
 * Tamaño: en escritorio mide 200×300 (recogida) y 616×300 (activa) multiplicado por `topTenScale`, el mismo
 * factor que han crecido las portadas de las demás filas, para conservar su diferencia de tamaño.
 */
export function TopTenRow({ title, subtitle, items, hrefFor }: TopTenRowProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { ref, atStart, atEnd, scrollByPage } = useScrollRow();
  const [scale, setScale] = useState(1);

  // Se mide el ancho visible de la fila (igual que en las demás filas) para escalar el Top 10 con ellas.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () =>
      setScale(topTenScale(el.clientWidth, layoutViewportWidth(window.innerWidth), parseFloat(getComputedStyle(document.documentElement).fontSize) || 16));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [ref, items.length]);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  function activate(index: number) {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setActiveIndex(index), EXPAND_DELAY_MS);
  }

  function cancelPending() {
    if (timer.current) clearTimeout(timer.current);
  }

  if (items.length === 0) return null;

  return (
    <section className="group/row pt-6 lg:pt-7" aria-label={title}>
      <SectionHeader title={title} subtitle={subtitle} />

      <div className="relative" style={{ "--s": scale } as CSSProperties}>
        <button
          type="button"
          aria-label="Anterior"
          disabled={atStart}
          onClick={() => scrollByPage(-1)}
          className={`${ARROW_CLASS} left-4`}
        >
          <GmaIcon name="chevronLeft" size={22} />
        </button>

        <div
          ref={ref}
          className="flex snap-x gap-1.5 overflow-x-auto px-3 pb-1 [scroll-padding-inline:0.75rem] [scrollbar-width:none] lg:[mask-image:linear-gradient(to_right,black_0%,black_96%,transparent_100%)] [&::-webkit-scrollbar]:hidden"
        >
          {items.map((item, index) => {
            const isActive = index === activeIndex;
            const href = hrefFor(item);
            const director = getDirectorName(item);
            const category = item.categories.find((c) => c !== "Cortometraje");
            return (
              <article
                key={item.id}
                className={`group/slot shrink-0 snap-start transition-[width] duration-[700ms] ease-[cubic-bezier(0.34,1.2,0.5,1)] motion-reduce:transition-none ${
                  isActive ? "w-[8.75rem] lg:w-[calc(38.5rem*var(--s))]" : "w-[8.75rem] lg:w-[calc(12.5rem*var(--s))]"
                }`}
                onPointerEnter={(event) => { if (event.pointerType === "mouse") activate(index); }}
                onPointerLeave={cancelPending}
                onFocusCapture={() => setActiveIndex(index)}
              >
                <div className="relative h-[13.125rem] overflow-hidden rounded-[0.5rem] lg:h-[calc(18.75rem*var(--s))]">
                  <div className="absolute inset-0">
                    <PosterArt fill style={item.style} title={item.title} kind={item.kind} ratio="landscape" imageUrl={item.imageUrl} />
                  </div>

                  {/* Velo y contenido de la tarjeta ancha (solo escritorio) */}
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-0 hidden transition-opacity duration-500 motion-reduce:transition-none lg:block ${isActive ? "opacity-100" : "opacity-0"}`}
                    style={{ background: WIDE_WASH }}
                  />

                  <Link href={href} aria-label={item.title} className="absolute inset-0 z-[1] rounded-[0.5rem] outline-offset-[-0.1875rem] focus-visible:outline-2 focus-visible:outline-[#22B16B]" />

                  {/* Marca del puesto: crece con la tarjeta (mismo factor `--s`); en móvil vale 1 y no cambia. */}
                  <span
                    data-top-rank
                    className="pointer-events-none absolute left-0 top-0 z-[2] flex h-[calc(2.25rem*var(--s))] w-[calc(1.875rem*var(--s))] flex-col items-center justify-center rounded-br-[calc(0.5rem*var(--s))] bg-[#22B16B] font-extrabold leading-none text-[#031A0E]"
                  >
                    <span className="text-[calc(0.5rem*var(--s))] uppercase tracking-wide">Top</span>
                    <span className="text-[calc(0.8125rem*var(--s))]">{index + 1}</span>
                  </span>

                  {isActive && (
                    <div className="pointer-events-none absolute inset-0 z-[2] hidden flex-col justify-center gap-2 p-4 pl-5 lg:flex">
                      <h3 style={reveal(0)} className="line-clamp-2 max-w-[calc(29.625rem*var(--s))] text-[2.125rem] font-extrabold uppercase leading-[1] text-white">{item.title}</h3>
                      {director && <p style={reveal(1)} className="text-[0.875rem] text-[#949494]">{director}</p>}
                      {item.synopsis && (
                        <p style={reveal(2)} className="line-clamp-4 max-w-[calc(29.625rem*var(--s))] text-[0.9375rem] leading-[1.5] text-[#EEF1F6]/75">{item.synopsis}</p>
                      )}
                      <Link
                        href={`/ver/${item.id}`}
                        style={reveal(3)}
                        className="pointer-events-auto mt-2 inline-flex h-8 w-fit items-center gap-2 rounded-[0.25rem] bg-[#22B16B] px-3 text-[0.875rem] font-semibold text-[#031A0E] transition-colors hover:bg-[#2AC57A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                      >
                        <GmaIcon name="play" size={12} />
                        Ver ahora
                      </Link>
                    </div>
                  )}
                </div>

                <Link href={href} tabIndex={-1} aria-hidden="true" className="mt-2.5 block px-0.5">
                  <span className="line-clamp-1 block text-[0.9375rem] font-medium leading-snug text-[#EEF1F6] transition-colors duration-200 group-hover/slot:text-[#22B16B] motion-reduce:transition-none">
                    {item.title}
                  </span>
                  <span className="mt-1 flex items-center gap-x-1.5 text-[0.8125rem] leading-[0.875rem] text-[#949494]">
                    <span className="tabular-nums">{item.year}</span>
                    {category && (
                      <>
                        <span className="text-white/20">·</span>
                        <span className="line-clamp-1">{category}</span>
                      </>
                    )}
                  </span>
                </Link>
              </article>
            );
          })}
        </div>

        <button
          type="button"
          aria-label="Siguiente"
          disabled={atEnd}
          onClick={() => scrollByPage(1)}
          className={`${ARROW_CLASS} right-4`}
        >
          <GmaIcon name="chevronRight" size={22} />
        </button>
      </div>
    </section>
  );
}
