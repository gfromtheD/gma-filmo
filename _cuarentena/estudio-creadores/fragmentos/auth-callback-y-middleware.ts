// Fragmentos retirados de app/auth/callback/route.ts (decisión de a dónde ir tras iniciar sesión).
// 1) Antes de la consulta de perfiles:
    const isCreatorOAuth = cookieStore.getAll().some((c) => c.name === "gma_creator_pending");

// 2) En lugar de `const destination = needsSetup ? ...`:
      // ── Check creator status (single source of truth) ───────────────────────
      // A user IS a creator if they have a creator_profiles row with studio_name set.
      const { data: creatorRow } = await supabase
        .from("creator_profiles")
        .select("user_id, studio_name")
        .eq("user_id", data.user.id)
        .maybeSingle();

      const isConfirmedCreator = !!(creatorRow?.studio_name);

      // ── Routing decision ────────────────────────────────────────────────────
      //
      // Priority order:
      //   1. Creator OAuth + no studio yet → fill out creator form
      //   2. Everyone else (viewer or creator who is already registered) → the normal flow: perfiles/inicio, or
      //      configurar-perfil if there is no name yet. A returning creator is NOT sent to Mi Estudio: they reach it
      //      from the account menu when they want it.

      let destination: string;

      if (isCreatorOAuth && !isConfirmedCreator) {
        // New creator OAuth: go set up creator profile
        destination = "/configurar-perfil-creador";
        // Mark that this session is mid-creator-onboarding so middleware can
        // block navigation away from the form until it's submitted or cancelled.
        pendingCookies.push({
          name: "gma_creator_setup",
          value: "1",
          options: { path: "/", maxAge: 600, sameSite: "lax" as const },
        });
      } else {
        const needsSetup = !hasRealName(finalName);
        destination = needsSetup ? "/configurar-perfil" : next;
      }



// 3) middleware.ts, antes de `return supabaseResponse;`:
  // Creator onboarding gate: if the user is mid-creator-setup they must
  // finish (or cancel) the form before accessing any other part of the app.
  const creatorSetupVal = request.cookies.get("gma_creator_setup")?.value;
  const isCreatorSetup = creatorSetupVal === "1" || creatorSetupVal === "confirmed";
  const CREATOR_SETUP_ALLOWED = [
    "/configurar-perfil-creador",
    "/terminos",
    "/privacidad",
    "/auth/callback",
  ];
  if (
    isCreatorSetup &&
    user &&
    !isPublic &&
    !CREATOR_SETUP_ALLOWED.some((p) => pathname.startsWith(p))
  ) {
    return NextResponse.redirect(new URL("/configurar-perfil-creador", request.url));
  }

