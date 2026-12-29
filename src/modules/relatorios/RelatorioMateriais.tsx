import { useEffect, useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { AlertTriangle, Loader2, Package, Receipt, Tag, Wrench } from "lucide-react";

import {
  KpiCard,
  SectionCard,
  ChartEmptyState,
  PeriodoFilter,
  CHART_COLORS,
  toNumber,
  formatCurrency,
  formatCompactNumber,
  formatMesCurto,
  getDefaultPeriodo,
} from "../dashboardGestor/DashboardGestorParts";

import { getRelatorioMateriais, type RelatorioMateriais as RelatorioMateriaisData } from "./materiaisRelatorioService";

function chartScrollWidth(pontos: number, larguraPonto: number, minimo: number): number {
  return Math.max(minimo, pontos * larguraPonto);
}

export function RelatorioMateriais() {
  const [periodo, setPeriodo] = useState(getDefaultPeriodo());
  const [dados, setDados] = useState<RelatorioMateriaisData | null>(null);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState(false);

  useEffect(() => {
    let ativo = true;
    setLoading(true);
    setErro(false);

    getRelatorioMateriais(periodo.dataInicio, periodo.dataFim)
      .then((r) => {
        if (ativo) setDados(r);
      })
      .catch(() => {
        if (ativo) setErro(true);
      })
      .finally(() => {
        if (ativo) setLoading(false);
      });

    return () => {
      ativo = false;
    };
  }, [periodo.dataInicio, periodo.dataFim]);

  const evolucaoData = (dados?.evolucaoMensal ?? []).map((p) => ({
    label: formatMesCurto(p.mes),
    total: toNumber(p.total_gasto),
  }));
  const evolucaoWidth = chartScrollWidth(evolucaoData.length, 70, 320);
  const maxCategoria = Math.max(...(dados?.porCategoria ?? []).map((c) => toNumber(c.total_gasto)), 1);
  const maxMaquina = Math.max(...(dados?.porMaquina ?? []).map((m) => toNumber(m.total_gasto)), 1);
  const categoriaMaisCara = dados?.porCategoria?.[0];

  return (
    <div className="space-y-4">
      <PeriodoFilter dataInicio={periodo.dataInicio} dataFim={periodo.dataFim} onChange={setPeriodo} />

      {erro && (
        <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
          <AlertTriangle className="text-rose-500" size={28} />
          <p className="text-sm text-slate-600">Não foi possível carregar o relatório de materiais.</p>
        </div>
      )}

      {!erro && loading && (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white p-10 text-slate-400">
          <Loader2 size={16} className="animate-spin" />
          <span className="text-sm">Carregando...</span>
        </div>
      )}

      {!erro && !loading && dados && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <KpiCard
              label="Total gasto no período"
              value={formatCurrency(dados.resumo.total_gasto)}
              icon={<Receipt size={18} />}
              accent="violet"
            />
            <KpiCard
              label="Itens lançados"
              value={formatCompactNumber(dados.resumo.total_itens)}
              icon={<Package size={18} />}
              accent="violet"
            />
            <KpiCard
              label="O.S. com materiais"
              value={formatCompactNumber(dados.resumo.total_os)}
              icon={<Wrench size={18} />}
              accent="violet"
            />
            <KpiCard
              label="Categoria que mais pesa"
              value={categoriaMaisCara ? categoriaMaisCara.categoria : "—"}
              icon={<Tag size={18} />}
              accent="violet"
            />
          </div>

          <SectionCard
            title="Evolução mensal do gasto"
            subtitle="Soma dos materiais lançados em O.S., por mês"
            className="border-t-4 border-t-violet-400"
          >
            {evolucaoData.length === 0 ? (
              <ChartEmptyState />
            ) : (
              <div className="chart-scroll overflow-x-auto -mx-1 px-1">
                <div style={{ minWidth: evolucaoWidth }}>
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={evolucaoData} margin={{ top: 5, right: 10, left: -10, bottom: 0 }} accessibilityLayer={false}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 10, fill: "#94a3b8" }} axisLine={false} tickLine={false} tickFormatter={(v) => `R$${v}`} />
                      <Tooltip
                        formatter={(value) => formatCurrency(Number(value))}
                        contentStyle={{ borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 13 }}
                        cursor={{ fill: "#f8fafc" }}
                      />
                      <Bar dataKey="total" name="Gasto" fill={CHART_COLORS.violeta} radius={[4, 4, 0, 0]} barSize={28} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </SectionCard>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <SectionCard title="Gasto por categoria" subtitle="Top 10 no período" className="border-t-4 border-t-violet-400">
              {dados.porCategoria.length === 0 ? (
                <ChartEmptyState />
              ) : (
                <div className="space-y-1.5">
                  {dados.porCategoria.map((c) => {
                    const pct = (toNumber(c.total_gasto) / maxCategoria) * 100;
                    return (
                      <div key={c.categoria} className="relative rounded-lg overflow-hidden group">
                        <div
                          className="absolute inset-y-0 left-0 bg-violet-50 transition-all duration-300 group-hover:bg-violet-100"
                          style={{ width: `${pct}%` }}
                        />
                        <div className="relative flex items-center justify-between gap-3 py-2 px-2.5 text-sm">
                          <span className="text-slate-700 truncate capitalize">{c.categoria}</span>
                          <span className="flex items-center gap-2 shrink-0">
                            <span className="text-xs text-slate-400 tabular-nums">{formatCompactNumber(c.total_itens)} itens</span>
                            <span className="font-semibold text-slate-800 tabular-nums">{formatCurrency(c.total_gasto)}</span>
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </SectionCard>

            <SectionCard title="Máquinas que mais consomem material" subtitle="Top 10 no período" className="border-t-4 border-t-violet-400">
              {dados.porMaquina.length === 0 ? (
                <ChartEmptyState />
              ) : (
                <div className="space-y-1.5">
                  {dados.porMaquina.map((m) => {
                    const pct = (toNumber(m.total_gasto) / maxMaquina) * 100;
                    return (
                      <div key={m.maquina_id} className="relative rounded-lg overflow-hidden group">
                        <div
                          className="absolute inset-y-0 left-0 bg-violet-50 transition-all duration-300 group-hover:bg-violet-100"
                          style={{ width: `${pct}%` }}
                        />
                        <div className="relative flex items-center justify-between gap-3 py-2 px-2.5 text-sm">
                          <span className="text-slate-700 truncate">{m.maquina_nome}</span>
                          <span className="flex items-center gap-2 shrink-0">
                            <span className="text-xs text-slate-400 tabular-nums">{formatCompactNumber(m.total_itens)} itens</span>
                            <span className="font-semibold text-slate-800 tabular-nums">{formatCurrency(m.total_gasto)}</span>
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </SectionCard>
          </div>
        </>
      )}
    </div>
  );
}

export default RelatorioMateriais;
