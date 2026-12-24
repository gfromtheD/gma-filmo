"use client";

import { useState } from "react";
import { DropdownMenu } from "radix-ui";
import { MoreHoriz } from "@/components/ui/icons";
import { reportComment } from "@/lib/comments/client";

type Status = "idle" | "busy" | "reported" | "failed";

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white rounded-sm";

/**
 * «⋯» de un comentario ajeno: cualquier persona con sesión puede denunciarlo. (Ocultarlo era cosa del creador de la obra,
 * hoy en cuarentena: ver _cuarentena/estudio-creadores.)
 * No sale en comentarios propios ni para invitados.
 */
export function CommentModerationMenu({ commentId, canReport }: {
  readonly commentId: number;
  readonly canReport: boolean;
}) {
  const [status, setStatus] = useState<Status>("idle");

  if (!canReport) return null;

  async function handleReport() {
    setStatus("busy");
    setStatus((await reportComment(commentId)) ? "reported" : "failed");
  }

  return (
    <span className="flex items-center gap-2">
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <button type="button" aria-label="Más acciones del comentario" className={`grid size-8 place-items-center text-[#BBBBBB] transition-colors hover:text-white ${FOCUS}`}>
            <MoreHoriz width={18} height={18} aria-hidden="true" />
          </button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content align="start" sideOffset={4} className="z-[210] min-w-[12.5rem] rounded-[0.5rem] bg-gma-border p-1.5 shadow-[0_1.125rem_3rem_rgba(0,0,0,0.7)] outline-none ring-1 ring-white/10">
            <DropdownMenu.Item onSelect={() => void handleReport()} className="flex min-h-10 cursor-pointer items-center rounded-[0.375rem] px-3 text-[0.875rem] font-medium text-white outline-none data-[highlighted]:bg-white/10">
              Denunciar
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
      <span role="status" aria-live="polite" className="text-[0.7812rem] text-[#9A9A9A]">
        {status === "reported" ? "Denuncia enviada" : status === "failed" ? "No se pudo completar. Inténtalo de nuevo." : ""}
      </span>
    </span>
  );
}
