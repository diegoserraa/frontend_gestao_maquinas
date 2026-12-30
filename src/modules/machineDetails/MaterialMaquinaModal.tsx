import { useEffect, useState } from "react";
import { AlertTriangle, Loader2, Package } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { PeriodoFilter, getDefaultPeriodo } from "@/modules/dashboardGestor/DashboardGestorParts";
import { MateriaisResumoConteudo } from "@/modules/dashboardGestor/MateriaisResumoConteudo";
import { getMateriaisResumoPorMaquina, type MateriaisResumoMaquina } from "./machineDetailsService";

type Props = {
  aberto: boolean;
  onClose: () => void;
  maquinaId: number;
  maquinaNome: string;
};

function inicioDoMesAtual(): string {
  const hoje = new Date();
  return new Date(hoje.getFullYear(), hoje.getMonth(), 1).toISOString().slice(0, 10);
}

/** Consolidado de materiais gastos numa máquina só — aberto a partir do
 * KPI "Material (mês)" na tela de detalhes da máquina. Reaproveita o mesmo
 * bloco visual (MateriaisResumoConteudo) do dashboard e do relatório, só
 * que com período padrão = mês atual, não os últimos 30 dias. */
export function MaterialMaquinaModal({ aberto, onClose, maquinaId, maquinaNome }: Props) {
  const [periodo, setPeriodo] = useState(() => ({ dataInicio: inicioDoMesAtual(), dataFim: getDefaultPeriodo().dataFim }));
  const [dados, setDados] = useState<MateriaisResumoMaquina | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState(false);

  useEffect(() => {
    if (!aberto) return;

    let ativo = true;
    setCarregando(true);
    setErro(false);

    getMateriaisResumoPorMaquina(maquinaId, periodo.dataInicio, periodo.dataFim)
      .then((r) => ativo && setDados(r))
      .catch(() => ativo && setErro(true))
      .finally(() => ativo && setCarregando(false));

    return () => {
      ativo = false;
    };
  }, [aberto, maquinaId, periodo.dataInicio, periodo.dataFim]);

  return (
    <Dialog open={aberto} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="flex max-h-[85vh] w-[96vw] flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-2xl">
        <DialogHeader className="shrink-0 border-b px-4 pb-4 pt-5 text-left sm:px-6 sm:pt-6">
          <DialogTitle className="flex items-center gap-2 text-left text-lg font-semibold">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-100 text-violet-600">
              <Package size={16} />
            </span>
            Materiais — {maquinaNome}
          </DialogTitle>
          <DialogDescription className="text-left text-sm text-slate-500">
            Consolidado de peças e insumos lançados nas O.S. dessa máquina
          </DialogDescription>
        </DialogHeader>

        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-slate-50/60 p-4 sm:p-6">
          <div className="mb-4 shrink-0">
            <PeriodoFilter dataInicio={periodo.dataInicio} dataFim={periodo.dataFim} onChange={setPeriodo} />
          </div>

          {carregando && (
            <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-400" aria-busy="true">
              <Loader2 size={16} className="animate-spin" /> Carregando...
            </div>
          )}

          {!carregando && erro && (
            <div className="flex flex-col items-center gap-2 py-16 text-center">
              <span className="flex size-10 items-center justify-center rounded-full bg-amber-50 text-amber-500">
                <AlertTriangle size={18} aria-hidden="true" />
              </span>
              <p className="text-sm text-slate-500">Não foi possível carregar os materiais dessa máquina.</p>
            </div>
          )}

          {!carregando && !erro && dados && (
            <div className="flex min-h-0 flex-1 flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
              <MateriaisResumoConteudo materiais={dados} />
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default MaterialMaquinaModal;
