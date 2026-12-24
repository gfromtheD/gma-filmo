-- Cuarentena de Mi Estudio y del rol de creador (22 dic 2026).
--
-- Subir, editar y publicar obras sale de la web oficial hasta que se rehaga en un entorno cerrado (el código está en
-- _cuarentena/estudio-creadores). Aquí, en la base de datos:
--   1. Los perfiles de creador se marcan como «en pausa» (estudio_pausado_at). No se borra ninguno: las obras ya
--      publicadas conservan su autor y las páginas públicas de director siguen funcionando.
--   2. Se dejan de mandar avisos de valoraciones a los creadores (notify_ratings = false). El valor anterior de cada
--      uno se guarda en creator_profiles_pausa_respaldo para poder devolverlo tal cual.
--   3. Nadie puede crear, cambiar ni borrar su ficha de creador desde el navegador: solo leer la suya. Antes tres
--      políticas («creator_profiles_own», FOR ALL, de la migración 20260617, y «creator own insert» y «creator own
--      update», creadas a mano en el panel) dejaban a cualquier usuario con sesión darse de alta como creador.
--
-- No toca auth.users, ni sesiones, ni perfiles de espectador: todo el mundo sigue con su cuenta y su sesión, como
-- usuario normal. Es idempotente: se puede ejecutar más de una vez. Para deshacerlo:
-- _cuarentena/estudio-creadores/supabase/revertir_20261223_cuarentena_estudio_creadores.sql

BEGIN;

ALTER TABLE public.creator_profiles
  ADD COLUMN IF NOT EXISTS estudio_pausado_at timestamptz;

COMMENT ON COLUMN public.creator_profiles.estudio_pausado_at IS
  'Cuándo se puso en pausa el estudio de este creador (cuarentena de Mi Estudio). NULL = activo.';

-- Copia de lo que se cambia. Sin políticas de RLS: solo la clave de servicio puede leerla.
CREATE TABLE IF NOT EXISTS public.creator_profiles_pausa_respaldo (
  user_id         uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  notify_ratings  boolean,
  respaldado_at   timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.creator_profiles_pausa_respaldo ENABLE ROW LEVEL SECURITY;

-- Solo la primera vez: si se repite la migración, no pisa el valor original con el ya cambiado.
INSERT INTO public.creator_profiles_pausa_respaldo (user_id, notify_ratings)
SELECT user_id, notify_ratings FROM public.creator_profiles
ON CONFLICT (user_id) DO NOTHING;

UPDATE public.creator_profiles
SET estudio_pausado_at = COALESCE(estudio_pausado_at, now()),
    notify_ratings     = false;

DROP POLICY IF EXISTS "creator_profiles_own" ON public.creator_profiles;
DROP POLICY IF EXISTS "creator own insert" ON public.creator_profiles;
DROP POLICY IF EXISTS "creator own update" ON public.creator_profiles;
DROP POLICY IF EXISTS "creator_profiles_own_read" ON public.creator_profiles;
CREATE POLICY "creator_profiles_own_read" ON public.creator_profiles
  FOR SELECT USING (auth.uid() = user_id);

COMMIT;
