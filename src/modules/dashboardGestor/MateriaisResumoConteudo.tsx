import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { Receipt, Wrench, Tag, Factory, TrendingUp, TrendingDown, Minus } from "lucide-react";

import {
  ChartEmptyState,
  CHART_COLORS,
  LinhaRanking,
  toNumber,
  formatCurrency,
  formatCompactNumber,
  formatMesCurto,
  calcularTendenciaCustos,
} from "./DashboardGestorParts";

import type { MateriaisGestor, MateriaisPorMaquina } from "./DashboardGestorTypes";

function chartScrollWidth(pontos: number, larguraPonto: number, minimo: number): number {
  return Math.max(minimo, pontos * larguraPonto);
}

type Props = {
  materiais: Omit<MateriaisGestor, "porMaquina">;
  /** opcional — quando presente, mostra "Gasto por máquina" ao lado de
   * "Gasto por categoria" (usado na visão geral da empresa; a visão de uma
   * máquina só não faz sentido ranquear 1 item). */
  maquinas?: MateriaisPorMaquina[];
};

/**
 * Conteúdo (sem o card/moldura ao redor) do resumo de materiais — mesmo
 * bloco usado no widget do dashboard (desktop e mobile) e no relatório
 * completo, pra manter os três lugares sempre visualmente idênticos.
 */
export function MateriaisResumoConteudo({ materiais, maquinas }: Props) {
  const evolucaoData = materiais.evolucaoMensal.map((p) => ({
    label: formatMesCurto(p.mes),
    total: toNumber(p.total_gasto),
  }));
  const larguraGrafico = chartScrollWidth(evolucaoData.length, 64, 300);
  const tendencia = calcularTendenciaCustos(evolucaoData);
  const IconeTendencia = tendencia?.direcao === "alta" ? TrendingUp : tendencia?.direcao === "baixa" ? TrendingDown : Minus;
  const totalGasto = toNumber(materiais.resumo.total_gasto);
  const categoriaMaisPesada = materiais.porCategoria[0];
  const temMaquinas = !!maquinas && maquinas.length > 0;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="mb-4 shrink-0">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="text-[11px] font-medium uppercase tracking-wide text-slate-400">Total no período</span>
          {tendencia && (
            <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${tendencia.classe}`}>
              <IconeTendencia size={11} />
              {tendencia.texto}
            </span>
          )}
        </div>

        <p className="bg-gradient-to-br from-violet-600 to-indigo-600 bg-clip-text text-3xl font-bold leading-tight text-transparent sm:text-4xl">
          {formatCurrency(materiais.resumo.total_gasto)}
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-50 py-1 pl-1.5 pr-3 text-slate-600">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-violet-100 text-violet-600">
              <Receipt size={11} />
            </span>
            Itens lançados <span className="font-semibold text-slate-800">{formatCompactNumber(materiais.resumo.total_itens)}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-50 py-1 pl-1.5 pr-3 text-slate-600">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-violet-100 text-violet-600">
              <Wrench size={11} />
            </span>
            O.S. com materiais <span className="font-semibold text-slate-800">{formatCompactNumber(materiais.resumo.total_os)}</span>
          </span>
          {categoriaMaisPesada && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-50 py-1 pl-1.5 pr-3 text-slate-600">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-violet-100 text-violet-600">
                <Tag size={11} />
              </span>
              Categoria que mais pesa{" "}
              <span className="font-semibold text-slate-800 capitalize">{categoriaMaisPesada.categoria}</span>
            </span>
          )}
        </div>
      </div>

      <div className="shrink-0 border-t border-slate-100 pt-4" />

      <div className="min-w-0 shrink-0">
        <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wide mb-1.5">Evolução mensal</p>
        {evolucaoData.length === 0 ? (
          <ChartEmptyState />
        ) : (
          <div className="chart-scroll overflow-x-auto -mx-1 px-1">
            <div style={{ minWidth: larguraGrafico }}>
              <ResponsiveContainer width="100%" height={130}>
                <BarChart data={evolucaoData} margin={{ top: 5, right: 10, left: -10, bottom: 0 }} accessibilityLayer={false}>
                  <defs>
                    <linearGradient id="gradienteMateriais" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={CHART_COLORS.violeta} stopOpacity={1} />
                      <stop offset="100%" stopColor={CHART_COLORS.violeta} stopOpacity={0.55} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: "#94a3b8" }} axisLine={false} tickLine={false} tickFormatter={(v) => `R$${v}`} width={40} />
                  <Tooltip
                    formatter={(value) => formatCurrency(Number(value))}
                    contentStyle={{ borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 13 }}
                    cursor={{ fill: "#f8fafc" }}
                  />
                  <Bar dataKey="total" name="Gasto" fill="url(#gradienteMateriais)" radius={[4, 4, 0, 0]} barSize={26} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </div>

      {(materiais.porCategoria.length > 0 || temMaquinas) && (
        <div className={`mt-4 grid min-h-0 flex-1 grid-cols-1 gap-4 ${temMaquinas ? "lg:grid-cols-2" : ""}`}>
          {materiais.porCategoria.length > 0 && (
            <div className="flex min-h-0 min-w-0 flex-col rounded-xl border border-slate-100 bg-slate-50/50 p-3">
              <p className="shrink-0 text-[11px] font-medium text-slate-400 uppercase tracking-wide mb-1.5 flex items-center gap-1">
                <Tag size={11} /> Gasto por categoria
              </p>
              <div className="min-h-[90px] flex-1 divide-y divide-slate-100 overflow-y-auto pr-1">
                {materiais.porCategoria.map((c) => (
                  <LinhaRanking
                    key={c.categoria}
                    label={c.categoria}
                    valor={toNumber(c.total_gasto)}
                    pctDoTotal={totalGasto > 0 ? Math.round((toNumber(c.total_gasto) / totalGasto) * 100) : 0}
                  />
                ))}
              </div>
            </div>
          )}

          {temMaquinas && (
            <div className="flex min-h-0 min-w-0 flex-col rounded-xl border border-slate-100 bg-slate-50/50 p-3">
              <p className="shrink-0 text-[11px] font-medium text-slate-400 uppercase tracking-wide mb-1.5 flex items-center gap-1">
                <Factory size={11} /> Gasto por máquina
              </p>
              <div className="min-h-[90px] flex-1 divide-y divide-slate-100 overflow-y-auto pr-1">
                {maquinas!.map((m) => (
                  <LinhaRanking
                    key={m.maquina_id}
                    label={m.maquina_nome}
                    valor={toNumber(m.total_gasto)}
                    pctDoTotal={totalGasto > 0 ? Math.round((toNumber(m.total_gasto) / totalGasto) * 100) : 0}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default MateriaisResumoConteudo;
