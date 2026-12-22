# Vídeo de la tele de la portada

`public/videos/landing/compartir-tele.mp4` es la foto `base.png` con **nuestra portada real** encajada en la pantalla
de la tele (en perspectiva) y la cabeza del chico y el pelo de la chica recortados por delante. Lleva grabado el texto
de la portada, así que **si cambia el texto del titular o del subtítulo hay que volver a generarlo**.

Requisitos: el servidor de desarrollo en `http://localhost:3000`, Python con `opencv-python` y `numpy`, y `ffmpeg`.
Trabaja en una carpeta temporal (por ejemplo `/tmp/manzoo-tv`, con `base.png` copiada dentro y una subcarpeta `frames/`):

```bash
python matte.py                                     # recorte de cabezas -> occluder.npy
node record.cjs <ruta-del-repo> <carpeta>/frames    # graba 13,5 s de la portada a 1600x800
python composite.py still                           # poster.png (primer fotograma, para revisar)
python composite.py video                           # master.mkv: bucle de 12 s (un ciclo completo de palabras)
ffmpeg -i master.mkv -c:v libx264 -preset slow -crf 23 -pix_fmt yuv420p -movflags +faststart compartir-tele.mp4
ffmpeg -i poster.png -c:v libwebp -quality 88 compartir-tele-pantalla.webp
```

Copia el `.mp4` a `public/videos/landing/` y el `.webp` a `public/images/landing/`, y sube el `?v=` de la dirección
del vídeo en `components/ui/landing-hero.tsx` para que el navegador no use el antiguo.
