import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Clock, ClipboardCheck, Loader2, ShieldCheck, Wrench } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { notify } from "@/lib/notify";
import { getMaintenanceStatus, getMaintenanceDaysRemaining } from "@/lib/helperMachine";
import { getMachines } from "@/modules/machine/machineService";
import type { Machine } from "@/modules/machine/machineTypes";
import { getInspecoes } from "@/modules/inspecao/inspecaoService";
import type { Inspecao } from "@/modules/inspecao/inspecaoTypes";
import { CHART_COLORS, ChartEmptyState, IndicadorPulsante, KpiCard, SectionCard, formatCompactNumber } from "@/modules/dashboardGestor/DashboardGestorParts";

const MEDALHA = ["🥇", "🥈", "🥉"];

/** Segunda-feira da semana de uma data, no formato "dd/mm" — rótulo curto pro eixo do gráfico. */
function rotuloSemana(data: Date): string {
  const copia = new Date(data);
  const diaSemana = (copia.getDay() + 6) % 7; // 0 = segunda
  copia.setDate(copia.getDate() - diaSemana);
  return copia.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}

/** Resumo da Inspeção pro dashboard — quais máquinas precisam de atenção agora, tendência de execução e o que foi feito recentemente. */
export function WidgetInspecao() {
  const navigate = useNavigate();
  const [maquinas, setMaquinas] = useState<Machine[] | null>(null);
  const [todas, setTodas] = useState<Inspecao[] | null>(null);

  useEffect(() => {
    let ativo = true;

    Promise.all([getMachines(), getInspecoes()])
      .then(([listaMaquinas, listaInspecoes]) => {
        if (!ativo) return;
        setMaquinas(listaMaquinas);
        setTodas([...listaInspecoes].sort((a, b) => new Date(b.criado_em).getTime() - new Date(a.criado_em).getTime()));
      })
      .catch((e) => notify.error(e instanceof Error ? e.message : "Erro ao carregar o resumo de Inspeção"));

    return () => {
      ativo = false;
    };
  }, []);

  const carregando = maquinas === null;
  const listaTodas = todas ?? [];
  const ativas = maquinas?.filter((m) => m.inspecao_ativo) ?? [];
  const comStatus = ativas
    .map((m) => ({ maquina: m, status: getMaintenanceStatus(m.proxima_inspecao_em).label, dias: getMaintenanceDaysRemaining(m.proxima_inspecao_em) }))
    .filter((m) => m.status === "Atrasada" || m.status === "Próxima")
    .sort((a, b) => (a.dias ?? 0) - (b.dias ?? 0));
  const atrasadas = comStatus.filter((m) => m.status === "Atrasada");
  const proximas = comStatus.filter((m) => m.status === "Próxima");

  const recentes = listaTodas.slice(0, 5);

  const agora = new Date();
  const realizadasNoMes = listaTodas.filter((i) => {
    const d = new Date(i.criado_em);
    return d.getFullYear() === agora.getFullYear() && d.getMonth() === agora.getMonth();
  }).length;

  const taxaConformidade =
    listaTodas.length > 0 ? Math.round((listaTodas.filter((i) => !i.total_reprovados).length / listaTodas.length) * 100) : null;

  const evolucaoSemanal = (() => {
    const mapa = new Map<string, number>();
    const hoje = new Date();
    for (let i = 7; i >= 0; i--) {
      const semana = new Date(hoje);
      semana.setDate(semana.getDate() - i * 7);
      mapa.set(rotuloSemana(semana), 0);
    }
    for (const insp of listaTodas) {
      const rotulo = rotuloSemana(new Date(insp.criado_em));
      if (mapa.has(rotulo)) mapa.set(rotulo, (mapa.get(rotulo) ?? 0) + 1);
    }
    return [...mapa.entries()].map(([semana, total]) => ({ semana, total }));
  })();

  const rankingInspetores = (() => {
    const mapa = new Map<string, number>();
    for (const insp of listaTodas) {
      const nome = insp.tecnico_nome ?? "Sem técnico";
      mapa.set(nome, (mapa.get(nome) ?? 0) + 1);
    }
    return [...mapa.entries()]
      .map(([nome, total]) => ({ nome, total }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 5);
  })();
  const maxRankingTotal = Math.max(1, ...rankingInspetores.map((r) => r.total));

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
            <ClipboardCheck size={18} />
          </span>
          <h2 className="text-base font-bold text-slate-800">Inspeção</h2>
        </div>
        <button
          type="button"
          onClick={() => navigate("/inspecao")}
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
            <KpiCard label="Inspeção ativa" value={ativas.length} icon={<ClipboardCheck size={18} />} accent="blue" />
            <KpiCard label="Realizadas no mês" value={realizadasNoMes} icon={<ShieldCheck size={18} />} accent="slate" />
            <KpiCard label="Vencendo em 7 dias" value={proximas.length} icon={<Clock size={18} />} accent="amber" />
            <KpiCard label="Atrasadas" value={atrasadas.length} icon={<Wrench size={18} />} accent="rose" highlight={atrasadas.length > 0} />
            <KpiCard
              label="Taxa de conformidade"
              value={taxaConformidade !== null ? `${taxaConformidade}%` : "—"}
              icon={<ShieldCheck size={18} />}
              accent="emerald"
            />
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-2">
            <SectionCard title="Inspeções realizadas por semana" subtitle="Últimas 8 semanas" className="border-t-4 border-t-amber-400">
              {listaTodas.length > 0 ? (
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={evolucaoSemanal} margin={{ top: 8, right: 8, bottom: 0, left: -20 }} accessibilityLayer={false}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis dataKey="semana" tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} width={28} />
                    <Tooltip
                      formatter={(valor) => [`${valor} inspeção${valor === 1 ? "" : "ões"}`, "Realizadas"]}
                      contentStyle={{ borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 12 }}
                    />
                    <Bar dataKey="total" name="Inspeções" fill={CHART_COLORS.ambar} radius={[4, 4, 0, 0]} maxBarSize={24} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <ChartEmptyState label="Sem inspeções registradas ainda" />
              )}
            </SectionCard>

            <SectionCard
              title="Precisam de atenção"
              subtitle={comStatus.length === 0 ? "Tudo em dia" : undefined}
              headerRight={
                comStatus.length > 0 ? (
                  <IndicadorPulsante
                    cor={atrasadas.length > 0 ? "red" : "amber"}
                    total={comStatus.length}
                    rotulo="pendente(s)"
                    pills={[
                      ...(atrasadas.length > 0 ? [{ label: `${atrasadas.length} atrasada${atrasadas.length > 1 ? "s" : ""}`, tone: "red" as const }] : []),
                      ...(proximas.length > 0 ? [{ label: `${proximas.length} vencendo`, tone: "amber" as const }] : []),
                    ]}
                  />
                ) : undefined
              }
              className="border-t-4 border-t-rose-400"
            >
              {comStatus.length > 0 ? (
                <div className="space-y-2">
                  {comStatus.slice(0, 6).map(({ maquina, status, dias }) => {
                    const atrasada = status === "Atrasada";
                    return (
                      <div
                        key={maquina.id}
                        className={`flex items-center gap-3 rounded-xl border border-slate-100 bg-white pl-3 pr-3 py-2.5 border-l-4 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${atrasada ? "border-l-red-400" : "border-l-amber-400"}`}
                      >
                        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${atrasada ? "bg-red-100 text-red-600" : "bg-amber-100 text-amber-600"}`}>
                          <Wrench size={15} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-slate-800">{maquina.nome}</p>
                          <p className="truncate text-[11px] text-slate-400">Inspeção {atrasada ? "atrasada" : "vencendo"}</p>
                        </div>
                        <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${atrasada ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-700"}`}>
                          {atrasada ? `${Math.abs(dias ?? 0)}d atrasada` : `em ${dias}d`}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <ChartEmptyState label="Nenhuma máquina com inspeção pendente 🎉" />
              )}
            </SectionCard>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-2">
            <SectionCard title="Últimas inspeções realizadas" className="border-t-4 border-t-blue-400">
              {recentes.length > 0 ? (
                <div className="space-y-2">
                  {recentes.map((insp) => (
                    <div
                      key={insp.id}
                      className="flex items-center gap-3 rounded-xl border border-slate-100 bg-white pl-3 pr-3 py-2.5 border-l-4 border-l-blue-400 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-blue-600">
                        <ClipboardCheck size={15} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-slate-800">{insp.maquina_nome}</p>
                        <p className="truncate text-[11px] text-slate-400">
                          {insp.tecnico_nome ?? "—"} · {new Date(insp.criado_em).toLocaleDateString("pt-BR")}
                        </p>
                      </div>
                      {!!insp.total_reprovados && (
                        <span className="shrink-0 rounded-full bg-red-50 px-2.5 py-1 text-xs font-bold text-red-700">
                          {insp.total_reprovados} reprovado{insp.total_reprovados > 1 ? "s" : ""}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <ChartEmptyState label="Nenhuma inspeção registrada ainda" />
              )}
            </SectionCard>

            <SectionCard title="Ranking de inspetores" subtitle="Inspeções concluídas" className="border-t-4 border-t-emerald-400">
              {rankingInspetores.length > 0 ? (
                <div className="space-y-1.5">
                  {rankingInspetores.map((r, i) => {
                    const pct = (r.total / maxRankingTotal) * 100;
                    return (
                      <div key={r.nome} className="group relative overflow-hidden rounded-lg">
                        <div
                          className="absolute inset-y-0 left-0 bg-emerald-50 transition-all duration-300 group-hover:bg-emerald-100"
                          style={{ width: `${pct}%` }}
                        />
                        <div className="relative flex items-center gap-3 px-2 py-2">
                          <span className="w-6 shrink-0 text-center text-sm">
                            {i < 3 ? MEDALHA[i] : <span className="font-medium text-slate-400">{i + 1}º</span>}
                          </span>
                          <span className="flex-1 truncate text-sm font-medium text-slate-700">{r.nome}</span>
                          <span className="shrink-0 text-sm font-bold text-slate-800">{formatCompactNumber(r.total)}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <ChartEmptyState label="Nenhuma inspeção registrada ainda" />
              )}
            </SectionCard>
          </div>
        </>
      )}
    </div>
  );
}

export default WidgetInspecao;
