# Cuarentena: Mi Estudio y el rol de creador

Desde el 22 de diciembre de 2026, la web oficial de Manzoo ya no deja **darse de alta como creador ni subir, editar o
publicar obras**. Todo ese camino necesita más trabajo antes de volver a producción, así que se ha apartado aquí, sin
borrar nada.

- **Qué sigue funcionando:** ver, valorar y comentar todo el catálogo, incluidas las 17 obras que ya se subieron con
  Mi Estudio, y las páginas públicas de director (`/creadores/[slug]`, también «Apoyar»).
- **Qué ha cambiado para los usuarios:** nada en sus cuentas. Quien era creador sigue con su sesión, sus credenciales y
  sus datos, pero ahora es un usuario normal: no ve Mi Estudio ni recibe avisos de valoraciones.
- **Versión completa, tal y como funcionaba:** la rama git `estudio-creadores/version-completa`.

## Cómo está organizado

Cada archivo conserva **su misma ruta** dentro de esta carpeta. Por ejemplo,
`components/features/studio/studio-screen.tsx` está en `_cuarentena/estudio-creadores/components/features/studio/studio-screen.tsx`.

La carpeta está fuera de la compilación: `tsconfig.json` (exclude), `.eslintrc.json` (ignorePatterns) y Tailwind
(`@source not "../_cuarentena"` en `app/globals.css`). Next.js solo sirve rutas de `app/`, así que nada de aquí se
publica.

| Pieza | Dónde estaba |
|---|---|
| Página Mi Estudio (panel, mis títulos, subir, perfil, estadísticas, moderación) | `app/(platform)/(protected)/mi-estudio`, `components/features/studio/**` |
| Alta como creador (onboarding) | `app/configurar-perfil-creador`, `components/ui/creator-register-card.tsx` |
| Asistente de subida, portadas, borradores y publicación | `components/features/studio/upload/**`, `lib/studio/**` (menos `geo.ts`), `lib/studio-media/**`, `hooks/use-upload-controller.ts`, `store/use-upload-draft-store.ts`, `store/use-studio-tab-store.ts`, `components/layout/upload-guard.tsx` |
| API del creador | `app/api/creator/**` (audiencia, extras, moderación, refrescar ficha pública) |
| API de subida y del motor | `app/api/upload/**`, `app/api/uploads/**`, `app/api/upload-drafts/**`, `app/api/titles/route.ts`, `app/api/titles/[slug]/route.ts`, `…/republish`, `…/unpublish`, `app/api/webhooks/stream` |
| Escritura del motor | `lib/media/title-service.ts`, `ficha-repository.ts`, `legacy-writes.ts`, `legacy-title-writes.ts`, `lib/media/transports/**`, `lib/uploads/{browser,client-models,legacy-service,live-upload,managed-browser,retry-conflict,service,user-messages}.ts`, `lib/r2/client.ts` |
| Ruta de extras con escritura | `app/api/extras/route.ts` (versión completa; en la web queda solo el GET) |
| Moderación de comentarios del creador | `lib/comments/moderation.ts` |
| Otros que solo usaba Estudio | `hooks/use-is-creator.ts`, `hooks/use-now.ts`, `components/ui/animated-gradient-background.tsx`, `components/layout/navbar-parts/studio-tabs-row.tsx`, `app/donatest` (prueba de los botones de donación) |
| Pruebas y herramientas del motor | `tests/uploads/**`, `tests/media/**`, `scripts/uploads/**`, `scripts/media/{load-hls,rollback-local,restore-backup-local}.ts`, `e2e/nav-studio.spec.ts`, `e2e/studio-upload.spec.ts`, 17 pruebas de `e2e/unit`, `playwright.{studio,uploads,media,media-e2e}.config.ts` |
| Pruebas de tamaños con pantallas de Estudio | `tests/responsive/{fixture.tsx,responsive.spec.ts}` (versión completa; en la web quedan sin las pantallas de Estudio) |
| Comandos de `package.json` retirados | `package-scripts.json` |
| Trozos quitados de archivos que se quedan | `fragmentos/` (uno por archivo, con instrucciones de dónde va cada trozo) y `fragmentos/cambios-en-archivos-que-se-quedan.patch` (todos los cambios juntos) |
| Términos legales | `app/(legal)/terminos` dice que la publicación está en pausa; el texto anterior está en `fragmentos/terminos.original.tsx.txt` |
| Deshacer la migración de la base de datos | `supabase/revertir_20261223_cuarentena_estudio_creadores.sql` |

### Lo que se queda fuera de la cuarentena (lo usa la reproducción)

Parte del motor sirve también para **ver** las obras ya publicadas, así que sigue en su sitio: `lib/media/**` (salvo lo
de arriba), `lib/uploads/{auxiliary,config,contracts,failure,future-managed-video,hls-delivery,http,policy,processing-worker,r2-video,repository,storage-inventory,stream,types,video-processing,video-provider}.ts`,
`lib/studio/geo.ts`, las rutas `app/api/media/**` y `app/api/titles/[slug]/{playback,trailer,media,legacy-fallback}`, y
`scripts/media` (pasarela de vídeo). Sin rutas de escritura, nada de eso permite subir ni publicar.

## Base de datos

`supabase/migrations/20261223_cuarentena_estudio_creadores.sql`, **aplicada en producción el 24 de diciembre de 2026**:

- Marca los 13 perfiles de creador con `estudio_pausado_at` (no borra ninguno).
- Pone `notify_ratings = false` y guarda el valor anterior en `creator_profiles_pausa_respaldo`.
- Quita las tres políticas de escritura de `creator_profiles`: `creator_profiles_own` (FOR ALL, de la migración
  20260617) y `creator own insert` y `creator own update` (creadas a mano en el panel, sin migración). Deja
  `creator_profiles_own_read` (leer la propia). Así nadie puede volver a darse de alta como creador escribiendo
  directamente en la base de datos. La lectura pública (`creator_profiles_public_read`) sigue para las páginas de
  director.
- No toca `auth.users`, las sesiones ni los perfiles de espectador.

Comprobado en producción: las tablas del motor (`gma_upload_*`, `gma_media_*`, `gma_draft_*`, `pelicula_ficha`…)
tienen RLS y ninguna política de escritura para usuarios, y ninguna función de subida o publicación se puede ejecutar
con las claves públicas: solo se escribían desde las rutas del servidor, que ahora están aquí.

## Cómo volver a activarlo

1. Partir de la rama principal actual y crear una rama nueva.
2. Devolver cada archivo a su ruta: `git mv _cuarentena/estudio-creadores/<ruta> <ruta>` (o copiarlos), incluidas las
   versiones completas de `app/api/extras/route.ts` y `tests/responsive/*`.
3. Reponer los trozos de `fragmentos/` siguiendo la nota de cada uno: barra y menú de cuenta (Mi Estudio),
   notificaciones del creador, Ajustes, bienvenida (registro como creador y la franja «Regístrate como creador»),
   pregunta frecuente, callback de inicio de sesión y middleware, acciones del creador en comentarios, moderación y
   avisos de valoraciones. La rama `estudio-creadores/version-completa` sirve de referencia exacta.
4. Volver a añadir los comandos de `package-scripts.json` a `package.json`.
5. Comprobar con `npx tsc --noEmit` y las pruebas.
6. En Supabase, ejecutar `supabase/revertir_20261223_cuarentena_estudio_creadores.sql`.
7. Devolver a `app/(legal)/terminos` el apartado 2 original (registro como creador).
