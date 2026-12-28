import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, ArrowRight, Boxes, HardHat, Loader2, ShieldCheck, Users } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { notify } from "@/lib/notify";
import { getEntregas, getRelatorio } from "@/modules/epi/epiService";
import type { EpiEntrega, EpiRelatorio } from "@/modules/epi/epiTypes";
import { CHART_COLORS, ChartEmptyState, IndicadorPulsante, KpiCard, SectionCard } from "@/modules/dashboardGestor/DashboardGestorParts";

/** "2026-11" -> "nov/26", só pro eixo do gráfico ficar curto. */
function rotuloMes(mes: string): string {
  const [ano, m] = mes.split("-");
  const nomes = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  const idx = Number(m) - 1;
  return idx >= 0 && idx < 12 ? `${nomes[idx]}/${ano.slice(2)}` : mes;
}

/** Resumo do EPI pro dashboard — conformidade, tendência de entregas e o que precisa de ação (CA/estoque). */
export function WidgetEpi() {
  const navigate = useNavigate();
  const [relatorio, setRelatorio] = useState<EpiRelatorio | null>(null);
  const [entregas, setEntregas] = useState<EpiEntrega[] | null>(null);

  useEffect(() => {
    let ativo = true;

    Promise.all([getRelatorio(), getEntregas()])
      .then(([dadosRelatorio, dadosEntregas]) => {
        if (!ativo) return;
        setRelatorio(dadosRelatorio);
        setEntregas([...dadosEntregas].sort((a, b) => new Date(b.criado_em).getTime() - new Date(a.criado_em).getTime()));
      })
      .catch((e) => notify.error(e instanceof Error ? e.message : "Erro ao carregar o resumo de EPI"));

    return () => {
      ativo = false;
    };
  }, []);

  const carregando = relatorio === null || entregas === null;
  const listaEntregas = entregas ?? [];

  const agora = new Date();
  const entregasNoMes = listaEntregas.filter((e) => {
    const d = new Date(e.criado_em);
    return d.getFullYear() === agora.getFullYear() && d.getMonth() === agora.getMonth();
  }).length;

  const colaboradoresIrregulares = relatorio ? relatorio.conformidade.totalAvaliados - relatorio.conformidade.completos : 0;

  const recentes = listaEntregas.slice(0, 5);

  const itensPorMes = (() => {
    const mapa = new Map<string, { inicial: number; troca: number }>();
    const hoje = new Date();
    for (let i = 5; i >= 0; i--) {
      const ref = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1);
      const chave = `${ref.getFullYear()}-${String(ref.getMonth() + 1).padStart(2, "0")}`;
      mapa.set(chave, { inicial: 0, troca: 0 });
    }
    for (const entrega of listaEntregas) {
      const d = new Date(entrega.criado_em);
      const chave = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      if (!mapa.has(chave)) continue;
      const bucket = mapa.get(chave)!;
      for (const item of entrega.itens) {
        if (item.cancelada_em) continue;
        if (item.motivo === "entrega_inicial") bucket.inicial++;
        else bucket.troca++;
      }
    }
    return [...mapa.entries()].map(([mes, valores]) => ({ mes, rotulo: rotuloMes(mes), ...valores }));
  })();

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <HardHat size={18} />
          </span>
          <h2 className="text-base font-bold text-slate-800">EPI</h2>
        </div>
        <button
          type="button"
          onClick={() => navigate("/epi/conformidade")}
          className="flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
        >
          Ver módulo <ArrowRight size={13} />
        </button>
      </div>

      {carregando ? (
        <div className="flex items-center gap-2 py-6 text-sm text-slate-400">
          <Loader2 size={15} className="animate-spin" /> Carregando...
        </div>
      ) : (
        <>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <KpiCard label="Conformidade" value={`${relatorio.conformidade.percentual}%`} icon={<ShieldCheck size={18} />} accent="emerald" />
            <KpiCard label="Entregas no mês" value={entregasNoMes} icon={<Boxes size={18} />} accent="slate" />
            <KpiCard
              label="CA/entrega vencendo"
              value={relatorio.vencendoEm30Dias.length + relatorio.caVencidoOuVencendo.length}
              icon={<AlertTriangle size={18} />}
              accent="amber"
            />
            <KpiCard label="Colab. irregulares" value={colaboradoresIrregulares} icon={<Users size={18} />} accent="amber" highlight={colaboradoresIrregulares > 0} />
            <KpiCard label="Itens com estoque baixo" value={relatorio.estoqueBaixo.length} icon={<Boxes size={18} />} accent="rose" highlight={relatorio.estoqueBaixo.length > 0} />
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-2">
            <SectionCard title="Itens entregues por mês" subtitle="Entrega inicial vs. troca/reposição" className="border-t-4 border-t-emerald-400">
              {itensPorMes.some((m) => m.inicial + m.troca > 0) ? (
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={itensPorMes} margin={{ top: 8, right: 8, bottom: 0, left: -20 }} accessibilityLayer={false}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis dataKey="rotulo" tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} width={28} />
                    <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 12 }} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="inicial" name="Entrega inicial" stackId="itens" fill={CHART_COLORS.verde} stroke="#fff" strokeWidth={2} radius={[0, 0, 0, 0]} maxBarSize={28} />
                    <Bar dataKey="troca" name="Troca/reposição" stackId="itens" fill={CHART_COLORS.azul} stroke="#fff" strokeWidth={2} radius={[4, 4, 0, 0]} maxBarSize={28} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <ChartEmptyState label="Sem entregas registradas ainda" />
              )}
            </SectionCard>

            <SectionCard
              title="Vencendo em 30 dias"
              subtitle={relatorio.vencendoEm30Dias.length === 0 ? "Nada vencendo" : undefined}
              headerRight={
                relatorio.vencendoEm30Dias.length > 0 ? (
                  <IndicadorPulsante cor="amber" total={relatorio.vencendoEm30Dias.length} rotulo="vencendo" />
                ) : undefined
              }
              className="border-t-4 border-t-amber-400"
            >
              {relatorio.vencendoEm30Dias.length > 0 ? (
                <div className="space-y-2">
                  {relatorio.vencendoEm30Dias.slice(0, 4).map((item, i) => (
                    <div
                      key={`${item.colaborador_id}-${item.tipo_id}-${i}`}
                      className="flex items-center gap-3 rounded-xl border border-slate-100 bg-white pl-3 pr-3 py-2.5 border-l-4 border-l-amber-400 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-600">
                        <AlertTriangle size={15} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-slate-800">{item.colaborador_nome}</p>
                        <p className="truncate text-[11px] text-slate-400">{item.tipo_nome}</p>
                      </div>
                      <span className="shrink-0 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700">{item.dias_restantes}d</span>
                    </div>
                  ))}
                </div>
              ) : (
                <ChartEmptyState label="Nada vencendo nos próximos 30 dias 🎉" />
              )}
            </SectionCard>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-2">
            <SectionCard
              title="Estoque baixo"
              subtitle={relatorio.estoqueBaixo.length === 0 ? "Estoque saudável" : undefined}
              headerRight={
                relatorio.estoqueBaixo.length > 0 ? (
                  <IndicadorPulsante cor="red" total={relatorio.estoqueBaixo.length} rotulo="abaixo do mínimo" />
                ) : undefined
              }
              className="border-t-4 border-t-rose-400"
            >
              {relatorio.estoqueBaixo.length > 0 ? (
                <div className="space-y-2">
                  {relatorio.estoqueBaixo.slice(0, 5).map((item) => (
                    <div
                      key={item.tipo_id}
                      className="flex items-center gap-3 rounded-xl border border-slate-100 bg-white pl-3 pr-3 py-2.5 border-l-4 border-l-rose-400 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
                        <Boxes size={15} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-slate-800">{item.tipo_nome}</p>
                        <p className="truncate text-[11px] text-slate-400">Estoque mínimo configurado</p>
                      </div>
                      <span className="shrink-0 rounded-full bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-700">
                        {item.estoque_atual}/{item.estoque_minimo}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <ChartEmptyState label="Estoque saudável em todos os itens 🎉" />
              )}
            </SectionCard>

            <SectionCard title="Últimas entregas realizadas" className="border-t-4 border-t-blue-400">
              {recentes.length > 0 ? (
                <div className="space-y-2">
                  {recentes.map((entrega) => (
                    <div
                      key={entrega.id}
                      className="flex items-center gap-3 rounded-xl border border-slate-100 bg-white pl-3 pr-3 py-2.5 border-l-4 border-l-blue-400 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-blue-600">
                        <HardHat size={15} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-slate-800">{entrega.colaborador_nome}</p>
                        <p className="truncate text-[11px] text-slate-400">{new Date(entrega.criado_em).toLocaleDateString("pt-BR")}</p>
                      </div>
                      <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-600">
                        {entrega.itens.length} item{entrega.itens.length > 1 ? "ns" : ""}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <ChartEmptyState label="Nenhuma entrega registrada ainda" />
              )}
            </SectionCard>
          </div>
        </>
      )}
    </div>
  );
}

export default WidgetEpi;
