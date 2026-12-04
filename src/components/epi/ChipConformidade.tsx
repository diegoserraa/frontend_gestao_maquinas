import { AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import type { StatusConformidade } from "@/modules/epi/epiTypes";

export const ROTULO_STATUS_CONFORMIDADE: Record<StatusConformidade, { label: string; className: string; icon: typeof CheckCircle2 }> = {
  ok: { label: "Em dia", className: "border-emerald-200 bg-emerald-50 text-emerald-700", icon: CheckCircle2 },
  vencido: { label: "Vencido", className: "border-red-200 bg-red-50 text-red-700", icon: XCircle },
  faltando: { label: "Faltando", className: "border-amber-200 bg-amber-50 text-amber-700", icon: AlertTriangle },
};

/** Chip de status de um item exigido pelo GHE — mesma aparência onde quer que
 * apareça (perfil do colaborador e relatório de Conformidade). */
export function ChipConformidade({ tipo_nome, status }: { tipo_nome: string; status: StatusConformidade }) {
  const info = ROTULO_STATUS_CONFORMIDADE[status];
  const Icone = info.icon;
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium", info.className)}>
      <Icone size={11} /> {tipo_nome} · {info.label}
    </span>
  );
}
