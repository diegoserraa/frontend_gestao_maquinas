import { Package, Factory } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { MateriaisResumoConteudo } from "./MateriaisResumoConteudo";
import { toNumber, formatCurrency, formatCompactNumber } from "./DashboardGestorParts";
import type { MateriaisGestor } from "./DashboardGestorTypes";

const MEDALHA = ["🥇", "🥈", "🥉"];

type Props = {
  aberto: boolean;
  onClose: () => void;
  materiais: MateriaisGestor | null;
};

export function MateriaisDetalheModal({ aberto, onClose, materiais }: Props) {
  const porMaquina = materiais?.porMaquina ?? [];
  const totalGasto = toNumber(materiais?.resumo.total_gasto ?? 0);
  const maxMaquina = Math.max(...porMaquina.map((m) => toNumber(m.total_gasto)), 1);

  return (
    <Dialog open={aberto} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="flex max-h-[85vh] w-[96vw] flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-2xl">
        <DialogHeader className="shrink-0 border-b px-4 pb-4 pt-5 text-left sm:px-6 sm:pt-6">
          <DialogTitle className="flex items-center gap-2 text-left text-lg font-semibold">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-100 text-violet-600">
              <Package size={16} />
            </span>
            Materiais Utilizados
          </DialogTitle>
          <DialogDescription className="text-left text-sm text-slate-500">
            Detalhamento de peças e insumos lançados nas O.S. no período selecionado
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto bg-slate-50/60 p-4 sm:p-6 space-y-4">
          {materiais && (
            <>
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                <MateriaisResumoConteudo materiais={materiais} />
              </div>

              {porMaquina.length > 0 && (
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                  <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wide mb-2 flex items-center gap-1">
                    <Factory size={11} /> Gasto por máquina
                  </p>
                  <div className="space-y-1 max-h-[220px] overflow-y-auto pr-1">
                    {porMaquina.map((m, idx) => {
                      const valor = toNumber(m.total_gasto);
                      const pct = (valor / maxMaquina) * 100;
                      const pctDoTotal = totalGasto > 0 ? Math.round((valor / totalGasto) * 100) : 0;
                      return (
                        <div key={m.maquina_id} className="relative rounded-lg overflow-hidden group">
                          <div
                            className="absolute inset-y-0 left-0 bg-violet-50 transition-all duration-300 group-hover:bg-violet-100"
                            style={{ width: `${pct}%` }}
                          />
                          <div className="relative flex items-center justify-between gap-2 py-1.5 px-2 text-sm">
                            <span className="flex items-center gap-2 min-w-0">
                              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-white text-[11px] font-bold text-slate-500 shadow-sm ring-1 ring-slate-100">
                                {MEDALHA[idx] ?? idx + 1}
                              </span>
                              <span className="text-slate-700 truncate">{m.maquina_nome}</span>
                            </span>
                            <span className="flex items-center gap-1.5 shrink-0">
                              <span className="hidden text-[10px] text-slate-400 tabular-nums sm:inline">
                                {formatCompactNumber(m.total_itens)} itens
                              </span>
                              <span className="text-[10px] text-slate-400 tabular-nums">{pctDoTotal}%</span>
                              <span className="font-semibold text-slate-800 tabular-nums">{formatCurrency(m.total_gasto)}</span>
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default MateriaisDetalheModal;
