"use client";

import { useRef, type CSSProperties, type ReactNode } from "react";
import { useInView } from "motion/react";
import { RiseIn } from "@/components/ui/landing-message-band";
import { LandingStoryMedia, type StoryVideo } from "@/components/ui/landing-story-media";

/** Un mensaje de la historia: foto a pantalla completa con su texto en un lado. */
export interface LandingStoryScene {
  readonly imageUrl: string;
  readonly imageAlt: string;
  /** Vídeo corto opcional que se alterna en bucle con la foto. */
  readonly video?: StoryVideo;
  readonly title: string;
  readonly description: string;
  readonly cta: ReactNode;
  /** Lado del texto: el velo oscurece ese lado y deja limpia la otra mitad de la foto. */
  readonly side: "left" | "right";
  /** Encuadre de la foto cuando se recorta: qué parte se conserva (`object-position`). */
  readonly focus?: string;
  /** Encuadre en móvil, donde la foto se recorta mucho más (por defecto, el mismo). */
  readonly mobileFocus?: string;
}

interface LandingStoryProps {
  /** Arriba la primera foto, abajo la segunda. */
  readonly scenes: readonly [LandingStoryScene, LandingStoryScene];
  /** Lo que va entre las dos fotos (las filas del catálogo), sobre el fundido oscuro que las une. */
  readonly children: ReactNode;
}

const BASE = "#070709";

/** Velo de lectura: fuerte en el lado del texto y transparente en el otro. En móvil la foto se recorta por los lados y
 *  el texto va abajo, así que el velo oscurece de arriba abajo y deja ver la parte de arriba de la foto. */
const VEIL: Record<LandingStoryScene["side"], string> = {
  left:
    "bg-[linear-gradient(90deg,rgba(6,7,7,0.9)_0%,rgba(6,7,7,0.8)_26%,rgba(6,7,7,0.45)_44%,rgba(6,7,7,0)_64%)] max-sm:bg-[linear-gradient(180deg,rgba(6,7,7,0.25)_0%,rgba(6,7,7,0.55)_40%,rgba(6,7,7,0.92)_78%)]",
  right:
    "bg-[linear-gradient(270deg,rgba(6,7,7,0.9)_0%,rgba(6,7,7,0.8)_26%,rgba(6,7,7,0.45)_44%,rgba(6,7,7,0)_64%)] max-sm:bg-[linear-gradient(180deg,rgba(6,7,7,0.25)_0%,rgba(6,7,7,0.55)_40%,rgba(6,7,7,0.92)_78%)]",
};

/** Escena a pantalla completa: la foto llena el ancho, se funde arriba y abajo con el negro, y el texto sube al entrar. */
function Scene({ scene, fadeTop, fadeBottom }: { readonly scene: LandingStoryScene; readonly fadeTop: boolean; readonly fadeBottom: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const shown = useInView(ref, { amount: 0.45 });
  const mask = `linear-gradient(180deg, ${fadeTop ? "transparent 0%, black 16%" : "black 0%"}, ${fadeBottom ? "black 72%, transparent 100%" : "black 100%"})`;
  const alignRight = scene.side === "right";
  return (
    <div ref={ref} className="relative isolate flex min-h-[100svh] w-full items-center overflow-hidden max-sm:items-end">
      {/* Foto y velo se funden juntos arriba y abajo: si el velo no se fundiera, dejaría un borde recto. */}
      <div className="absolute inset-0 -z-10" style={{ maskImage: mask, WebkitMaskImage: mask }}>
        <LandingStoryMedia imageUrl={scene.imageUrl} imageAlt={scene.imageAlt} video={scene.video}
          className="absolute inset-0 h-full w-full object-cover [object-position:var(--focus)] max-sm:[object-position:var(--focus-mobile)]"
          style={{ "--focus": scene.focus ?? "center", "--focus-mobile": scene.mobileFocus ?? scene.focus ?? "center" } as CSSProperties} />
        <div aria-hidden="true" className={`absolute inset-0 ${VEIL[scene.side]}`} />
      </div>
      <div className={`relative flex w-full px-6 py-20 max-sm:pb-[14svh] sm:px-10 sm:py-24 lg:px-16 ${alignRight ? "sm:justify-end" : ""}`}>
        <div className={`max-w-[min(100%,40rem)] ${alignRight ? "sm:text-right" : ""}`}>
          <RiseIn index={0} shown={shown}>
            <h2 className="text-[clamp(2.25rem,5.2vw,4.5rem)] font-extrabold leading-[1.04] tracking-[-.04em] text-white [text-shadow:0_2px_1.5rem_rgba(0,0,0,0.5)]">
              {scene.title}
            </h2>
          </RiseIn>
          <RiseIn index={1} shown={shown}>
            <p className={`mt-5 max-w-xl text-base leading-relaxed text-[#E6EAE8] [text-shadow:0_1px_0.75rem_rgba(0,0,0,0.6)] sm:text-lg ${alignRight ? "sm:ml-auto" : ""}`}>
              {scene.description}
            </p>
          </RiseIn>
          {/* Margen extra para que el recorte no corte el anillo de foco del botón. */}
          <RiseIn index={2} shown={shown} className="-mx-2 px-2 pb-2">
            <div className={`flex pt-9 ${alignRight ? "sm:justify-end" : ""}`}>{scene.cta}</div>
          </RiseIn>
        </div>
      </div>
    </div>
  );
}

/** Bajo las filas: las dos fotos desenfocadas y muy oscuras, una que se va y otra que llega, para que el paso de
 *  una escena a la otra sea continuo en vez de un corte a negro. Se funde con las fotos de arriba y abajo. */
function Bridge({ from, to }: { readonly from: string; readonly to: string }) {
  const layer = "absolute inset-x-0 h-[70%] w-full object-cover opacity-45 blur-2xl saturate-[1.15]";
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={from} alt="" loading="lazy" decoding="async" className={`${layer} top-0 object-bottom`}
        style={{ maskImage: "linear-gradient(180deg, black 0%, black 35%, transparent 100%)", WebkitMaskImage: "linear-gradient(180deg, black 0%, black 35%, transparent 100%)" }} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={to} alt="" loading="lazy" decoding="async" className={`${layer} bottom-0 object-top`}
        style={{ maskImage: "linear-gradient(0deg, black 0%, black 35%, transparent 100%)", WebkitMaskImage: "linear-gradient(0deg, black 0%, black 35%, transparent 100%)" }} />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_50%,rgba(7,7,9,0.55)_0%,rgba(7,7,9,0.2)_100%)]" />
    </div>
  );
}

/**
 * Dos fotos a pantalla completa unidas en un solo tramo: la primera arriba, la segunda abajo y, entre ellas, las filas
 * del catálogo sobre el negro en el que ambas se funden. El tramo es opaco (no deja ver la aurora de la página) hasta
 * el final, que se funde con ella.
 */
export function LandingStory({ scenes, children }: LandingStoryProps) {
  const [first, second] = scenes;
  return (
    // Fondo opaco en todo el tramo salvo el final, que se funde con la página para no dejar un corte recto.
    <section className="relative isolate w-full" style={{ backgroundImage: `linear-gradient(180deg, ${BASE} 0%, ${BASE} calc(100% - 22svh), transparent 100%)` }}>
      <Scene scene={first} fadeTop fadeBottom />
      <div className="relative z-10 -my-[12svh] py-[6svh]">
        <Bridge from={first.imageUrl} to={second.imageUrl} />
        {children}
      </div>
      <Scene scene={second} fadeTop fadeBottom />
    </section>
  );
}
