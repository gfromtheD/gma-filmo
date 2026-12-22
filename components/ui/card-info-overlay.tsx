import { formatCommunityScore } from "@/lib/ratings/summary";
import type { MediaItem } from "@/types/catalog";

interface CardInfoOverlayProps {
  readonly item: MediaItem;
}

/**
 * Capa de información para listados grandes: al pasar el ratón (o enfocar) la
 * portada se oscurece con un fundido y muestra duración/año y la descripción.
 * Solo CSS (medido en Filmin: negro al 80 %, entrada 350 ms y salida 250 ms). El título que queda debajo se
 * desenfoca (ver `PosterArt`), así que la portada y el texto se funden en vez de cortarse.
 * Se renderiza dentro del enlace de la tarjeta, por eso no contiene controles.
 */
/**
 * Cada bloque del texto entra como en el Top 10 de Inicio: sube y crece un poco con un muelle, uno tras otro. Parte de
 * invisible y, al abrirse la capa (cursor o foco), la animación lo deja visible; con «reducir movimiento» solo se funde.
 */
const RISE_BASE = "opacity-0 motion-reduce:opacity-100 motion-reduce:!animate-none";
// Las clases se escriben enteras (Tailwind no detecta nombres montados con variables).
const RISE_1 = `${RISE_BASE} group-hover/card:animate-[top-ten-rise_620ms_cubic-bezier(0.34,1.36,0.5,1)_140ms_both] group-has-[:focus-visible]/card:animate-[top-ten-rise_620ms_cubic-bezier(0.34,1.36,0.5,1)_140ms_both] group-data-[armed=true]/card:animate-[top-ten-rise_620ms_cubic-bezier(0.34,1.36,0.5,1)_140ms_both]`;
const RISE_2 = `${RISE_BASE} group-hover/card:animate-[top-ten-rise_620ms_cubic-bezier(0.34,1.36,0.5,1)_210ms_both] group-has-[:focus-visible]/card:animate-[top-ten-rise_620ms_cubic-bezier(0.34,1.36,0.5,1)_210ms_both] group-data-[armed=true]/card:animate-[top-ten-rise_620ms_cubic-bezier(0.34,1.36,0.5,1)_210ms_both]`;
const RISE_3 = `${RISE_BASE} group-hover/card:animate-[top-ten-rise_620ms_cubic-bezier(0.34,1.36,0.5,1)_290ms_both] group-has-[:focus-visible]/card:animate-[top-ten-rise_620ms_cubic-bezier(0.34,1.36,0.5,1)_290ms_both] group-data-[armed=true]/card:animate-[top-ten-rise_620ms_cubic-bezier(0.34,1.36,0.5,1)_290ms_both]`;

export function CardInfoOverlay({ item }: CardInfoOverlayProps) {
  const meta =
    item.kind === "movie"
      ? [item.runtime, String(item.year)]
      : [`${item.seasons} temp.`, String(item.year)];

  return (
    <div
      aria-hidden="true"
      data-card-overlay
      className="pointer-events-none absolute inset-0 z-[4] flex flex-col justify-between bg-black/80 p-[max(1rem,14px)] opacity-0 transition-opacity duration-[250ms] ease-out group-has-[:focus-visible]/card:opacity-100 group-data-[armed=true]/card:opacity-100 group-hover/card:opacity-100 group-hover/card:duration-[350ms] motion-reduce:transition-none"
    >
      {/* La sinopsis ocupa solo el alto que deja la tarjeta (las pequeñas no caben 5 líneas) y se funde al final. */}
      <div className="flex min-h-0 flex-1 flex-col gap-2">
        <p className={`shrink-0 text-[max(0.75rem,12px)] font-medium leading-[max(0.75rem,14px)] text-[#A3A3A3] ${RISE_1}`}>{meta.join(" · ")}</p>
        {item.synopsis && (
          <div className="min-h-0 flex-1 overflow-hidden [mask-image:linear-gradient(to_bottom,black_calc(100%-1.25rem),transparent)]">
            <p className={`line-clamp-5 text-[max(0.75rem,13px)] font-medium leading-[max(1.125rem,19px)] text-white ${RISE_2}`}>{item.synopsis}</p>
          </div>
        )}
      </div>
      {/* La clasificación por edad no se muestra hasta que exista el dato real (hoy es un valor fijo). */}
      {item.communityScore && (
        <p data-overlay-score className={`mt-2 shrink-0 pr-8 text-[max(0.75rem,12px)] font-semibold leading-[max(1rem,16px)] text-white ${RISE_3}`}>
          <span className="text-[#22B16B]">★</span> {formatCommunityScore(item.communityScore.average)}
          <span className="font-medium text-[#969696]"> · {item.communityScore.votes} {item.communityScore.votes === 1 ? "valoración" : "valoraciones"}</span>
        </p>
      )}
    </div>
  );
}
