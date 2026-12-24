-- Deshace supabase/migrations/20261223_cuarentena_estudio_creadores.sql: vuelve a abrir el rol de creador.
-- Ejecutar solo cuando el código de _cuarentena/estudio-creadores vuelva a la web (ver el README de la cuarentena).

BEGIN;

-- Cada creador recupera su preferencia de avisos de valoraciones tal como estaba antes de la pausa.
UPDATE public.creator_profiles AS cp
SET notify_ratings = COALESCE(r.notify_ratings, true)
FROM public.creator_profiles_pausa_respaldo AS r
WHERE r.user_id = cp.user_id;

UPDATE public.creator_profiles SET estudio_pausado_at = NULL;

-- Políticas que había en producción: cada usuario gestiona su propia ficha de creador.
DROP POLICY IF EXISTS "creator_profiles_own_read" ON public.creator_profiles;
DROP POLICY IF EXISTS "creator_profiles_own" ON public.creator_profiles;
CREATE POLICY "creator_profiles_own" ON public.creator_profiles
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "creator own insert" ON public.creator_profiles;
CREATE POLICY "creator own insert" ON public.creator_profiles
  FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "creator own update" ON public.creator_profiles;
CREATE POLICY "creator own update" ON public.creator_profiles
  FOR UPDATE USING (auth.uid() = user_id);

-- La columna estudio_pausado_at y la tabla de respaldo se pueden dejar (no estorban) o borrar a mano:
-- ALTER TABLE public.creator_profiles DROP COLUMN estudio_pausado_at;
-- DROP TABLE public.creator_profiles_pausa_respaldo;

COMMIT;
