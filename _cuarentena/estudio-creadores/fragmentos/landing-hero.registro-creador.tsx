// Fragmentos retirados de components/ui/landing-hero.tsx (bienvenida pública).
// - Vista "creator-register": tipo WelcomeView, título {title: "Únete como creador", subtitle: "Comparte tu obra con la comunidad."},
//   <CreatorRegisterCard onLogin={() => changeView("login")} /> y onCreatorRegister={() => changeView("creator-register")}
//   en <LoginCard> y <RegisterCard>.
// - Franja de la landing, antes de <LandingFaq />:

const bandCtaClass ="inline-flex min-h-12 w-fit items-center justify-center gap-3 rounded-[0.25rem] bg-white px-6 text-[0.9375rem] font-semibold text-gma-surface-2 transition-colors hover:bg-[#DBF7E9] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#58D99B] disabled:opacity-60";
  const creatorsBandImage = cortos[0]?.imageUrl ?? peliculas[1]?.imageUrl ?? peliculas[0]?.imageUrl;
        <LandingMessageBand
          title="Apoya a quien lo hace"
          description="Cada título es de un creador real que cuenta su visión a su manera. Si tienes cortos o películas propias, súbelos y deja que el público se tope con ellos."
          imageUrl={creatorsBandImage}
          cta={<button type="button" onClick={() => { changeView("creator-register"); }} className={bandCtaClass}>Regístrate como creador</button>}
        />
