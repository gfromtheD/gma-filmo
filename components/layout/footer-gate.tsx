"use client";

import type { ReactNode } from "react";
import { useFooterHiddenStore } from "@/store/use-footer-hidden-store";

/** Quita el pie cuando una pantalla lo pide (por ejemplo, mientras se rellena la pasarela de subida). */
export function FooterGate({ children }: { readonly children: ReactNode }) {
  const isHidden = useFooterHiddenStore((state) => state.isHidden);
  return isHidden ? null : <>{children}</>;
}
