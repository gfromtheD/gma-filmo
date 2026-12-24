-- El nombre de la plataforma pasa de «GMA Filmo» a «Manzoo» también en los datos del catálogo (24 dic 2026).
-- Solo había cuatro apariciones: la compilación «La película de los cortos» (id 81: autor y sinopsis) y la ficha de una
-- obra de prueba despublicada (id 102: pelicula_ficha y su borrador en gma_draft_ficha). «Universo GMA» (Generación
-- Maldita) se queda como está. Es idempotente: si ya no queda «GMA Filmo», no cambia nada.
--
-- Para deshacerlo, cambiar «Manzoo» por «GMA Filmo» en esas mismas filas:
--   peliculas.author (id 81) era 'GMA Filmo'; peliculas.synopsis (id 81) empezaba por 'Una maratón por la obra completa
--   de GMA Filmo.'; la ficha de la 102 decía 'Prueba completa del motor de subidas de GMA Filmo. Se despublicará al terminar.'

BEGIN;

UPDATE public.peliculas
SET author   = replace(author, 'GMA Filmo', 'Manzoo'),
    synopsis = replace(synopsis, 'GMA Filmo', 'Manzoo')
WHERE author LIKE '%GMA Filmo%' OR synopsis LIKE '%GMA Filmo%';

UPDATE public.pelicula_ficha
SET ficha = replace(ficha::text, 'GMA Filmo', 'Manzoo')::jsonb
WHERE ficha::text LIKE '%GMA Filmo%';

UPDATE public.gma_draft_ficha
SET ficha = replace(ficha::text, 'GMA Filmo', 'Manzoo')::jsonb
WHERE ficha::text LIKE '%GMA Filmo%';

COMMIT;
