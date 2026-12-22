import Link from "next/link";

export function NavbarBrand() {
  return (
    <Link href="/" className="flex shrink-0 items-center rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
      {/* Versión horizontal (figura + palabra) para que «manzoo» se lea en la barra: la palabra mide 14 px de alto en
          móvil y 16 px en escritorio, a la par de los enlaces de 16 px. La palabra ocupa el 62,5 % de abajo de la imagen
          (la figura sobresale por arriba); subirla un 18,75 % de su alto la centra en la misma línea que los enlaces.
          El logo apilado se queda para los sitios grandes. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/images/logo-manzoo-horizontal.svg" alt="Manzoo" width={129} height={26} className="h-[1.4rem] w-auto -translate-y-[18.75%] lg:h-[1.6rem]" />
    </Link>
  );
}
