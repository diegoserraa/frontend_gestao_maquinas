import { useEffect, useState } from "react";
import { AlertTriangle } from "lucide-react";

import {
  SectionCard,
  ChartEmptyState,
  PeriodoFilter,
  toNumber,
  formatCurrency,
  formatCompactNumber,
  getDefaultPeriodo,
} from "../dashboardGestor/DashboardGestorParts";
import { MateriaisResumoConteudo } from "../dashboardGestor/MateriaisResumoConteudo";
import type { MateriaisGestor } from "../dashboardGestor/DashboardGestorTypes";

import { getRelatorioMateriais } from "./materiaisRelatorioService";

const MEDALHA = ["🥇", "🥈", "🥉"];

function RelatorioMateriaisSkeleton() {
  return (
    <div className="space-y-4">
      <style>
        {`
          @keyframes rm-shimmer { 100% { transform: translateX(100%); } }
          .rm-skeleton { position: relative; overflow: hidden; background: #e2e8f0; }
          .rm-skeleton::after {
            content: ""; position: absolute; inset: 0; transform: translateX(-100%);
            background: linear-gradient(90deg, transparent, rgba(255,255,255,0.7), transparent);
            animation: rm-shimmer 1.6s infinite;
          }
        `}
      </style>
      <div className="rm-skeleton h-56 rounded-2xl" />
      <div className="rm-skeleton h-48 rounded-2xl" />
    </div>
  );
}

export function RelatorioMateriais() {
  const [periodo, setPeriodo] = useState(getDefaultPeriodo());
  const [dados, setDados] = useState<MateriaisGestor | null>(null);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState(false);

  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    let ativo = true;
    setLoading(true);
    setErro(false);

    getRelatorioMateriais(periodo.dataInicio, periodo.dataFim)
      .then((r) => ativo && setDados(r))
      .catch(() => ativo && setErro(true))
      .finally(() => ativo && setLoading(false));

    return () => {
      ativo = false;
    };
  }, [periodo.dataInicio, periodo.dataFim, tentativa]);

  const maxMaquina = Math.max(...(dados?.porMaquina ?? []).map((m) => toNumber(m.total_gasto)), 1);
  const totalGasto = toNumber(dados?.resumo.total_gasto ?? 0);

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <PeriodoFilter dataInicio={periodo.dataInicio} dataFim={periodo.dataFim} onChange={setPeriodo} />
      </div>

      {erro && (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-sm">
          <div className="h-14 w-14 rounded-2xl bg-amber-50 text-amber-500 flex items-center justify-center">
            <AlertTriangle size={26} />
          </div>
          <div>
            <p className="font-medium text-slate-700">Não deu pra carregar o relatório agora</p>
            <p className="text-sm text-slate-400 mt-1">Verifique sua conexão e tente novamente</p>
          </div>
          <button
            onClick={() => setTentativa((t) => t + 1)}
            className="mt-1 flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700"
          >
            Tentar de novo
          </button>
        </div>
      )}

      {!erro && loading && <RelatorioMateriaisSkeleton />}

      {!erro && !loading && dados && (
        <>
          <SectionCard
            title="Resumo do período"
            subtitle="Total gasto, tendência e distribuição por categoria"
            className="border-t-4 border-t-violet-400"
          >
            <MateriaisResumoConteudo materiais={dados} />
          </SectionCard>

          <SectionCard
            title="Máquinas que mais consomem material"
            subtitle="Ranking por gasto no período"
            className="border-t-4 border-t-violet-400"
          >
            {dados.porMaquina.length === 0 ? (
              <ChartEmptyState />
            ) : (
              <div className="space-y-1.5">
                {dados.porMaquina.map((m, idx) => {
                  const valor = toNumber(m.total_gasto);
                  const pct = (valor / maxMaquina) * 100;
                  const pctDoTotal = totalGasto > 0 ? Math.round((valor / totalGasto) * 100) : 0;
                  return (
                    <div key={m.maquina_id} className="relative rounded-xl overflow-hidden group">
                      <div
                        className="absolute inset-y-0 left-0 bg-violet-50 transition-all duration-300 group-hover:bg-violet-100"
                        style={{ width: `${pct}%` }}
                      />
                      <div className="relative flex items-center justify-between gap-3 py-2.5 px-3 text-sm">
                        <span className="flex items-center gap-2.5 min-w-0">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-white text-xs font-bold text-slate-500 shadow-sm ring-1 ring-slate-100">
                            {MEDALHA[idx] ?? idx + 1}
                          </span>
                          <span className="text-slate-700 truncate font-medium">{m.maquina_nome}</span>
                        </span>
                        <span className="flex items-center gap-3 shrink-0">
                          <span className="hidden text-xs text-slate-400 tabular-nums sm:inline">
                            {formatCompactNumber(m.total_itens)} itens
                          </span>
                          <span className="text-[10px] text-slate-400 tabular-nums">{pctDoTotal}%</span>
                          <span className="font-semibold text-slate-800 tabular-nums w-20 text-right">
                            {formatCurrency(m.total_gasto)}
                          </span>
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </SectionCard>
        </>
      )}
    </div>
  );
}

export default RelatorioMateriais;
