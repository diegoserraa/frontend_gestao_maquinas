import { Activity, ClipboardCheck, HardHat, Wrench, type LucideIcon } from "lucide-react";

/** Mesmas chaves dos módulos opcionais do backend (ver MODULOS_OPCIONAIS). */
export type ModuloDashboard = "os" | "monitoramento" | "inspecao" | "epi";

export const CATALOGO_WIDGETS_DASHBOARD: {
  modulo: ModuloDashboard;
  titulo: string;
  descricao: string;
  icon: LucideIcon;
}[] = [
  {
    modulo: "os",
    titulo: "Manutenção",
    descricao: "Ordens de serviço, preventivas vencidas e máquinas paradas.",
    icon: Wrench,
  },
  {
    modulo: "monitoramento",
    titulo: "Monitoramento",
    descricao: "Alertas abertos agora e máquinas fora da faixa configurada.",
    icon: Activity,
  },
  {
    modulo: "inspecao",
    titulo: "Inspeção",
    descricao: "Inspeções atrasadas ou vencendo nos próximos dias.",
    icon: ClipboardCheck,
  },
  {
    modulo: "epi",
    titulo: "EPI",
    descricao: "Conformidade de entrega, CA vencendo e estoque baixo.",
    icon: HardHat,
  },
];

/** Mantém a ordem fixa do catálogo acima, independente da ordem salva. */
export function ordenarPorCatalogo(modulos: readonly string[]): ModuloDashboard[] {
  const conjunto = new Set(modulos);
  return CATALOGO_WIDGETS_DASHBOARD.map((w) => w.modulo).filter((m) => conjunto.has(m));
}
