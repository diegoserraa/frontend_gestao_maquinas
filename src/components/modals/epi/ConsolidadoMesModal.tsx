import { useEffect, useMemo, useState } from "react";
import { Boxes, Download, FileBarChart, HardHat, Loader2, Users } from "lucide-react";

import { cn } from "@/lib/utils";
import { notify } from "@/lib/notify";
import { baixarArquivo } from "@/lib/baixarArquivo";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getEntregas } from "@/modules/epi/epiService";
import { gerarPdfFichaEpi } from "@/modules/epi/epiFichaPdf";
import type { EpiEntrega } from "@/modules/epi/epiTypes";

const NOMES_MES_LONGO = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];

function rotuloMes(mes: string): string {
  const [ano, mesStr] = mes.split("-");
  return `${NOMES_MES_LONGO[Number(mesStr) - 1] ?? mes} de ${ano}`;
}

/** Primeiro e último dia do mês "YYYY-MM", em YYYY-MM-DD — pro filtro de data
 * de getEntregas, que já é por intervalo. */
function intervaloDoMes(mes: string): { de: string; ate: string } {
  const [anoStr, mesStr] = mes.split("-");
  const ano = Number(anoStr);
  const mesNum = Number(mesStr);
  const ultimoDia = new Date(ano, mesNum, 0).getDate();
  return { de: `${mes}-01`, ate: `${mes}-${String(ultimoDia).padStart(2, "0")}` };
}

function formatarDataHora(iso: string): string {
  return new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

type Props = {
  /** "YYYY-MM" do mês clicado no gráfico — null fecha o modal */
  mes: string | null;
  onClose: () => void;
};

export function ConsolidadoMesModal({ mes, onClose }: Props) {
  const [carregando, setCarregando] = useState(false);
  const [entregas, setEntregas] = useState<EpiEntrega[]>([]);
  const [baixandoId, setBaixandoId] = useState<number | null>(null);

  useEffect(() => {
    if (!mes) return;
    setCarregando(true);
    const { de, ate } = intervaloDoMes(mes);
    getEntregas({ de, ate })
      .then(setEntregas)
      .catch((e) => notify.error(e instanceof Error ? e.message : "Erro ao carregar entregas do mês"))
      .finally(() => setCarregando(false));
  }, [mes]);

  const resumo = useMemo(() => {
    const colaboradores = new Set(entregas.map((e) => e.colaborador_id));
    let totalItens = 0;
    const porTipo = new Map<string, number>();

    for (const entrega of entregas) {
      for (const item of entrega.itens) {
        if (item.cancelada_em) continue;
        totalItens += item.quantidade;
        porTipo.set(item.tipo_nome, (porTipo.get(item.tipo_nome) ?? 0) + item.quantidade);
      }
    }

    const tipos = [...porTipo.entries()].sort((a, b) => b[1] - a[1]);
    const maiorTipo = tipos[0]?.[1] ?? 1;

    return { totalFichas: entregas.length, totalColaboradores: colaboradores.size, totalItens, tipos, maiorTipo };
  }, [entregas]);

  async function baixarFicha(entrega: EpiEntrega) {
    setBaixandoId(entrega.id);
    try {
      const pdf = await gerarPdfFichaEpi(entrega);
      baixarArquivo(pdf, `ficha-epi-${entrega.colaborador_nome.toLowerCase().replace(/\s+/g, "-")}-${entrega.id}.pdf`);
    } catch (e) {
      notify.error(e instanceof Error ? e.message : "Erro ao gerar PDF");
    } finally {
      setBaixandoId(null);
    }
  }

  return (
    <Dialog open={mes !== null} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="flex max-h-[85vh] w-[95vw] flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:w-full sm:max-w-lg">
        <DialogHeader className="shrink-0 border-b bg-gradient-to-b from-slate-50/80 to-white px-4 pb-4 pt-5 text-left sm:px-6 sm:pt-6">
          <div className="flex items-center gap-3 pr-8">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-sm shadow-blue-200">
              <FileBarChart size={20} />
            </span>
            <div className="min-w-0">
              <DialogTitle className="text-left text-lg font-semibold">{mes ? rotuloMes(mes) : ""}</DialogTitle>
              <DialogDescription className="text-left text-xs text-slate-500 sm:text-sm">Consolidado de entregas de EPI nesse mês</DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto bg-slate-50/40 px-4 py-4 sm:px-6">
          {carregando ? (
            <div className="flex items-center justify-center gap-2 py-16 text-slate-400">
              <Loader2 size={16} className="animate-spin" />
              <span className="text-sm">Carregando...</span>
            </div>
          ) : entregas.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white py-12 text-slate-400">
              <FileBarChart size={24} />
              <p className="text-sm">Nenhuma entrega registrada nesse mês.</p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-2.5">
                <div className="flex flex-col items-center gap-1 rounded-xl border border-slate-200 bg-white p-3 text-center shadow-sm">
                  <span className="flex size-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                    <FileBarChart size={15} />
                  </span>
                  <p className="text-lg font-bold text-slate-800">{resumo.totalFichas}</p>
                  <p className="text-[10px] leading-tight text-slate-500">ficha{resumo.totalFichas === 1 ? "" : "s"}</p>
                </div>
                <div className="flex flex-col items-center gap-1 rounded-xl border border-slate-200 bg-white p-3 text-center shadow-sm">
                  <span className="flex size-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                    <Users size={15} />
                  </span>
                  <p className="text-lg font-bold text-slate-800">{resumo.totalColaboradores}</p>
                  <p className="text-[10px] leading-tight text-slate-500">colaborador{resumo.totalColaboradores === 1 ? "" : "es"}</p>
                </div>
                <div className="flex flex-col items-center gap-1 rounded-xl border border-slate-200 bg-white p-3 text-center shadow-sm">
                  <span className="flex size-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                    <Boxes size={15} />
                  </span>
                  <p className="text-lg font-bold text-slate-800">{resumo.totalItens}</p>
                  <p className="text-[10px] leading-tight text-slate-500">item{resumo.totalItens === 1 ? "" : "s"} entregue{resumo.totalItens === 1 ? "" : "s"}</p>
                </div>
              </div>

              {resumo.tipos.length > 0 && (
                <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                  <p className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <HardHat size={13} /> Por tipo de EPI
                  </p>
                  <div className="space-y-2">
                    {resumo.tipos.map(([nome, qtd]) => (
                      <div key={nome}>
                        <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                          <span className="truncate font-medium text-slate-700">{nome}</span>
                          <span className="shrink-0 font-semibold text-slate-500">{qtd}</span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-blue-600 to-indigo-600"
                            style={{ width: `${(qtd / resumo.maiorTipo) * 100}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Fichas do mês</p>
                {entregas.map((entrega) => (
                  <div key={entrega.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-slate-800">{entrega.colaborador_nome}</p>
                      <p className="truncate text-[11px] text-slate-400">
                        {formatarDataHora(entrega.criado_em)} · {entrega.itens.filter((i) => !i.cancelada_em).length} item
                        {entrega.itens.filter((i) => !i.cancelada_em).length === 1 ? "" : "s"}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => baixarFicha(entrega)}
                      disabled={baixandoId === entrega.id}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-medium text-slate-500 hover:border-blue-300 hover:text-blue-600 disabled:opacity-50"
                    >
                      {baixandoId === entrega.id ? <Loader2 size={11} className="animate-spin" /> : <Download size={11} />}
                      Ficha (PDF)
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        <DialogFooter className={cn("shrink-0 border-t bg-white px-4 py-3 sm:px-6")}>
          <button
            type="button"
            onClick={onClose}
            className="h-10 w-full rounded-lg border border-slate-200 text-sm font-medium text-slate-600 hover:bg-slate-50 sm:h-9 sm:w-auto sm:px-4"
          >
            Fechar
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
