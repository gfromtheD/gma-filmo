"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, MotionConfig, useReducedMotion } from "motion/react";
import { ArrowRight } from "@/components/ui/icons";

import { TextRotate } from "@/components/ui/text-rotate";
import CylinderTunnelGallery from "@/components/ui/cylinder-tunnel-gallery";
import { LoginCard } from "@/components/ui/login-card";
import { RegisterCard } from "@/components/ui/register-card";
import { CreatorRegisterCard } from "@/components/ui/creator-register-card";
import { LandingPreviewRow } from "@/components/ui/landing-preview-row";
import { LandingMessageBand } from "@/components/ui/landing-message-band";
import { LandingStory } from "@/components/ui/landing-story";
import { LandingFaq } from "@/components/ui/landing-faq";
import { LoadingLabel } from "@/components/ui/loading-label";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteAurora } from "@/components/layout/site-aurora";
import { enterAsGuest } from "@/lib/auth/guest-access";
import type { MovieMedia } from "@/types/catalog";

type WelcomeView = "hero" | "login" | "register" | "creator-register";
type AuthView = Exclude<WelcomeView, "hero">;

/** Cada pantalla de acceso se anuncia con su propio título (ocupa el lugar del titular de la bienvenida). */
const AUTH_COPY: Record<AuthView, { readonly title: string; readonly subtitle: string }> = {
  login: { title: "Bienvenido de nuevo", subtitle: "Inicia sesión para seguir donde lo dejaste." },
  register: { title: "Bienvenido", subtitle: "Crea tu cuenta gratis y guarda tu lista." },
  "creator-register": { title: "Únete como creador", subtitle: "Comparte tu obra con la comunidad." },
};

/**
 * «Entrar a Manzoo» (el del giro y su eco al final de la página): una sola definición para que sean idénticos.
 * Alto 56/64 px, texto en negrita con el contenido centrado en flex y leading-none (sin interlineado que lo
 * descentre), y ancho mínimo fijo para que al cambiar a «Entrando» el botón no salte de tamaño.
 */
const ENTER_CTA_CLASS =
  "inline-flex h-14 min-w-[17.5rem] items-center justify-center gap-3 whitespace-nowrap rounded-[0.25rem] bg-white px-8 text-[1rem] font-bold leading-none tracking-[0.005em] text-gma-surface-2 transition-colors hover:bg-[#DBF7E9] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#58D99B] disabled:opacity-60 sm:h-16 sm:min-w-[19rem] sm:text-[1.0625rem]";

function EnterLabel({ loading }: { readonly loading: boolean }) {
  if (loading) return <LoadingLabel>Entrando</LoadingLabel>;
  return (
    <>
      <span>Entrar a Manzoo</span>
      <ArrowRight size={20} aria-hidden="true" className="shrink-0" />
    </>
  );
}

/** El «Ver gratis» del banner de largometrajes: más grande que el de las franjas, a juego con su titular. */
const bannerCtaClass = "inline-flex h-14 w-fit min-w-[12rem] items-center justify-center gap-3 rounded-[0.25rem] bg-white px-9 text-[1.0625rem] font-bold leading-none text-gma-surface-2 transition-colors hover:bg-[#DBF7E9] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#58D99B] disabled:opacity-60 sm:h-16 sm:text-[1.125rem]";

const bandCtaClass ="inline-flex min-h-12 w-fit items-center justify-center gap-3 rounded-[0.25rem] bg-white px-6 text-[0.9375rem] font-semibold text-gma-surface-2 transition-colors hover:bg-[#DBF7E9] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#58D99B] disabled:opacity-60";

interface LandingHeroProps {
  readonly peliculas: readonly MovieMedia[];
  readonly cortos: readonly MovieMedia[];
}

export function LandingHero({ peliculas, cortos }: LandingHeroProps) {
  const [view, setView] = useState<WelcomeView>("hero");
  const [guestLoading, setGuestLoading] = useState(false);
  const reducedMotion = useReducedMotion();
  const contentRef = useRef<HTMLDivElement>(null);
  const enterRef = useRef<HTMLButtonElement>(null);
  const hasNavigated = useRef(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.has("register")) setView("register");
    else if (params.has("login") || params.has("error")) setView("login");
  }, []);

  useEffect(() => {
    if (view === "hero") return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") changeView("hero"); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [view]);

  function focusCurrentView() {
    if (!hasNavigated.current) return;
    if (view === "hero") enterRef.current?.focus({ preventScroll: true });
    else contentRef.current?.querySelector<HTMLElement>("input, button")?.focus({ preventScroll: true });
  }

  function changeView(next: WelcomeView) {
    hasNavigated.current = true;
    setView(next);
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  const openLogin = () => changeView("login");

  // El único botón de invitado que queda (el «Entrar a Manzoo» del giro y su eco más abajo): entra directo,
  // sin pasar por ninguna pasarela intermedia.
  async function enterGuest() {
    setGuestLoading(true);
    try {
      await enterAsGuest("/inicio");
    } catch {
      setGuestLoading(false);
    }
  }

  // Portadas del túnel del giro (cortos y películas). Memorizadas: una lista nueva reconstruiría toda la escena.
  const tunnelImages = useMemo(
    () => [...cortos, ...peliculas].flatMap(item => item.imageUrl ? [{ src: item.imageUrl, alt: item.title }] : []),
    [cortos, peliculas],
  );

  // Cada franja con mensaje usa de fondo una imagen real del catálogo que ya se está enseñando en las filas.
  const filmBandImage = peliculas[0]?.imageUrl ?? cortos[0]?.imageUrl;
  // El banner de largometrajes va turnando las portadas de las tres primeras películas.
  const filmBannerImages = useMemo(
    () => peliculas.slice(0, 3).flatMap(item => item.imageUrl ? [item.imageUrl] : []),
    [peliculas],
  );
  const creatorsBandImage = cortos[0]?.imageUrl ?? peliculas[1]?.imageUrl ?? peliculas[0]?.imageUrl;

  return (
    <MotionConfig reducedMotion="user">
      <div className="text-white">
        <SiteAurora />
        {/* El giro: el texto vive en la boca del túnel de portadas. Al bajar, la cámara viaja por el túnel, gira hacia la
            pared y aterriza en la fila de cortos. Es una animación propia que dispara el primer scroll hacia abajo (no hace
            falta seguir bajando); volver arriba del todo la rebobina. Con una pantalla de acceso abierta no hay viaje. */}
        <section className="relative isolate w-full">
          <CylinderTunnelGallery images={tunnelImages} mode="trigger" paused={view !== "hero"} overlayScroll={view !== "hero"}>
            <header className="relative flex min-h-[4.25rem] items-center justify-between gap-4 px-6 pt-6 sm:px-10 sm:pt-8 lg:px-16">
              {/* El logo es también el camino de vuelta a la bienvenida cuando se está en una pantalla de acceso. */}
              <button type="button" onClick={() => changeView("hero")} disabled={view === "hero"} aria-label={view === "hero" ? "Manzoo" : "Volver a la bienvenida"}
                className="rounded-[0.25rem] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white disabled:cursor-default">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/images/logo-manzoo.svg" alt="" width={87} height={64} fetchPriority="high" className="h-14 w-auto sm:h-16" />
              </button>
              {view === "hero" && (
                <button type="button" onClick={openLogin}
                  className="inline-flex h-11 items-center justify-center whitespace-nowrap rounded-[0.25rem] bg-[#38915F] px-6 text-[0.9375rem] font-bold leading-none tracking-[0.01em] text-white transition-colors hover:bg-[#42A06C] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white sm:h-12 sm:px-7 sm:text-base">
                  Iniciar sesión
                </button>
              )}
            </header>

            <div ref={contentRef} className={`${view === "hero" ? "pointer-events-none" : ""} relative flex w-full flex-1 items-center justify-center px-6 py-12 sm:px-10 sm:py-16 lg:px-16`}>
              {/* initial={false}: la primera vista llega ya visible en el HTML del servidor. Sin esto el título salía con
                  opacity:0 y no aparecía hasta que React terminaba de hidratar toda la página (~2,7 s medidos); las
                  animaciones entre vistas (login, registro…) se mantienen. */}
              <AnimatePresence mode="wait" initial={false}>
                <motion.div key={view} className={view === "hero" ? "w-full max-w-4xl" : "w-full max-w-3xl text-center"}
                  initial={{ opacity: 0, y: reducedMotion ? 0 : 16, filter: reducedMotion ? "blur(0px)" : "blur(6px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  exit={{ opacity: 0, y: reducedMotion ? 0 : -12, filter: reducedMotion ? "blur(0px)" : "blur(6px)" }} transition={{ duration: reducedMotion ? 0 : 0.3, ease: [0.22, 1, 0.36, 1] }}
                  onAnimationComplete={focusCurrentView}>
                  {view === "hero" && <div className="text-center">
                    <h1 aria-label="Un lugar para descubrir, compartir, explorar y apoyar cine independiente." className="text-[clamp(2.45rem,min(7.5vw,9svh),6.5rem)] font-extrabold leading-[1.02] tracking-[-.045em]">
                      <span className="block">Un lugar para</span>
                      <span aria-hidden="true" className="mx-auto block h-[1.35em] text-[#38915F]">
                        <TextRotate texts={["descubrir", "compartir", "explorar", "apoyar"]}
                          rotationInterval={3000} auto={!reducedMotion}
                          mainClassName="h-full w-full flex-nowrap items-center justify-center overflow-hidden whitespace-nowrap"
                          splitLevelClassName="whitespace-nowrap"
                          staggerDuration={0.025} staggerFrom="last"
                          transition={{ type: "spring", damping: 30, stiffness: 400 }} />
                      </span>
                      <span className="block">cine independiente.</span>
                    </h1>
                    <p className="mx-auto mt-5 max-w-lg text-base leading-relaxed text-[#DEE3E0] sm:text-lg">
                      Historias que no pasan por taquilla. Cine de autor, gratis y a un clic.
                    </p>
                    <button ref={enterRef} type="button" onClick={() => void enterGuest()} disabled={guestLoading}
                      className={`pointer-events-auto mt-7 ${ENTER_CTA_CLASS}`}>
                      <EnterLabel loading={guestLoading} />
                    </button>
                    <p className="mt-4 text-sm text-[#C4C4C4]">Acceso gratuito, sin necesidad de registrarte.</p>
                  </div>}

                  {view !== "hero" && <div>
                    <h1 className="text-[clamp(2.5rem,7vw,4.5rem)] font-extrabold leading-[1.05] tracking-[-.04em]">{AUTH_COPY[view].title}</h1>
                    <p className="mx-auto mt-4 max-w-md text-base leading-relaxed text-[#DEE3E0] sm:text-lg">{AUTH_COPY[view].subtitle}</p>
                    <div className="mx-auto mt-9 w-full max-w-md">
                      {view === "login" && <LoginCard onRegister={() => changeView("register")} onCreatorRegister={() => changeView("creator-register")} />}
                      {view === "register" && <RegisterCard onLogin={() => changeView("login")} onCreatorRegister={() => changeView("creator-register")} />}
                      {view === "creator-register" && <CreatorRegisterCard onLogin={() => changeView("login")} />}
                    </div>
                  </div>}

                </motion.div>
              </AnimatePresence>
            </div>
          </CylinderTunnelGallery>
        </section>

        {/* Avance real del catálogo, franjas con mensaje y preguntas frecuentes: todo sigue aquí debajo pase lo que
            pase arriba (también con el panel de acceso abierto), como en las plataformas de streaming de referencia. */}
        {/* Lo primero tras el túnel: el banner de largometrajes de borde a borde, y debajo la fila de cortos. */}
        <LandingMessageBand
          variant="banner"
          title="Largometrajes independientes, sin publicidad"
          description="Películas completas de cine independiente, de principio a fin, sin anuncios de por medio."
          imageUrl={filmBandImage}
          imageUrls={filmBannerImages}
          cta={<button type="button" onClick={() => void enterGuest()} disabled={guestLoading} className={bannerCtaClass}>{guestLoading ? <LoadingLabel>Entrando</LoadingLabel> : "Ver gratis"}</button>}
        />

        {/* Dos fotos a pantalla completa unidas por un fundido oscuro, con las filas del catálogo entre ellas. */}
        <LandingStory
          scenes={[
            {
              // Prueba: la tele muestra Inicio de la plataforma, en foto fija. Para volver a la portada animada:
              // imageUrl "/images/landing/compartir-tele-pantalla.webp" y video { mp4: "/videos/landing/compartir-tele.mp4?v=4" }.
              imageUrl: "/images/landing/compartir-tele-inicio.webp?v=2",
              imageAlt: "Una pareja en el sofá viendo Manzoo en la televisión del salón",
              title: "Cine para compartir con los tuyos",
              description: "Una plataforma para disfrutar en compañía de lo mejor del cine indie, underground e independiente. Ponlo en la tele, apaga la luz y elegid juntos.",
              cta: <button type="button" onClick={() => void enterGuest()} disabled={guestLoading} className={bannerCtaClass}>{guestLoading ? <LoadingLabel>Entrando</LoadingLabel> : "Ver gratis"}</button>,
              side: "left",
              focus: "60% center",
              // En móvil la foto se recorta por los lados: se centra en la tele y el chico del mando.
              mobileFocus: "56% center",
            },
            {
              imageUrl: "/images/landing/donde-estes-tablet.webp",
              imageAlt: "Un chico en el tren explorando el catálogo de Manzoo en su tableta",
              title: "Descubre cine allí donde estés",
              description: "En el móvil, la tableta o el ordenador: Manzoo funciona en cualquier pantalla, así que tu próximo corto favorito viaja contigo.",
              cta: <button type="button" onClick={() => void enterGuest()} disabled={guestLoading} className={bannerCtaClass}>{guestLoading ? <LoadingLabel>Entrando</LoadingLabel> : "Empezar a ver"}</button>,
              side: "left",
              focus: "62% center",
            },
          ]}
        >
          <LandingPreviewRow
            name="Cortos"
            title="Descubre nuestros cortos"
            subtitle="Animación, ficción y experimentación de creadores reales."
            items={cortos}
            onRequestLogin={openLogin}
          />

          <LandingPreviewRow
            name="Películas"
            title="Películas para una noche entera"
            subtitle="Largometrajes independientes, de principio a fin."
            items={peliculas}
            onRequestLogin={openLogin}
          />
        </LandingStory>

        <LandingMessageBand
          title="Apoya a quien lo hace"
          description="Cada título es de un creador real que cuenta su visión a su manera. Si tienes cortos o películas propias, súbelos y deja que el público se tope con ellos."
          imageUrl={creatorsBandImage}
          cta={<button type="button" onClick={() => { changeView("creator-register"); }} className={bandCtaClass}>Regístrate como creador</button>}
        />

        <LandingFaq />

        <section className="px-6 py-16 text-center sm:px-10 sm:py-20 lg:px-16">
          <h2 className="text-[clamp(1.75rem,4vw,2.75rem)] font-extrabold tracking-[-.03em] text-white">¿List@ para entrar?</h2>
          <p className="mx-auto mt-3 max-w-md text-[0.9375rem] text-[#C4C4C4]">Acceso gratuito, sin necesidad de registrarte.</p>
          <button type="button" onClick={() => void enterGuest()} disabled={guestLoading}
            className={`mx-auto mt-7 ${ENTER_CTA_CLASS}`}>
            <EnterLabel loading={guestLoading} />
          </button>
        </section>

        <SiteFooter insetClassName="" withLight />
      </div>
    </MotionConfig>
  );
}
