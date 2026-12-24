import { NextResponse } from "next/server";
import sharp from "sharp";
import { THUMB_HEIGHT, THUMB_WIDTH, isThumbSource } from "@/lib/images/thumb";

export const runtime = "nodejs";

/** Las portadas tienen nombre o id fijo (una portada nueva es otra dirección): la miniatura no caduca. */
const CACHE = "public, max-age=31536000, immutable";
/** Tope de lo que se descarga del original (la mayor portada del catálogo ronda 0,6 MB). */
const MAX_SOURCE_BYTES = 12 * 1024 * 1024;

const R2_PUBLIC_ORIGIN = (process.env.NEXT_PUBLIC_R2_PUBLIC_URL || "https://pub-580903d2b97f4b4e8810af8c9432d80a.r2.dev").replace(/\/+$/, "");

/** `/r2/…` se lee de R2 directamente (la CDN guarda el resultado: R2 recibe una petición por portada, no por visita). */
function sourceUrl(src: string, request: Request): string {
  return src.startsWith("/r2/") ? `${R2_PUBLIC_ORIGIN}/${src.slice(4)}` : new URL(src, request.url).toString();
}

/** Miniatura 16:9 (640×360, WebP) de una portada del catálogo, recortada como `object-fit: cover`. Ver lib/images/thumb.ts. */
export async function GET(request: Request) {
  const src = new URL(request.url).searchParams.get("src") ?? "";
  if (!isThumbSource(src)) return NextResponse.json({ error: "Invalid src" }, { status: 400 });

  let original: Buffer;
  try {
    const response = await fetch(sourceUrl(src, request), { cache: "no-store" });
    if (!response.ok) return NextResponse.json({ error: "Source unavailable" }, { status: response.status === 404 ? 404 : 502 });
    const length = Number(response.headers.get("content-length") ?? 0);
    if (length > MAX_SOURCE_BYTES) return NextResponse.json({ error: "Source too large" }, { status: 413 });
    original = Buffer.from(await response.arrayBuffer());
    if (original.byteLength > MAX_SOURCE_BYTES) return NextResponse.json({ error: "Source too large" }, { status: 413 });
  } catch (error) {
    console.error("[api/thumb] fetch", src, error);
    return NextResponse.json({ error: "Source unavailable" }, { status: 502 });
  }

  try {
    const thumb = await sharp(original, { failOn: "error" })
      .rotate()
      .resize(THUMB_WIDTH, THUMB_HEIGHT, { fit: "cover", position: "centre" })
      .webp({ quality: 72, effort: 4 })
      .toBuffer();
    return new NextResponse(new Uint8Array(thumb), {
      headers: { "Content-Type": "image/webp", "Cache-Control": CACHE, "CDN-Cache-Control": CACHE },
    });
  } catch (error) {
    console.error("[api/thumb] resize", src, error);
    return NextResponse.json({ error: "Invalid image" }, { status: 422 });
  }
}
