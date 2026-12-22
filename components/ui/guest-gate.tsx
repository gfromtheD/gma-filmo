"use client";

import { useIsGuest } from "@/hooks/use-is-guest";
import { useRouter } from "next/navigation";

interface GuestGateProps {
  readonly children: React.ReactNode;
  readonly message?: string;
}

export function GuestGate({
  children,
  message = "Para acceder a esta sección, inicia sesión o regístrate.",
}: GuestGateProps) {
  const isGuest = useIsGuest();
  const router  = useRouter();

  if (!isGuest) return <>{children}</>;

  return (
    <div className="relative overflow-hidden rounded-[0.875rem]">
      <div aria-hidden="true" className="pointer-events-none select-none opacity-20 blur-[0.1875rem]">
        {children}
      </div>
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-5 bg-gma-bg/80 px-8 backdrop-blur-sm">
        <div className="text-center">
          <p className="mb-1.5 text-[1.125rem] font-extrabold text-white">Necesitas una cuenta</p>
          <p className="text-[0.875rem] text-[#C4C4C4]">{message}</p>
        </div>
        <button
          type="button"
          onClick={() => router.push("/")}
          className="rounded-[0.25rem] bg-[#22B16B] px-7 py-2.5 text-[0.875rem] font-bold text-[#031A0E] transition-colors hover:bg-[#2AC57A]"
        >
          Iniciar sesión o registrarse
        </button>
      </div>
    </div>
  );
}
