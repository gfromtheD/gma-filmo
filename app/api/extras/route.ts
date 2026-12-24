import { NextResponse } from "next/server";
import { z } from "zod";
import { rateLimit } from "@/lib/api/rate-limit";
import { fetchPublishedExtras } from "@/lib/extras/queries";

/*
 * Solo lectura. Crear, editar y borrar extras era cosa del creador de la obra (Mi Estudio), hoy en cuarentena: la ruta
 * completa, con POST, PATCH y DELETE, está en _cuarentena/estudio-creadores/app/api/extras/route.ts.
 */

const PeliculaIdSchema = z.coerce.number().int().positive();

function clientIp(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "anon";
}

/** Lectura pública: solo extras publicados (la RLS también lo impone). */
export async function GET(request: Request) {
  if (!rateLimit(`${clientIp(request)}/extras/read`, 120)) {
    return NextResponse.json({ extras: [], error: "Too many requests" }, { status: 429 });
  }
  const parsed = PeliculaIdSchema.safeParse(new URL(request.url).searchParams.get("peliculaId"));
  if (!parsed.success) return NextResponse.json({ extras: [], error: "Invalid input" }, { status: 400 });

  return NextResponse.json({ extras: await fetchPublishedExtras(parsed.data) });
}
