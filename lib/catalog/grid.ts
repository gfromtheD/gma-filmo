/**
 * Cuadrícula de portadas horizontales (16:9) del catálogo. Las columnas cambian como en el catálogo de Filmin. En
 * escritorio la plataforma va compacta, como con el navegador al 50 % (ver globals.css): los cortes de escritorio son
 * los de una ventana del doble de ancho (1900 → 950, 2400 → 1200), así que desde 1024 px hay 5 columnas y desde
 * 1200 px, 6.
 *
 *   < 720 → 1   720–999 → 2   1000–1023 → 3   1024–1199 → 5   ≥ 1200 → 6
 */
export const CATALOG_GRID_CLASS =
  "grid grid-cols-1 gap-3 min-[720px]:grid-cols-2 min-[720px]:gap-4 min-[1000px]:grid-cols-3 min-[1024px]:grid-cols-5 min-[1200px]:grid-cols-6";

/**
 * «También te puede gustar» en la ficha: ocupa todo el ancho (mismos márgenes que el catálogo) y las columnas bajan al
 * estrechar la ventana: 2 (< 640 px), 3 (640–1023), 5 (1024–1199, ya compacta) y 6 (≥ 1200). Se piden 15 títulos y
 * se ven 12 (o 15 con 5 columnas) para que la última fila nunca quede coja.
 */
export const RELATED_GRID_CLASS =
  "grid grid-cols-2 gap-3 min-[640px]:grid-cols-3 min-[640px]:gap-4 min-[1024px]:grid-cols-5 min-[1200px]:grid-cols-6 [&>*:nth-child(n+13)]:max-[1023px]:hidden [&>*:nth-child(n+13)]:min-[1200px]:hidden";

/** Márgenes laterales de la página del catálogo (los que usa el cálculo de arriba). */
export const CATALOG_PAGE_PADDING_CLASS = "px-4 sm:px-8 lg:px-16";

/**
 * Cortos (y sus colecciones): en escritorio, como mucho 5 portadas por fila y más aire, para que se lean mejor que con
 * la cuadrícula general. Hasta 1023 px es igual que la general; de 1024 a 1199, 4 columnas; desde 1200, 5. Entre
 * portadas hay al menos 20 px en horizontal y 24 px en vertical, y a los lados de la página, al menos 56 px.
 */
export const SHORTS_GRID_CLASS =
  "grid grid-cols-1 gap-3 min-[720px]:grid-cols-2 min-[720px]:gap-4 min-[1000px]:grid-cols-3 min-[1024px]:grid-cols-4 min-[1024px]:gap-x-[max(1rem,20px)] min-[1024px]:gap-y-[max(1rem,24px)] min-[1200px]:grid-cols-5";
export const SHORTS_PAGE_PADDING_CLASS = "px-4 sm:px-8 lg:px-[max(4rem,56px)]";
