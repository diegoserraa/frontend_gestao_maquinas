import { useNavigate } from "react-router-dom";
import { Wrench, ShieldCheck, ChevronRight, Receipt } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { formatCurrency } from "./DashboardGestorParts";
import type { CustoOSItem } from "./DashboardGestorTypes";

type Props = {
  aberto: boolean;
  onClose: () => void;
  itens: CustoOSItem[];
};

function formatarData(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("pt-BR");
}

export function TopOSModal({ aberto, onClose, itens }: Props) {
  const navigate = useNavigate();

  return (
    <Dialog open={aberto} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="flex max-h-[85vh] w-[96vw] flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-2xl">
        <DialogHeader className="shrink-0 border-b px-4 pb-4 pt-5 text-left sm:px-6 sm:pt-6">
          <DialogTitle className="flex items-center gap-2 text-left text-lg font-semibold">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-100 text-indigo-600">
              <Receipt size={16} />
            </span>
            O.S. que mais custaram
          </DialogTitle>
          <DialogDescription className="text-left text-sm text-slate-500">
            As 10 ordens de serviço com maior gasto (material + terceirizado) no período selecionado
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto bg-slate-50/60 p-4 sm:p-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-2 shadow-sm sm:p-3">
            {itens.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-400">Nenhuma O.S. com gasto registrado no período.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {itens.map((item) => {
                  const Icone = item.tipo_manutencao === "PREVENTIVA" ? ShieldCheck : Wrench;
                  const corIcone = item.tipo_manutencao === "PREVENTIVA" ? "text-violet-500" : "text-rose-500";
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => navigate(`/ordens-servico/${item.id}`)}
                      className="group flex w-full cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2.5 text-left transition hover:bg-slate-50"
                    >
                      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-50 ${corIcone}`}>
                        <Icone size={14} />
                      </span>

                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5">
                          <span className="truncate text-sm font-semibold text-slate-700">{item.maquina_nome}</span>
                          <span className="text-[10px] text-slate-400">#{item.id}</span>
                        </span>
                        <span className="block truncate text-xs text-slate-400">
                          {item.descricao || "Sem descrição"} · {formatarData(item.data_resolucao)}
                        </span>
                      </span>

                      <span className="shrink-0 text-right">
                        <span className="block text-sm font-bold text-slate-800 tabular-nums">{formatCurrency(item.total)}</span>
                        <span className="block text-[10px] text-slate-400 tabular-nums">
                          {formatCurrency(item.material)} mat · {formatCurrency(item.terceirizado)} terc
                        </span>
                      </span>

                      <ChevronRight size={14} className="shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-slate-500" />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default TopOSModal;
