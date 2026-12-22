/**
 * Medidas de las filas de la portada (ver `Carousel`) y escala del Top 10.
 *
 * Desde 768 px cada celda reparte lo que queda tras el margen izquierdo entre N tarjetas y un trozo (0,16) de la
 * siguiente: N = 2 en tableta, 3 desde 1000 px y 4 desde 2200 px. La portada es la celda menos 6 px (3 por lado).
 * Antes de ser fluidas las portadas medían 316 px de ancho; el Top 10 se dibujó entonces con tarjetas de 200×300
 * (recogida) y 616×300 (activa), más grandes que las demás. Para que conserve esa diferencia, crece exactamente lo
 * mismo que las portadas: `topTenScale`.
 *
 * Las medidas van en rem, así que en escritorio crecen con la escala de la interfaz (`html` en globals.css):
 * `rootPx` es el tamaño de la raíz en px (16 = sin escalar).
 */

/** Trozo de la siguiente tarjeta que asoma al final de la fila. */
export const CAROUSEL_PEEK = 0.16;
/** Espacio que la celda deja a los lados de la portada (3 px por lado, sin escalar). */
export const CAROUSEL_SLOT_INSET = 6;
/** Margen a la izquierda de la fila (sin escalar). */
const CAROUSEL_PAD = 9;
const BASE_ROOT_PX = 16;
/** Top 10 a escala 1: una tarjeta abierta (616) y tres recogidas (3 × 200). */
const TOP_TEN_FIT_WIDTH = 616 + 3 * 200;
/** Top 10 a escala 1: márgenes de la fila (2 × 12) y tres huecos entre tarjetas (3 × 6). */
const TOP_TEN_CHROME = 2 * 12 + 3 * 6;
/** Ancho de la portada de las filas antes de pasar a tamaño fluido (celda de 320 px menos 4 de margen). */
export const REFERENCE_IMAGE_WIDTH = 316;

const TABLET_MIN = 768;
const THREE_COLUMNS_MIN = 1000;
const FOUR_COLUMNS_MIN = 2200;
/** Desde aquí el Top 10 usa su formato de escritorio (200×300 / 616×300). */
const DESKTOP_MIN = 1024;

/** En escritorio la plataforma se ve como con el navegador al 50 % (ver globals.css): los cortes van a ventana doble. */
const COMPACT_FROM = 1024;
const COMPACT_SCALE = 0.5;

/** Ancho de ventana con el que se calculan las filas: el doble en escritorio, igual que al alejar el navegador al 50 %. */
export function layoutViewportWidth(viewportWidth: number): number {
  return viewportWidth >= COMPACT_FROM ? viewportWidth / COMPACT_SCALE : viewportWidth;
}

/** Tarjetas completas visibles según el ancho de la ventana (`null` en móvil, que usa otro formato). */
export function carouselColumns(viewportWidth: number): 2 | 3 | 4 | null {
  if (viewportWidth < TABLET_MIN) return null;
  if (viewportWidth < THREE_COLUMNS_MIN) return 2;
  if (viewportWidth < FOUR_COLUMNS_MIN) return 3;
  return 4;
}

/** Margen izquierdo de la fila en px, ya escalado. */
export function carouselPadLeft(rootPx = BASE_ROOT_PX): number {
  return (CAROUSEL_PAD * rootPx) / BASE_ROOT_PX;
}

/** Ancho de la celda de una fila de la portada, o `null` en móvil. `clientWidth` = ancho visible de la fila. */
export function carouselSlotWidth(clientWidth: number, viewportWidth: number, rootPx = BASE_ROOT_PX): number | null {
  const columns = carouselColumns(viewportWidth);
  if (columns === null) return null;
  return (clientWidth - carouselPadLeft(rootPx)) / (columns + CAROUSEL_PEEK);
}

/**
 * Cuánto ha crecido la portada de las filas respecto a la de antes (316 px). El Top 10 se multiplica por este
 * número en escritorio, así mantiene su diferencia de tamaño con las demás filas. En formato móvil, o sin
 * medida todavía, vale 1.
 */
export function topTenScale(clientWidth: number, viewportWidth: number, rootPx = BASE_ROOT_PX): number {
  if (viewportWidth < DESKTOP_MIN || clientWidth <= 0) return 1;
  const slot = carouselSlotWidth(clientWidth, viewportWidth, rootPx);
  if (slot === null) return 1;
  // El Top 10 ya va en rem: se descuenta la escala de la interfaz para no agrandarlo dos veces.
  const ratio = rootPx / BASE_ROOT_PX;
  const grow = (slot - CAROUSEL_SLOT_INSET * ratio) / (REFERENCE_IMAGE_WIDTH * ratio);
  // Con 3 portadas por fila crecería tanto que la tarjeta abierta se saldría por la derecha: como mucho, que quepan
  // la abierta y tres recogidas (más márgenes y huecos), pase el cursor por la que pase de las primeras cuatro.
  const fit = (clientWidth - TOP_TEN_CHROME * ratio) / (TOP_TEN_FIT_WIDTH * ratio);
  return Math.min(grow, fit);
}
