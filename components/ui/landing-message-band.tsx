"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion, useInView, useReducedMotion } from "motion/react";
import { TUNNEL_EXIT_EVENT } from "@/components/ui/cylinder-tunnel-gallery";

/** Entrada del texto del banner: cada bloque sube desde abajo, recortado por su propia caja (sin fundido de opacidad).
 *  Empieza cuando el negro del túnel ya se está disolviendo, para que se vea subir. */
const RISE_DELAY_S = 0.35;
const RISE_STAGGER_S = 0.12;
const RISE_DURATION_S = 0.85;
const RISE_EASE = [0.22, 1, 0.36, 1] as const;

/** Carrusel de fondo del banner: cada imagen se queda este tiempo, entra con un fundido cruzado y, mientras está,
 *  se acerca muy despacio (efecto Ken Burns). */
const SLIDE_MS = 6000;
const CROSSFADE_S = 1.4;
const KEN_BURNS_SCALE = 1.08;

/** Al salir del túnel del giro el fondo llega algo acercado y se asienta: continúa el empuje hacia delante del viaje
 *  mientras el negro se abre desde el centro, en vez de cortarlo en seco. */
const ARRIVAL_SCALE = 1.14;
const ARRIVAL_S = 1.5;
const ARRIVAL_EASE = [0.16, 1, 0.3, 1] as const;

/** Cuenta las llegadas desde el túnel (0 = ninguna todavía): cada una reinicia la entrada del fondo. */
function useTunnelArrivals(): number {
  const [arrivals, setArrivals] = useState(0);
  useEffect(() => {
    const onExit = () => setArrivals((n) => n + 1);
    window.addEventListener(TUNNEL_EXIT_EVENT, onExit);
    return () => window.removeEventListener(TUNNEL_EXIT_EVENT, onExit);
  }, []);
  return arrivals;
}

/** Un bloque que sube desde debajo de su línea base cuando `shown` pasa a true (y vuelve a bajar, sin esperas, al salir).
 *  Quien decide es el banner entero: el propio bloque, recortado por su caja, nunca cuenta como visible. */
export function RiseIn({ index, shown, className = "", children }: { readonly index: number; readonly shown: boolean; readonly className?: string; readonly children: ReactNode }) {
  return (
    <div className={`overflow-hidden pb-[0.12em] ${className}`}>
      <motion.div
        initial={false}
        animate={{ y: shown ? "0%" : "110%" }}
        transition={shown
          ? { duration: RISE_DURATION_S, ease: RISE_EASE, delay: RISE_DELAY_S + index * RISE_STAGGER_S }
          : { duration: 0 }}
      >
        {children}
      </motion.div>
    </div>
  );
}

interface LandingMessageBandProps {
  readonly title: string;
  readonly description: string;
  readonly imageUrl?: string;
  readonly cta: ReactNode;
  /** "card": recuadro con margen (por defecto). "banner": de borde a borde, más alto y con el titular más grande. */
  readonly variant?: "card" | "banner";
  /** Solo en el banner: imágenes de fondo que se van turnando (si no se da, usa `imageUrl`). */
  readonly imageUrls?: readonly string[];
}

/**
 * Franja con una tarjeta de imagen real del catálogo (recuadrada, con margen alrededor que deja ver el fondo de la
 * página), titular y descripción cortos sobre ella y una llamada a la acción propia.
 */
export function LandingMessageBand({ title, description, imageUrl, imageUrls, cta, variant = "card" }: LandingMessageBandProps) {
  if (variant === "banner") {
    const images = imageUrls?.length ? imageUrls : imageUrl ? [imageUrl] : [];
    return <BannerBand title={title} description={description} images={images} cta={cta} />;
  }
  return (
    <section className="px-6 py-10 sm:px-10 sm:py-14 lg:px-16">
      <div className="relative isolate mx-auto min-h-[26.25rem] max-w-6xl overflow-hidden rounded-3xl sm:min-h-[28.75rem]">
        {imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imageUrl} alt="" aria-hidden="true" loading="lazy" decoding="async"
            className="absolute inset-0 -z-20 h-full w-full object-cover" />
        )}
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(8,10,9,0.92)_0%,rgba(8,10,9,0.78)_35%,rgba(8,10,9,0.35)_75%,rgba(8,10,9,0.15)_100%)]" />
        <div className="relative px-6 py-10 sm:px-10 sm:py-14">
          <h2 className="max-w-xl text-[clamp(1.75rem,4vw,3rem)] font-extrabold leading-[1.08] tracking-[-.03em] text-white">
            {title}
          </h2>
          <p className="mt-4 max-w-md text-[0.9375rem] leading-relaxed text-[#DEE3E0] sm:text-base">{description}</p>
          <div className="mt-7">{cta}</div>
        </div>
      </div>
    </section>
  );
}

/** Fondo del banner: las imágenes apiladas y solo una visible. Rota cada `SLIDE_MS` mientras el banner está en
 *  pantalla; con movimiento reducido cambia igual, pero sin acercamiento. Fuera de pantalla vuelve a la primera y a
 *  tamaño natural: así encaja exacta con la abertura del final del túnel del giro, que muestra esa misma imagen. */
function BannerSlides({ images, active }: { readonly images: readonly string[]; readonly active: boolean }) {
  const [current, setCurrent] = useState(0);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (!active) {
      setCurrent(0);
      return;
    }
    if (images.length < 2) return;
    const timer = window.setInterval(() => setCurrent((i) => (i + 1) % images.length), SLIDE_MS);
    return () => window.clearInterval(timer);
  }, [active, images.length]);

  return (
    <div aria-hidden="true" className="absolute inset-0 -z-20 overflow-hidden">
      {images.map((src, i) => {
        const isCurrent = i === current;
        const zoomed = isCurrent && active && !reducedMotion;
        return (
          // eslint-disable-next-line @next/next/no-img-element
          <motion.img key={src} src={src} alt="" loading="eager" decoding="async"
            className="absolute inset-0 h-full w-full object-cover will-change-transform"
            initial={false}
            animate={{ opacity: isCurrent ? 1 : 0, scale: zoomed ? KEN_BURNS_SCALE : 1 }}
            transition={!active
              ? { duration: 0 }
              : isCurrent
              ? { opacity: { duration: CROSSFADE_S, ease: "easeInOut" }, scale: { duration: (SLIDE_MS + CROSSFADE_S * 1000) / 1000, ease: "linear" } }
              // la que se va se desvanece y, ya invisible, vuelve a su tamaño para la próxima vuelta
              : { opacity: { duration: CROSSFADE_S, ease: "easeInOut" }, scale: { duration: 0, delay: CROSSFADE_S } }} />
        );
      })}
    </div>
  );
}

/**
 * La misma franja como banner de borde a borde: la imagen ocupa todo el ancho, el velo oscuro es más ligero y deja ver
 * la portada, y un fundido arriba y abajo la une con el negro de la página. Va justo después del túnel del giro, así
 * que sus imágenes se cargan sin esperar.
 */
function BannerBand({ title, description, images, cta }: Pick<LandingMessageBandProps, "title" | "description" | "cta"> & { readonly images: readonly string[] }) {
  const ref = useRef<HTMLElement>(null);
  const shown = useInView(ref, { amount: 0.5 });
  const onScreen = useInView(ref);
  const arrivals = useTunnelArrivals();
  const reducedMotion = useReducedMotion();
  return (
    <section ref={ref} className="relative isolate flex min-h-[100svh] w-full items-center overflow-hidden">
      {images.length > 0 && (
        // key: cada llegada vuelve a montar la entrada (en ese momento la pantalla está en negro, no se ve el cambio)
        <motion.div key={arrivals} aria-hidden="true" className="absolute inset-0 -z-20"
          initial={arrivals === 0 || reducedMotion ? false : { scale: ARRIVAL_SCALE }}
          animate={{ scale: 1 }}
          transition={{ duration: ARRIVAL_S, ease: ARRIVAL_EASE }}>
          <BannerSlides images={images} active={onScreen} />
        </motion.div>
      )}
      {/* Velo de lectura: oscurece fuerte solo la franja izquierda donde va el texto (a veces la portada trae su propio
          texto blanco o zonas claras justo ahí) y se desvanece hacia la derecha, que queda limpia para ver la imagen.
          Una sombra suave centrada en el bloque de texto refuerza la lectura sin ensanchar la franja. En móvil el texto
          ocupa todo el ancho, así que el velo es más uniforme. */}
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(6,7,7,0.92)_0%,rgba(6,7,7,0.86)_24%,rgba(6,7,7,0.6)_42%,rgba(6,7,7,0.18)_60%,rgba(6,7,7,0)_76%),radial-gradient(ellipse_48%_62%_at_20%_52%,rgba(0,0,0,0.45)_0%,rgba(0,0,0,0)_100%),linear-gradient(180deg,rgba(7,7,9,0.6)_0%,rgba(7,7,9,0)_9%,rgba(7,7,9,0)_82%,#070709_100%)] max-sm:bg-[linear-gradient(90deg,rgba(6,7,7,0.82)_0%,rgba(6,7,7,0.6)_100%),linear-gradient(180deg,rgba(7,7,9,0.6)_0%,rgba(7,7,9,0)_9%,rgba(7,7,9,0)_82%,#070709_100%)]" />
      <div className="relative w-full px-6 py-20 sm:px-10 sm:py-24 lg:px-16">
        <RiseIn index={0} shown={shown}>
          <h2 className="max-w-3xl text-[clamp(2.5rem,6.2vw,5.25rem)] font-extrabold leading-[1.02] tracking-[-.045em] text-white [text-shadow:0_2px_1.5rem_rgba(0,0,0,0.45)]">
            {title}
          </h2>
        </RiseIn>
        <RiseIn index={1} shown={shown}>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-[#E6EAE8] [text-shadow:0_1px_0.75rem_rgba(0,0,0,0.5)] sm:text-lg">{description}</p>
        </RiseIn>
        {/* Margen extra para que el recorte no corte el anillo de foco del botón. */}
        <RiseIn index={2} shown={shown} className="-mx-2 px-2 pb-2">
          <div className="pt-9">{cta}</div>
        </RiseIn>
      </div>
    </section>
  );
}
