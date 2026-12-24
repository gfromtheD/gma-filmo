import type { ReactNode } from "react";

interface SectionHeaderProps {
  readonly title: string;
  /** Línea secundaria bajo el título (qué contiene la fila). */
  readonly subtitle?: string;
  /** Elemento a la derecha (enlace "Ver todas", etc.). */
  readonly action?: ReactNode;
}

/**
 * Cabecera de sección de la portada: barra de acento, título y subtítulo.
 * Medidas de la referencia: título 24/600 (18 en móvil; salta a 24 desde 768 px, como el `.h4` de Filmin), subtítulo 14,
 * 12 px hasta la fila; alineada con el borde de las portadas.
 */
export function SectionHeader({ title, subtitle, action }: SectionHeaderProps) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3 px-4 md:px-3">
      <div className="min-w-0 border-l-[0.1875rem] border-[#22B16B] pl-2.5">
        <h2 className="text-[1.125rem] font-semibold leading-7 text-[#EEF1F6] md:text-[1.5rem] md:leading-8">{title}</h2>
        {subtitle && <p className="mt-0.5 text-[0.8125rem] leading-5 text-[#949494] lg:text-[0.875rem]">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
