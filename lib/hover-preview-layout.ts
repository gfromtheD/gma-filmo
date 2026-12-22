/**
 * Medidas de la vista previa flotante respecto a la portada que la origina. Están en px a escala 1; `unit` es el
 * factor de la escala de la interfaz (tamaño de la raíz / 16, ver `html` en globals.css), así el panel crece igual
 * que su contenido, que va en rem.
 */

const MIN_WIDTH = 344;
const MAX_WIDTH = 440;
const WIDTH_FACTOR = 1.2;
const VIEWPORT_MARGIN = 16;
const HEADER_GAP = 8;

export interface PreviewLayout {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  /**
   * Desplazamiento y escala de partida para que el panel "salga" de la portada. Con `transform-origin` arriba al
   * centro, la imagen de la tarjeta (16:9) queda exactamente sobre la portada (16:9).
   */
  readonly from: { readonly dx: number; readonly dy: number; readonly scale: number };
}

export interface AnchorBox {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), Math.max(min, max));
}

/** Factor de la escala de la interfaz en el navegador (1 sin escalar, 1,125 a 1536 px). */
export function interfaceUnit(): number {
  if (typeof window === "undefined") return 1;
  return (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16) / 16;
}

/** Ancho del panel: algo mayor que la portada, entre 344 y 440 px (por la escala de la interfaz). */
export function previewWidth(anchorWidth: number, unit = 1): number {
  return clamp(Math.round(anchorWidth * WIDTH_FACTOR), MIN_WIDTH * unit, MAX_WIDTH * unit);
}

/**
 * Centra el panel sobre la portada y lo mantiene dentro del viewport
 * (16 px de margen, por la escala) y por debajo de la cabecera fija.
 */
export function computePreviewLayout(
  anchor: AnchorBox,
  panelHeight: number,
  viewport: { readonly width: number; readonly height: number },
  headerBottom: number,
  unit = 1,
): PreviewLayout {
  const margin = VIEWPORT_MARGIN * unit;
  const minTop = headerBottom + HEADER_GAP * unit;
  // Si no cabe de alto (pantallas bajas con la interfaz escalada), se estrecha: la imagen 16:9 baja en proporción.
  const overflow = panelHeight - (viewport.height - margin - minTop);
  const width = overflow > 0
    ? Math.max(Math.min(anchor.width, MIN_WIDTH * unit), previewWidth(anchor.width, unit) - (overflow * 16) / 9)
    : previewWidth(anchor.width, unit);
  const anchorCx = anchor.left + anchor.width / 2;
  const anchorCy = anchor.top + anchor.height / 2;

  const left = clamp(anchorCx - width / 2, margin, viewport.width - margin - width);
  const top = clamp(anchorCy - panelHeight / 2, minTop, viewport.height - margin - panelHeight);

  return {
    left,
    top,
    width,
    from: {
      dx: anchorCx - (left + width / 2),
      dy: anchor.top - top,
      scale: anchor.width / width,
    },
  };
}
