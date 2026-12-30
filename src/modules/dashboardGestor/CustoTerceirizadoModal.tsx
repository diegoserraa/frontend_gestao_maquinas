import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { HardHat, TrendingUp, TrendingDown, Minus } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import {
  ChartEmptyState,
  LinhaRanking,
  toNumber,
  formatCurrency,
  formatMesCurto,
  calcularTendenciaCustos,
} from "./DashboardGestorParts";
import type { CustosGestor } from "./DashboardGestorTypes";

function chartScrollWidth(pontos: number, larguraPonto: number, minimo: number): number {
  return Math.max(minimo, pontos * larguraPonto);
}

type Props = {
  aberto: boolean;
  onClose: () => void;
  custos: CustosGestor | null;
};

export function CustoTerceirizadoModal({ aberto, onClose, custos }: Props) {
  const evolucaoData = (custos?.evolucao ?? []).map((p) => ({
    label: formatMesCurto(p.mes),
    total: toNumber(p.terceirizado),
  }));
  const larguraGrafico = chartScrollWidth(evolucaoData.length, 64, 300);
  const tendencia = calcularTendenciaCustos(evolucaoData);
  const IconeTendencia = tendencia?.direcao === "alta" ? TrendingUp : tendencia?.direcao === "baixa" ? TrendingDown : Minus;

  const totalTerceirizado = toNumber(custos?.resumo.terceirizado ?? 0);
  const maquinas = [...(custos?.maquinas ?? [])]
    .filter((m) => toNumber(m.terceirizado) > 0)
    .sort((a, b) => toNumber(b.terceirizado) - toNumber(a.terceirizado));

  return (
    <Dialog open={aberto} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="flex max-h-[85vh] w-[96vw] flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-2xl">
        <DialogHeader className="shrink-0 border-b px-4 pb-4 pt-5 text-left sm:px-6 sm:pt-6">
          <DialogTitle className="flex items-center gap-2 text-left text-lg font-semibold">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-100 text-sky-600">
              <HardHat size={16} />
            </span>
            Terceirizado
          </DialogTitle>
          <DialogDescription className="text-left text-sm text-slate-500">
            Gasto com manutenção terceirizada no período selecionado
          </DialogDescription>
        </DialogHeader>

        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-slate-50/60 p-4 sm:p-6">
          {custos && (
            <div className="flex min-h-0 flex-1 flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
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
                <p className="bg-gradient-to-br from-sky-600 to-cyan-600 bg-clip-text text-3xl font-bold leading-tight text-transparent sm:text-4xl">
                  {formatCurrency(custos.resumo.terceirizado)}
                </p>
              </div>

              <div className="shrink-0 border-t border-slate-100 pt-4" />

              <div className="min-w-0 shrink-0">
                <p className="text-[11px] font-medium text-slate-400 uppercase tracking-wide mb-1.5">Evolução mensal</p>
                {evolucaoData.length === 0 ? (
                  <ChartEmptyState />
                ) : (
                  <div className="chart-scroll overflow-x-auto -mx-1 px-1">
                    <div style={{ minWidth: larguraGrafico }}>
                      <ResponsiveContainer width="100%" height={190}>
                        <BarChart data={evolucaoData} margin={{ top: 5, right: 10, left: -10, bottom: 0 }} accessibilityLayer={false}>
                          <defs>
                            <linearGradient id="gradienteTerceirizado" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#0ea5e9" stopOpacity={1} />
                              <stop offset="100%" stopColor="#0ea5e9" stopOpacity={0.55} />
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
                          <Bar dataKey="total" name="Terceirizado" fill="url(#gradienteTerceirizado)" radius={[4, 4, 0, 0]} barSize={26} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}
              </div>

              {maquinas.length > 0 && (
                <div className="mt-4 flex min-h-0 flex-1 flex-col rounded-xl border border-slate-100 bg-slate-50/50 p-3">
                  <p className="shrink-0 text-[11px] font-medium text-slate-400 uppercase tracking-wide mb-1.5">Gasto por máquina</p>
                  <div className="min-h-[90px] flex-1 divide-y divide-slate-100 overflow-y-auto pr-1">
                    {maquinas.map((m) => (
                      <LinhaRanking
                        key={m.nome}
                        label={m.nome}
                        valor={toNumber(m.terceirizado)}
                        pctDoTotal={totalTerceirizado > 0 ? Math.round((toNumber(m.terceirizado) / totalTerceirizado) * 100) : 0}
                        cor="sky"
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default CustoTerceirizadoModal;
