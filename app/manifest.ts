import type { MetadataRoute } from "next";

import { APP_METADATA, APP_NAME } from "@/lib/constants/app";

/** Iconos de la silueta de Manzoo para instalar la web en el móvil. Los de la pestaña son `icon.svg` y `favicon.ico`. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: APP_NAME,
    short_name: APP_NAME,
    description: APP_METADATA.description,
    start_url: "/",
    display: "standalone",
    background_color: "#000000",
    theme_color: "#000000",
    icons: [
      { src: "/icons/manzoo/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/manzoo/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
