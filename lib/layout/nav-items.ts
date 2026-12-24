/**
 * Secciones de texto de la cabecera de escritorio. «Mi Espacio» no está aquí: se abre desde el icono de guardados, junto
 * a la foto de perfil. («Mi Estudio», de los creadores, está en cuarentena: ver _cuarentena/estudio-creadores.)
 */
export interface NavItem {
  readonly id: string;
  readonly label: string;
  readonly href: string;
  readonly match: string;
}

const BASE_ITEMS: readonly NavItem[] = [
  { id: "home", label: "Home", href: "/inicio", match: "/inicio" },
  { id: "movies", label: "Películas", href: "/peliculas", match: "/peliculas" },
  { id: "cortos", label: "Cortos", href: "/cortos", match: "/cortos" },
];

export function getNavItems(): readonly NavItem[] {
  return BASE_ITEMS;
}
