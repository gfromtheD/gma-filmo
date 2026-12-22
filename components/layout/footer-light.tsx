"use client";

import dynamic from "next/dynamic";

/** El fondo de luz va aparte y sin servidor: es WebGL y no hace falta en la primera carga de la página. */
const LumenCinch = dynamic(() => import("@/components/ui/lumen-cinch").then((m) => m.LumenCinch), { ssr: false });

/** Mismo fondo que la página mientras llega (o si no hay WebGL). */
const GROUND = "#070709";

/**
 * Fondo animado del pie: un haz de luz en verde pino que se estrecha en el centro, con destellos y purpurina.
 * Los colores salen del verde de la marca (`#38915F`) con tonos de musgo y crema, nada fosforito.
 */
export function FooterLight({ className = "h-full" }: { readonly className?: string }) {
  return (
    <div aria-hidden="true" className={`absolute inset-x-0 top-0 -z-10 ${className}`} style={{ background: GROUND }}>
      <LumenCinch
        background={GROUND}
        baseColor="#38915F"
        accentColor="#9BD3A8"
        speed={40}
        scale={130}
        density={200}
        pinch={41}
        fringe={100}
        placement={{ x: 0, y: 0, tilt: 0, angle: -180 }}
        advanced={{
          dust: 88, haze: 4, lean: 100, seed: 22, bloom: 65, grain: 12, lanes: 41,
          stars: 50, twist: 2, fibres: 175, waistY: 50, breathe: 6, defocus: 100, flicker: 30,
          exposure: 85, vignette: 30, cyanShare: 58, flowSpeed: 40, occupancy: 54,
          streakWidth: 1, violetShare: 85, streakLength: 27, breathePeriod: 6000,
          coreColor: "#E8F1DF",
          midColor: "#2F7D52",
          hazeColor: "#123A26",
          dustColor: "#DCE8D6",
          violetColor: "#6FAF84",
        }}
        style={{ width: "100%", height: "100%" }}
      />
    </div>
  );
}
