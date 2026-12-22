"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { PosterArt } from "@/components/ui/poster-art";
import { LandingHoverPreview } from "@/components/ui/landing-hover-preview";
import { useHoverPreview } from "@/hooks/use-hover-preview";
import { LandingSaveDialog } from "@/components/ui/landing-save-dialog";
import { ArrowLeft, ArrowRight } from "@/components/ui/icons";
import type { MovieMedia } from "@/types/catalog";

/** Flechas de la fila: discretas (sin borde ni desenfoque ni saltos), con el área de toque de siempre. Al pasar el cursor
 *  solo se iluminan; el foco de teclado conserva su anillo verde. */
const ARROW_CLASS =
  "flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white/70 transition-colors duration-150 hover:bg-white/10 hover:text-white active:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#58D99B] motion-reduce:transition-none";
/** Qué fracción del ancho visible avanza cada pulsación de flecha. */
const PAGE_FRACTION = 0.92;
/** Cuánto tras el último evento de scroll se considera que ya se ha asentado, para recolocar sin que se note. */
const SETTLE_MS = 150;
/** Holgura (px) en los bordes de la copia del medio: sin ella, el redondeo de anchos fraccionarios (34vw) hacía que
 *  la recolocación y el ajuste del snap se corrigieran el uno al otro sin parar y la fila temblaba a izquierda y derecha. */
const WRAP_TOLERANCE_PX = 2;

/** Ancho exacto (fraccionario) de una tanda: de la primera portada de la copia 1 a la primera de la copia 2. */
function measureSetWidth(el: HTMLElement, count: number): number {
  const first = el.children[0] as HTMLElement | undefined;
  const second = el.children[count] as HTMLElement | undefined;
  if (!first || !second) return 0;
  return second.getBoundingClientRect().left - first.getBoundingClientRect().left;
}

/** Coloca la fila sin animación y sin que el snap la vuelva a mover en ese mismo instante. */
function jumpTo(el: HTMLElement, left: number) {
  el.style.scrollSnapType = "none";
  el.scrollLeft = left;
  requestAnimationFrame(() => { el.style.scrollSnapType = ""; });
}

/** Lleva la fila a la posición equivalente de la copia del medio. */
function wrapToMiddle(el: HTMLElement, setWidth: number) {
  if (!setWidth) return;
  const left = el.scrollLeft;
  if (left >= setWidth * 2 - WRAP_TOLERANCE_PX) jumpTo(el, left - setWidth);
  else if (left < setWidth - WRAP_TOLERANCE_PX) jumpTo(el, left + setWidth);
}

/** Una portada de la fila: en el móvil, tocarla pide acceso; en el ordenador, al pasar el cursor (con la misma
 *  espera y animación que en Inicio) se despliega la vista previa con la sinopsis y las dos formas de entrar. */
function PreviewTile({ item, onRequestLogin, onSaveRequest }: { readonly item: MovieMedia; readonly onRequestLogin: () => void; readonly onSaveRequest: (item: MovieMedia) => void }) {
  const preview = useHoverPreview<HTMLDivElement>(true);

  return (
    <div
      ref={preview.anchorRef}
      className="relative w-[clamp(16.25rem,34vw,26.25rem)] shrink-0 snap-start"
      onPointerEnter={preview.onPointerEnter}
      onPointerLeave={preview.onPointerLeave}
    >
      <button
        type="button"
        onClick={onRequestLogin}
        aria-label={`${item.title}: inicia sesión para ver`}
        className="block w-full rounded-[0.375rem] text-left outline-offset-2 focus-visible:outline-2 focus-visible:outline-[#22B16B]"
      >
        <PosterArt style={item.style} title={item.title} kind={item.kind} ratio="landscape" imageUrl={item.imageUrl} />
      </button>

      {preview.anchorBox && (
        <LandingHoverPreview
          item={item}
          anchorBox={preview.anchorBox}
          onPointerEnter={preview.keepOpen}
          onPointerLeave={preview.scheduleClose}
          onClose={preview.dismiss}
          isClosing={preview.isClosing}
          onRequestLogin={onRequestLogin}
          onSaveRequest={() => onSaveRequest(item)}
        />
      )}
    </div>
  );
}

interface LandingPreviewRowProps {
  /** Nombre corto de la fila: el que oyen los lectores de pantalla y el de las flechas («Cortos: anterior»). */
  readonly name: string;
  /** Titular de la fila, en tono de bienvenida (aquí no es una categoría de la interfaz, es una invitación). */
  readonly title: string;
  readonly subtitle?: string;
  readonly items: readonly MovieMedia[];
  /** Lleva a la pasarela de inicio de sesión. */
  readonly onRequestLogin: () => void;
}

/** Fila horizontal de avance del catálogo para quien todavía no ha entrado: sin guardar en lista ni valoración, solo
 *  lo que un visitante puede hacer — entrar.
 *
 *  Las flechas van junto al título (no encima de las portadas, para no estorbar la vista previa al pasar el
 *  cursor) y la fila es una «rueda» infinita: la lista se triplica y, cada vez que el scroll se asienta fuera de
 *  la copia del medio, se recoloca al instante (sin animación) a la copia equivalente — como las copias son
 *  idénticas, no se nota el salto y da la sensación de que el carrusel no se acaba nunca. */
export function LandingPreviewRow({ name, title, subtitle, items, onRequestLogin }: LandingPreviewRowProps) {
  const [saveItem, setSaveItem] = useState<MovieMedia | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const setWidthRef = useRef(0);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isLoop = items.length > 1;

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el || !isLoop) return;
    // Ancho real de una tanda (incluye los huecos). scrollWidth/3 no sirve: cuenta también los márgenes laterales y
    // dejaba la primera portada pegada al borde. Se vuelve a medir si cambia el ancho (las portadas miden 34vw).
    const place = () => {
      const setWidth = measureSetWidth(el, items.length);
      if (!setWidth) return;
      setWidthRef.current = setWidth;
      jumpTo(el, setWidth);
    };
    place();
    let lastWidth = el.clientWidth;
    const observer = new ResizeObserver(() => {
      if (el.clientWidth === lastWidth) return;
      lastWidth = el.clientWidth;
      place();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [isLoop, items.length]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el || !isLoop) return;
    function handleScroll() {
      if (settleTimer.current) clearTimeout(settleTimer.current);
      settleTimer.current = setTimeout(() => { if (el) wrapToMiddle(el, setWidthRef.current); }, SETTLE_MS);
    }
    el.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      el.removeEventListener("scroll", handleScroll);
      if (settleTimer.current) clearTimeout(settleTimer.current);
    };
  }, [isLoop]);

  if (!items.length) return null;
  const loopItems = isLoop ? [...items, ...items, ...items] : items;

  // Antes de cada pulsación (clics seguidos y rápidos incluidos) se recoloca al instante si hace falta: así nunca
  // se acumula fuera de la copia del medio esperando a que el scroll "se asiente".
  function normalizePosition() {
    const el = scrollRef.current;
    if (el) wrapToMiddle(el, setWidthRef.current);
  }

  function scrollPrev() {
    normalizePosition();
    scrollRef.current?.scrollBy({ left: -(scrollRef.current?.clientWidth ?? 0) * PAGE_FRACTION, behavior: "smooth" });
  }

  function scrollNext() {
    normalizePosition();
    scrollRef.current?.scrollBy({ left: (scrollRef.current?.clientWidth ?? 0) * PAGE_FRACTION, behavior: "smooth" });
  }

  return (
    <section aria-label={name} className="py-8 sm:py-10">
      <div className="relative z-10 flex items-end justify-between gap-6 px-6 sm:px-10 lg:px-16">
        <div className="min-w-0">
          <h2 className="text-[clamp(1.35rem,2.6vw,1.95rem)] font-extrabold leading-tight tracking-[-.02em] text-white">{title}</h2>
          {subtitle && <p className="mt-1.5 max-w-xl text-[0.875rem] leading-relaxed text-[#B9C0BC] sm:text-[0.9375rem]">{subtitle}</p>}
        </div>
        <div className="flex shrink-0 gap-1">
          <button type="button" onClick={scrollPrev} aria-label={`${name}: anterior`} className={ARROW_CLASS}>
            <ArrowLeft size={18} aria-hidden="true" />
          </button>
          <button type="button" onClick={scrollNext} aria-label={`${name}: siguiente`} className={ARROW_CLASS}>
            <ArrowRight size={18} aria-hidden="true" />
          </button>
        </div>
      </div>
      {/* Sin scroll-smooth por CSS a propósito: con esa clase, el navegador también anima la recolocación
          «instantánea» (el.scrollLeft = …) de la rueda infinita, y se nota el salto. El avance de las flechas
          sigue siendo suave porque scrollBy ya pide behavior: "smooth" explícitamente por su cuenta. */}
      <div ref={scrollRef} className="mt-4 flex gap-3 overflow-x-auto px-6 pb-2 [scrollbar-width:none] snap-x snap-mandatory scroll-pl-6 sm:scroll-pl-10 sm:gap-4 sm:px-10 lg:scroll-pl-16 lg:px-16 [&::-webkit-scrollbar]:hidden">
        {loopItems.map((item, i) => (
          <PreviewTile key={`${item.id}-${i}`} item={item} onRequestLogin={onRequestLogin} onSaveRequest={setSaveItem} />
        ))}
      </div>
      <LandingSaveDialog
        item={saveItem}
        onClose={() => setSaveItem(null)}
        onLogin={() => { setSaveItem(null); onRequestLogin(); }}
      />
    </section>
  );
}
