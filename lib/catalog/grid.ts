/**
 * Cuadrícula de portadas horizontales (16:9) del catálogo. Las columnas cambian como en el catálogo de Filmin,
 * pero los puntos de cambio de escritorio están corridos porque desde 1024 px la interfaz crece (hasta 1,125× a
 * 1536 px, ver `html` en globals.css): con más letra, cada portada necesita más ancho para que el texto que
 * aparece al pasar el cursor quepa. Con los márgenes de la página (16/32/64 px escalados) y 16 px de separación
 * (escalados), las portadas quedan entre ~240 y ~470 px de ancho.
 *
 *   < 720 → 1   720–999 → 2   1000–1299 → 3   1300–1899 → 4   1900–2399 → 5   ≥ 2400 → 6
 */
export const CATALOG_GRID_CLASS =
  "grid grid-cols-1 gap-3 min-[720px]:grid-cols-2 min-[720px]:gap-4 min-[1000px]:grid-cols-3 min-[1300px]:grid-cols-4 min-[1900px]:grid-cols-5 min-[2400px]:grid-cols-6";

/**
 * «También te puede gustar» en la ficha: ocupa todo el ancho (mismos márgenes que el catálogo) y las columnas bajan al
 * estrechar la ventana: 2 (< 640 px), 3 (640–1023), 4 (1024–1899), 5 (1900–2399) y 6 (≥ 2400). Se piden 15 títulos y
 * se ven 12 (o 15 con 5 columnas) para que la última fila nunca quede coja.
 */
export const RELATED_GRID_CLASS =
  "grid grid-cols-2 gap-3 min-[640px]:grid-cols-3 min-[640px]:gap-4 min-[1024px]:grid-cols-4 min-[1900px]:grid-cols-5 min-[2400px]:grid-cols-6 [&>*:nth-child(n+13)]:max-[1899px]:hidden [&>*:nth-child(n+13)]:min-[2400px]:hidden";

/** Márgenes laterales de la página del catálogo (los que usa el cálculo de arriba). */
export const CATALOG_PAGE_PADDING_CLASS = "px-4 sm:px-8 lg:px-16";
