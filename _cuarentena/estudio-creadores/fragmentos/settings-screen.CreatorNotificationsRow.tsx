// Fragmento retirado de components/features/settings/settings-screen.tsx (Ajustes).
// Para reponerlo: pegar la función antes de `SectionTitle`, importar `useIsCreator` y volver a poner, dentro de la sección
// de la cuenta, `{!isGuest && isCreator && <CreatorNotificationsRow />}` con `const { isCreator } = useIsCreator();`.

/** Solo creadores: avisos cuando valoran sus obras. Se guarda en su ficha, así vale en todos sus dispositivos. */
function CreatorNotificationsRow() {
  const [isEnabled, setIsEnabled] = useState<boolean | null>(null);
  const [feedback, setFeedback] = useState<Feedback>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const supabase = getSupabaseBrowserClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data, error } = await supabase.from("creator_profiles").select("notify_ratings").eq("user_id", user.id).maybeSingle();
      if (!cancelled && !error && data) setIsEnabled(data.notify_ratings);
    })();
    return () => { cancelled = true; };
  }, []);

  async function handleChange(next: boolean) {
    setIsEnabled(next);
    setFeedback(null);
    const supabase = getSupabaseBrowserClient();
    const { data: { user } } = await supabase.auth.getUser();
    const { error } = user
      ? await supabase.from("creator_profiles").update({ notify_ratings: next }).eq("user_id", user.id)
      : { error: true };
    if (error) { setIsEnabled(!next); setFeedback({ text: "No se pudo guardar. Inténtalo de nuevo.", danger: true }); }
  }

  if (isEnabled === null) return null; // cargando, o la preferencia aún no existe en la base de datos
  return (
    <Row title="Notificaciones" description="Te avisamos en el menú de tu cuenta cuando alguien valora una de tus obras.">
      <div className="flex items-center justify-between gap-4">
        <span className="text-[0.875rem] text-[#D0D0D0]">{isEnabled ? "Avisarme de las valoraciones" : "Sin avisos de valoraciones"}</span>
        <Switch label="Avisarme cuando valoren mis obras" checked={isEnabled} onChange={(v) => void handleChange(v)} />
      </div>
      <FeedbackText feedback={feedback} />
    </Row>
  );
}

