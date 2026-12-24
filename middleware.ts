import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PUBLIC_PATHS = ["/", "/auth/callback", "/terminos", "/privacidad", "/creadores"];

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  // Media API routes validate bearer/worker credentials and ownership themselves.
  // Page-session redirects must not consume API requests or public playback reads.
  // `thumb`: miniaturas públicas de portadas para el túnel de la bienvenida (sin sesión, cacheadas en la CDN).
  if (/^\/api\/(?:upload-drafts|uploads|titles|media|subtitle-proxy|sprites|thumb)(?:\/|$)/.test(pathname)) {
    return NextResponse.next({ request });
  }

  // Skip static assets
  if (
    pathname.startsWith("/_next/") ||
    pathname === "/intro-gma-v6.mp4" ||
    pathname.startsWith("/videos/landing/") ||
    pathname.startsWith("/favicon") ||
    /\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|woff2?|mp3|webmanifest)$/.test(pathname)
  ) {
    return NextResponse.next();
  }

  const isPublic = PUBLIC_PATHS.some(
    (p) => pathname === p || pathname.startsWith(p + "/"),
  );

  let supabaseResponse = NextResponse.next({ request });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseKey) {
    console.error("Missing Supabase env vars — denying all requests");
    return NextResponse.redirect(new URL("/", request.url));
  }

  const supabase = createServerClient(
    supabaseUrl,
    supabaseKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // getUser() validates the JWT with Supabase and refreshes session if needed
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isGuest = request.cookies.get("gma_guest")?.value === "1";

  if (!user && !isPublic && !isGuest) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  // Guests cannot access profile management — redirect to register
  const GUEST_BLOCKED = ["/perfiles", "/configurar-perfil"];
  if (isGuest && GUEST_BLOCKED.some((p) => pathname.startsWith(p))) {
    return NextResponse.redirect(new URL("/?register=1", request.url));
  }

  if (user && pathname === "/") {
    return NextResponse.redirect(new URL("/inicio", request.url));
  }

  // El alta de creadores está en cuarentena: si alguien se quedó a medias con la cookie que le obligaba a terminarla,
  // se le borra para que pueda usar la web con normalidad.
  if (request.cookies.get("gma_creator_setup")) {
    supabaseResponse.cookies.set("gma_creator_setup", "", { path: "/", maxAge: 0, sameSite: "lax" });
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon\\.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|mp3|webmanifest)$).*)",
  ],
};
