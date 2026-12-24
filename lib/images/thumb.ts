/**
 * Miniaturas 16:9 de las portadas para el túnel de la bienvenida (`/api/thumb`). Cada baldosa ocupa en pantalla como
 * mucho ~400×225 px, y las portadas originales pesan de media 285 KB: a 640×360 en WebP bajan a unos 30-40 KB.
 *
 * Solo se aceptan rutas de la propia web con portadas (`/r2/…` de R2 y `/api/media/<uuid>` del motor). Así la ruta no
 * puede usarse para descargar cualquier cosa de internet a través del servidor.
 */
export const THUMB_WIDTH = 640;
export const THUMB_HEIGHT = 360;

const ALLOWED_SRC = /^\/(?:r2\/[\w./-]+\.(?:jpe?g|png|webp|avif)|api\/media\/[0-9a-f-]{36})$/i;

export function isThumbSource(src: string): boolean {
  return ALLOWED_SRC.test(src) && !src.includes("..");
}

/** Dirección de la miniatura de `src`; si no es una portada de la propia web, se devuelve `src` tal cual. */
export function thumbUrl(src: string): string {
  return isThumbSource(src) ? `/api/thumb?src=${encodeURIComponent(src)}` : src;
}
