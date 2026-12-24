import Link from "next/link";
import { siInstagram, siTiktok, siX, siYoutube } from "simple-icons";
import { FooterGate } from "@/components/layout/footer-gate";
import { FooterLight } from "@/components/layout/footer-light";
import { getSiteSocials, type SiteSocialKey } from "@/lib/site-links";

interface FooterLink {
  readonly label: string;
  readonly href: string;
  /** Enlace a otra web: se abre en pestaña nueva. */
  readonly isExternal?: boolean;
}

interface FooterGroup {
  readonly title: string;
  readonly links: readonly FooterLink[];
}

const GROUPS: readonly FooterGroup[] = [
  {
    title: "Explorar",
    links: [
      { label: "Inicio", href: "/inicio" },
      { label: "Películas", href: "/peliculas" },
      { label: "Cortos", href: "/cortos" },
      { label: "Buscador", href: "/buscador" },
    ],
  },
  {
    title: "Proyecto",
    links: [
      { label: "Sobre el proyecto", href: "https://generacionmaldita.com/sobre-el-proyecto/", isExternal: true },
      { label: "Mi lista", href: "/mi-espacio" },
    ],
  },
];

/** Enlaces legales: van en horizontal en la franja inferior. */
const LEGAL_LINKS: readonly FooterLink[] = [
  { label: "Términos de uso", href: "/terminos" },
  { label: "Política de privacidad", href: "/privacidad" },
];

const SOCIAL_ICON_PATHS: Record<SiteSocialKey, string> = {
  x: siX.path,
  instagram: siInstagram.path,
  tiktok: siTiktok.path,
  youtube: siYoutube.path,
};

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";
const LINK_BASE = `pointer-events-auto rounded-[0.1875rem] text-[#B4BDB6] transition-colors hover:text-white ${FOCUS}`;
const LINK_CLASS = `${LINK_BASE} text-[0.875rem]`;
const LEGAL_LINK_CLASS = `${LINK_BASE} flex min-h-11 items-center text-[0.75rem]`;

function SocialIcon({ path }: { path: string }) {
  return (
    <svg width={20} height={20} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d={path} />
    </svg>
  );
}

/**
 * Pie de página: marca y enlaces, y la franja legal al final. En la bienvenida (`withLight`) lleva detrás el fondo de
 * luz animado (`FooterLight`); dentro de la plataforma es la versión sobria, sin animación. Va al final de todas las secciones, en el flujo normal de la página.
 * Lleva su propia capa (`z-10`) y fondo sólido: Inicio y Buscador pintan un fondo fijo a pantalla completa (z-0) que,
 * sin esto, quedaría por encima. El contenido deja pasar el puntero salvo en los enlaces, para que el fondo de luz
 * reaccione al pasar el ratón.
 */
interface SiteFooterProps {
  /** Espacio extra bajo el pie (zona segura y barra inferior móvil). */
  readonly insetClassName?: string;
  /** Fondo de luz animado detrás del contenido. Solo en la bienvenida. */
  readonly withLight?: boolean;
}

export function SiteFooter({ insetClassName = "", withLight = false }: SiteFooterProps) {
  const socials = getSiteSocials();
  const year = new Date().getFullYear();

  return (
    <FooterGate>
      <footer data-site-footer className={`relative isolate z-10 overflow-hidden border-t border-white/10 bg-[#070709] ${insetClassName}`}>
        {withLight && (
          <>
            {/* La luz es más alta que el pie y se corta en el borde de abajo: se ve solo su mitad de arriba. */}
            <FooterLight className="h-[calc(100%+clamp(6.5rem,19vw,17rem)*0.94)]" />
            {/* Velo de lectura: oscurece arriba, donde van los textos, y deja la luz limpia en el centro. */}
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-[5] bg-[linear-gradient(180deg,rgba(7,7,9,0.82)_0%,rgba(7,7,9,0.35)_45%,rgba(7,7,9,0.2)_100%)]" />
          </>
        )}

        <div className="pointer-events-none relative px-4 pb-3 pt-14 sm:px-8 sm:pt-16 lg:px-16">
          <div className="flex flex-col gap-12 lg:flex-row lg:justify-between">
            <div className="max-w-[22rem]">
              <Link href="/inicio" aria-label="Manzoo, ir al inicio" className={`pointer-events-auto inline-block rounded-[0.1875rem] ${FOCUS} focus-visible:outline-offset-4`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/images/logo-manzoo.svg" alt="" width={65} height={48} loading="lazy" style={{ height: "3rem", width: "auto" }} />
              </Link>
              <p className="mt-4 text-[0.9375rem] leading-[1.6] text-[#D5DCD6]">
                Historias que no pasan por taquilla. Cine de autor a un click.
              </p>
              <p className="mt-2 text-[0.8125rem] leading-[1.6] text-[#9AA39C]">
                Un proyecto independiente inspirado en la comunidad de Generación Maldita.
              </p>
              <ul aria-label="Redes sociales" className="-ml-3 mt-5 flex items-center gap-1">
                {socials.map((social) => (
                  <li key={social.key}>
                    {social.href ? (
                      <a
                        href={social.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Manzoo en ${social.label} (se abre en una pestaña nueva)`}
                        className={`pointer-events-auto flex h-11 w-11 items-center justify-center rounded-full text-[#B4BDB6] transition-colors hover:text-white ${FOCUS}`}
                      >
                        <SocialIcon path={SOCIAL_ICON_PATHS[social.key]} />
                      </a>
                    ) : (
                      // Sin cuenta todavía: icono apagado, sin enlace y fuera del tabulador.
                      <span className="flex h-11 w-11 cursor-default items-center justify-center rounded-full text-[#B4BDB6] opacity-40">
                        <SocialIcon path={SOCIAL_ICON_PATHS[social.key]} />
                        <span className="sr-only">{social.label} (próximamente)</span>
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>

            <div className="grid grid-cols-2 gap-x-12 gap-y-8 lg:gap-x-20">
              {GROUPS.map((group) => (
                <nav key={group.title} aria-label={group.title}>
                  <h2 className="text-[0.75rem] font-bold uppercase tracking-wider text-[#E6ECE7]">{group.title}</h2>
                  <ul className="mt-4 flex flex-col gap-3">
                    {group.links.map((link) => (
                      <li key={link.href}>
                        {link.isExternal ? (
                          <a href={link.href} target="_blank" rel="noopener noreferrer" className={LINK_CLASS}>
                            {link.label}
                            <span className="sr-only"> (se abre en una pestaña nueva)</span>
                          </a>
                        ) : (
                          <Link href={link.href} className={LINK_CLASS}>
                            {link.label}
                          </Link>
                        )}
                      </li>
                    ))}
                  </ul>
                </nav>
              ))}
            </div>
          </div>

          <div className="mt-12 flex flex-wrap items-center justify-between gap-x-8 gap-y-1 sm:mt-14">
            <p className="text-[0.75rem] text-[#8E978F]">© {year} Manzoo</p>
            <nav aria-label="Legal">
              <ul className="flex flex-wrap items-center gap-x-5">
                {LEGAL_LINKS.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className={LEGAL_LINK_CLASS}>
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </div>
      </footer>
    </FooterGate>
  );
}
