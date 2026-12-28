import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Activity, ArrowRight, Gauge, Loader2, TriangleAlert, Wifi } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { notify } from "@/lib/notify";
import { getPendentes, getTelemetriaAtual, type PendenteMonitoramento } from "@/modules/monitoramento/monitoramentoService";
import type { TelemetriaAtual } from "@/modules/monitoramento/monitoramentoTypes";
import { getMachines } from "@/modules/machine/machineService";
import { CHART_COLORS, ChartEmptyState, IndicadorPulsante, KpiCard, SectionCard } from "@/modules/dashboardGestor/DashboardGestorParts";

/** Janela de "recente" pra considerar um sensor com telemetria ativa — acima disso, conta como sem sinal. */
const JANELA_TELEMETRIA_ATIVA_MS = 2 * 60 * 60 * 1000;

/** "há quanto tempo" legível a partir de um ISO — mesmo espírito de formatarSegundos, só que pra exibição curta. */
function haQuantoTempo(isoDesde: string): string {
  const minutos = Math.max(0, Math.floor((Date.now() - new Date(isoDesde).getTime()) / 60000));
  if (minutos < 60) return `${minutos}min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `${horas}h`;
  return `${Math.floor(horas / 24)}d`;
}

const ROTULO_CHAVE: Record<string, string> = {
  temperatura: "Temperatura",
  vibracao: "Vibração",
};

/** Resumo do Monitoramento pro dashboard — quantas máquinas estão monitoradas e o que está fora da faixa agora, com detalhe suficiente pra agir sem abrir o módulo. */
export function WidgetMonitoramento() {
  const navigate = useNavigate();
  const [pendentes, setPendentes] = useState<PendenteMonitoramento[] | null>(null);
  const [totalMonitoradas, setTotalMonitoradas] = useState<number | null>(null);
  const [telemetria, setTelemetria] = useState<TelemetriaAtual[] | null>(null);

  useEffect(() => {
    let ativo = true;

    Promise.all([getPendentes(), getMachines(), getTelemetriaAtual()])
      .then(([alertas, maquinas, telemetriaAtual]) => {
        if (!ativo) return;
        setPendentes(alertas);
        setTotalMonitoradas(maquinas.filter((m) => m.monitoramento_ativo).length);
        setTelemetria(telemetriaAtual);
      })
      .catch((e) => notify.error(e instanceof Error ? e.message : "Erro ao carregar o resumo de Monitoramento"));

    return () => {
      ativo = false;
    };
  }, []);

  const carregando = pendentes === null;
  const listaPendentes = pendentes ?? [];
  const criticos = listaPendentes.filter((p) => p.nivel === "critico");
  const atencao = listaPendentes.filter((p) => p.nivel === "atencao");

  const grandezasMonitoradas = (telemetria ?? []).reduce((soma, t) => soma + Object.keys(t.limites ?? {}).length, 0);
  const agora = Date.now();
  const comSinalRecente = (telemetria ?? []).filter(
    (t) => t.atualizado_em && agora - new Date(t.atualizado_em).getTime() <= JANELA_TELEMETRIA_ATIVA_MS
  ).length;
  const telemetriaAtivaPct = telemetria && telemetria.length > 0 ? Math.round((comSinalRecente / telemetria.length) * 100) : null;

  const alertasPorSetor = (() => {
    const mapa = new Map<string, number>();
    for (const p of pendentes ?? []) {
      const chave = p.setor_nome ?? "Sem setor";
      mapa.set(chave, (mapa.get(chave) ?? 0) + 1);
    }
    return [...mapa.entries()].map(([setor, total]) => ({ setor, total })).sort((a, b) => b.total - a.total);
  })();

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <Activity size={18} />
          </span>
          <h2 className="text-base font-bold text-slate-800">Monitoramento</h2>
        </div>
        <button
          type="button"
          onClick={() => navigate("/monitoring")}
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
            <KpiCard label="Máquinas monitoradas" value={totalMonitoradas ?? 0} icon={<Activity size={18} />} accent="blue" />
            <KpiCard label="Grandezas monitoradas" value={grandezasMonitoradas} icon={<Gauge size={18} />} accent="cyan" />
            <KpiCard label="Em atenção" value={atencao.length} icon={<TriangleAlert size={18} />} accent="amber" />
            <KpiCard label="Em estado crítico" value={criticos.length} icon={<TriangleAlert size={18} />} accent="rose" highlight={criticos.length > 0} />
            <KpiCard
              label="Telemetria ativa"
              value={telemetriaAtivaPct !== null ? `${telemetriaAtivaPct}%` : "—"}
              icon={<Wifi size={18} />}
              accent="emerald"
            />
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-2">
            <SectionCard title="Alertas por setor" subtitle="Alertas abertos agora, agrupados por setor" className="border-t-4 border-t-blue-400">
              {alertasPorSetor.length > 0 ? (
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={alertasPorSetor} margin={{ top: 8, right: 8, bottom: 0, left: -20 }} accessibilityLayer={false}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis dataKey="setor" tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} width={28} />
                    <Tooltip
                      formatter={(valor) => [`${valor} alerta${valor === 1 ? "" : "s"}`, "Alertas"]}
                      contentStyle={{ borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 12 }}
                    />
                    <Bar dataKey="total" name="Alertas" fill={CHART_COLORS.azul} radius={[4, 4, 0, 0]} maxBarSize={28} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <ChartEmptyState label="Nenhum alerta aberto no momento 🎉" />
              )}
            </SectionCard>

            <SectionCard
              title="Fora da faixa agora"
              subtitle={listaPendentes.length === 0 ? "Tudo dentro da faixa configurada" : undefined}
              headerRight={
                listaPendentes.length > 0 ? (
                  <IndicadorPulsante
                    cor={criticos.length > 0 ? "red" : "amber"}
                    total={listaPendentes.length}
                    rotulo={`fora da faixa`}
                    pills={[
                      ...(criticos.length > 0 ? [{ label: `${criticos.length} crítica${criticos.length > 1 ? "s" : ""}`, tone: "red" as const }] : []),
                      ...(atencao.length > 0 ? [{ label: `${atencao.length} atenção`, tone: "amber" as const }] : []),
                    ]}
                  />
                ) : undefined
              }
              className="border-t-4 border-t-rose-400"
            >
              {listaPendentes.length > 0 ? (
                <div className="space-y-2">
                  {listaPendentes.map((p) => {
                    const critico = p.nivel === "critico";
                    return (
                      <div
                        key={`${p.maquina_id}-${p.chave}`}
                        className={`flex items-center gap-3 rounded-xl border border-slate-100 bg-white pl-3 pr-3 py-2.5 border-l-4 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${critico ? "border-l-red-400" : "border-l-amber-400"}`}
                      >
                        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${critico ? "bg-red-100 text-red-600" : "bg-amber-100 text-amber-600"}`}>
                          <TriangleAlert size={15} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-slate-800">{p.maquina_nome}</p>
                          <p className="truncate text-[11px] text-slate-400">
                            {ROTULO_CHAVE[p.chave] ?? p.chave} · {p.valor} (limite {critico ? p.alarme : p.atencao}) · há {haQuantoTempo(p.fora_desde)}
                          </p>
                        </div>
                        <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${critico ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-700"}`}>
                          {critico ? "Crítico" : "Atenção"}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <ChartEmptyState label="Nenhuma máquina fora da faixa configurada agora 🎉" />
              )}
            </SectionCard>
          </div>
        </>
      )}
    </div>
  );
}

export default WidgetMonitoramento;
