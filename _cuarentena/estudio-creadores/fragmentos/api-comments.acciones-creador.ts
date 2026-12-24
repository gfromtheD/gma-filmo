// Fragmentos retirados de app/api/comments/route.ts.
// GET: const viewerIsCreator = creatorUserId !== null && creatorUserId === userId;
// PATCH, tras el bloque `if (patch.kind === "edit") {...}`:

  // Acciones del creador del título.
  if ((await creatorOf(target.pelicula_id)) !== userId) return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  if (!canCreatorAct(target, target.pelicula_id, patch.action)) return NextResponse.json({ ok: false, error: "invalid_action" }, { status: 400 });

  let error: { code?: string; message: string } | null = null;
  if (patch.action === "pin") {
    // Solo hay un comentario fijado por obra: se quita el anterior.
    await admin.from("comments").update({ pinned_at: null }).eq("pelicula_id", target.pelicula_id).not("pinned_at", "is", null);
    ({ error } = await admin.from("comments").update({ pinned_at: new Date().toISOString() }).eq("id", target.id));
  } else if (patch.action === "unpin") {
    ({ error } = await admin.from("comments").update({ pinned_at: null }).eq("id", target.id));
  } else {
    ({ error } = await admin.from("comments").update({ creator_hearted: patch.action === "heart" }).eq("id", target.id));
  }
  if (isMissingColumn(error?.code)) return NextResponse.json({ ok: false, error: "feature_unavailable" }, { status: 503 });
  if (error) {
    console.error("[api/comments PATCH action]", error.code, error.message);
    return NextResponse.json({ ok: false, error: "server_error" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
