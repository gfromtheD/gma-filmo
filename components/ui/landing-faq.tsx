"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";

const FAQ_ITEMS: readonly { readonly q: string; readonly a: string }[] = [
  {
    q: "¿Qué es Manzoo?",
    a: "Una selva de cine independiente: cortos, animación y películas de creadores reales, hechas a mano y sin grandes productoras detrás. Es un proyecto independiente que nace inspirado en la comunidad de Generación Maldita y su filmoteca, pensado para perderse y descubrir, no para hacer dinero con publicidad.",
  },
  {
    q: "¿Es gratis?",
    a: "Sí, del todo. Puedes ver el catálogo entero sin pagar nada, con cuenta o como invitado.",
  },
  {
    q: "¿Puedo subir mis propios cortos o películas?",
    a: "Sí. Regístrate como creador y sube tu obra desde Mi Estudio: ficha, cartel, tráiler y la película, todo gestionado por ti.",
  },
  {
    q: "¿Qué datos pedís al registrarme?",
    a: "Lo mínimo: un correo (o tu cuenta de Google) y una contraseña. Puedes entrar como invitado sin dar ningún dato.",
  },
  {
    q: "¿Cómo contacto con el equipo?",
    a: "Desde el pie de esta página tienes nuestras redes y más información sobre el proyecto.",
  },
];

interface FaqItemProps {
  readonly q: string;
  readonly a: string;
  readonly isOpen: boolean;
  readonly onToggle: () => void;
}

/** Una pregunta: el signo gira al abrir y la respuesta se despliega con un muelle, no con un corte seco. */
function FaqItem({ q, a, isOpen, onToggle }: FaqItemProps) {
  return (
    <div className="py-6">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        className="flex min-h-11 w-full items-center justify-between gap-4 text-left text-[1.125rem] font-semibold text-white outline-none transition-colors focus-visible:text-[#58D99B] sm:text-[1.25rem]"
      >
        {q}
        <motion.span
          aria-hidden="true"
          animate={{ rotate: isOpen ? 45 : 0 }}
          transition={{ type: "spring", stiffness: 300, damping: 22 }}
          className="shrink-0 text-2xl text-[#C4C4C4]"
        >
          +
        </motion.span>
      </button>
      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ height: { type: "spring", stiffness: 280, damping: 30 }, opacity: { duration: 0.2 } }}
            className="overflow-hidden"
          >
            <p className="mt-3 max-w-xl text-[1rem] leading-relaxed text-[#C4C4C4] sm:text-[1.0625rem]">{a}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Preguntas frecuentes de la bienvenida: un acordeón con despliegue animado (un solo abierto a la vez). El fondo
 *  verde-morado (aurora) lo pone la página entera, no esta sección. */
export function LandingFaq() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <section aria-label="Preguntas frecuentes" className="px-6 py-16 text-center sm:px-10 sm:py-20 lg:px-16">
      <h2 className="text-[clamp(1.5rem,3.5vw,2.25rem)] font-extrabold tracking-[-.02em] text-white">Preguntas frecuentes</h2>
      <div className="mx-auto mt-8 max-w-2xl divide-y divide-white/10 border-y border-white/10 text-left">
        {FAQ_ITEMS.map(({ q, a }, i) => (
          <FaqItem key={q} q={q} a={a} isOpen={openIndex === i} onToggle={() => setOpenIndex(openIndex === i ? null : i)} />
        ))}
      </div>
    </section>
  );
}
