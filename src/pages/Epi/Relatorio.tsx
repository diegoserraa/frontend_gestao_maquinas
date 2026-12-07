import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { TooltipContentProps } from "recharts/types/component/Tooltip";
import {
  AlertTriangle,
  Boxes,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  FileBarChart,
  Loader2,
  ShieldAlert,
  UsersRound,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { notify } from "@/lib/notify";
import { getRelatorio } from "@/modules/epi/epiService";
import type { EpiRelatorio } from "@/modules/epi/epiTypes";
import { ConsolidadoMesModal } from "@/components/modals/epi/ConsolidadoMesModal";

const NOMES_MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

function formatarMes(chave: string): string {
  const [, mes] = chave.split("-");
  return NOMES_MES[Number(mes) - 1] ?? chave;
}

function formatarData(iso: string): string {
  return new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
}

// mesma paleta usada no KpiCard do Dashboard (DashboardGestorParts.tsx) —
// ícone em caixa colorida, não só um ícone cinza solto, pra ter o mesmo
// "peso" visual de qualquer outra tela do sistema
const TOM_ESTILOS = {
  neutro: { badge: "bg-slate-100 text-slate-500", valor: "text-slate-800" },
  bom: { badge: "bg-emerald-50 text-emerald-600", valor: "text-slate-800" },
  alerta: { badge: "bg-amber-50 text-amber-600", valor: "text-amber-600" },
  ruim: { badge: "bg-rose-50 text-rose-600", valor: "text-rose-600" },
} as const;

function KpiCard({
  icone: Icone,
  titulo,
  valor,
  tom = "neutro",
}: {
  icone: typeof ShieldAlert;
  titulo: string;
  valor: string | number;
  tom?: keyof typeof TOM_ESTILOS;
}) {
  const estilo = TOM_ESTILOS[tom];

  return (
    <div
      className={cn(
        "flex flex-col items-center gap-1.5 rounded-xl border bg-white p-3 text-center shadow-sm transition hover:-translate-y-0.5 hover:shadow-md sm:flex-row sm:items-center sm:gap-3 sm:p-4 sm:text-left",
        tom === "ruim" ? "border-rose-200 ring-1 ring-rose-100" : "border-slate-200"
      )}
    >
      <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-xl sm:size-11", estilo.badge)}>
        <Icone size={18} />
      </span>
      <div className="min-w-0">
        <p className="text-[11px] leading-tight text-slate-500 sm:text-xs">{titulo}</p>
        <p className={cn("text-xl font-bold leading-tight sm:text-2xl", estilo.valor)}>{valor}</p>
      </div>
    </div>
  );
}

// cada seção ganha uma cor própria (ícone + faixa no topo) em vez de tudo
// cinza — mesma ideia do card de Grupo (faixa gradiente + ícone em caixa),
// só que a cor varia por seção pra dar personalidade sem perder a leitura
// de severidade (rose = crítico, amber = atenção, emerald = saudável)
const SECAO_CORES = {
  slate: { badge: "bg-slate-50 text-slate-500", faixa: "from-slate-400 to-slate-500" },
  blue: { badge: "bg-blue-50 text-blue-600", faixa: "from-blue-600 to-indigo-600" },
  emerald: { badge: "bg-emerald-50 text-emerald-600", faixa: "from-emerald-500 to-teal-600" },
  amber: { badge: "bg-amber-50 text-amber-600", faixa: "from-amber-500 to-orange-600" },
  rose: { badge: "bg-rose-50 text-rose-600", faixa: "from-rose-500 to-red-600" },
} as const;

function Secao({
  titulo,
  icone: Icone,
  cor = "slate",
  children,
}: {
  titulo: string;
  icone: typeof ShieldAlert;
  cor?: keyof typeof SECAO_CORES;
  children: React.ReactNode;
}) {
  const estilo = SECAO_CORES[cor];
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className={cn("h-1 w-full bg-gradient-to-r", estilo.faixa)} />
      <div className="p-3.5 sm:p-4">
        <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-700">
          <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-lg", estilo.badge)}>
            <Icone size={14} />
          </span>
          {titulo}
        </div>
        {children}
      </div>
    </div>
  );
}

/** Tooltip custom do gráfico de entregas — em vez do balão cinza padrão do
 * recharts, um cartão no mesmo estilo visual do resto do sistema (borda,
 * sombra, texto em linguagem natural em vez de só o número cru). */
function TooltipEntregas({ active, payload, label }: TooltipContentProps) {
  if (!active || !payload || payload.length === 0) return null;
  const total = Number(payload[0]?.value ?? 0);

  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 shadow-lg">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{label}</p>
      <p className="mt-0.5 text-sm font-bold text-slate-800">
        {total} entrega{total === 1 ? "" : "s"} de EPI
      </p>
      <p className="text-[11px] text-slate-500">registrada{total === 1 ? "" : "s"} nesse mês</p>
    </div>
  );
}

function Vazio({ texto }: { texto: string }) {
  return <p className="py-3 text-center text-xs text-slate-400">{texto}</p>;
}

export default function Relatorio() {
  const navigate = useNavigate();
  const [dados, setDados] = useState<EpiRelatorio | null>(null);
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    (async () => {
      setCarregando(true);
      try {
        setDados(await getRelatorio());
      } catch (e) {
        notify.error(e instanceof Error ? e.message : "Erro ao carregar relatório");
      } finally {
        setCarregando(false);
      }
    })();
  }, []);

  const dadosGrafico = useMemo(
    () => dados?.entregasPorMes.map((m) => ({ mes: m.mes, rotulo: formatarMes(m.mes), total: m.total })) ?? [],
    [dados]
  );

  const [mesConsolidado, setMesConsolidado] = useState<string | null>(null);

  if (carregando) {
    return (
      <div className="flex items-center justify-center gap-2 py-24 text-slate-400">
        <Loader2 size={16} className="animate-spin" />
        <span className="text-sm">Carregando...</span>
      </div>
    );
  }

  if (!dados) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white py-16 text-slate-400">
        <FileBarChart size={26} />
        <p className="text-sm">Não foi possível carregar o relatório.</p>
      </div>
    );
  }

  const { conformidade, vencendoEm30Dias, caVencidoOuVencendo, colaboradoresSemGrupo, estoqueBaixo } = dados;

  return (
    <div className="space-y-4">
      <p className="text-xs text-slate-500">
        Visão geral do módulo — pensado pra responder as perguntas que uma auditoria de segurança costuma fazer, além do que já
        vira notificação.
      </p>

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <KpiCard
          icone={ShieldAlert}
          titulo="Conformidade geral"
          valor={`${conformidade.percentual}%`}
          tom={conformidade.percentual === 100 ? "bom" : conformidade.percentual >= 70 ? "alerta" : "ruim"}
        />
        <KpiCard
          icone={CalendarClock}
          titulo="Vencendo em 30d"
          valor={vencendoEm30Dias.length}
          tom={vencendoEm30Dias.length > 0 ? "alerta" : "bom"}
        />
        <KpiCard
          icone={AlertTriangle}
          titulo="CA vencido/vencendo"
          valor={caVencidoOuVencendo.length}
          tom={caVencidoOuVencendo.some((c) => c.status === "vencido") ? "ruim" : caVencidoOuVencendo.length > 0 ? "alerta" : "bom"}
        />
        <KpiCard icone={UsersRound} titulo="Sem grupo (GHE)" valor={colaboradoresSemGrupo} tom={colaboradoresSemGrupo > 0 ? "alerta" : "bom"} />
        <KpiCard icone={Boxes} titulo="Estoque baixo" valor={estoqueBaixo.length} tom={estoqueBaixo.length > 0 ? "ruim" : "bom"} />
      </div>

      {/* Entregas por mês + Conformidade por grupo — lado a lado, meia tela
          cada (antes o gráfico sozinho ocupava a largura toda à toa) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Secao titulo="Entregas por mês (últimos 6 meses)" icone={FileBarChart} cor="blue">
          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dadosGrafico} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
                <defs>
                  <linearGradient id="gradienteEntregas" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#4f46e5" />
                    <stop offset="100%" stopColor="#2563eb" />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="rotulo" tick={{ fontSize: 11, fill: "#94a3b8" }} stroke="#e2e8f0" />
                <YAxis tick={{ fontSize: 10, fill: "#94a3b8" }} width={28} stroke="#e2e8f0" allowDecimals={false} />
                <Tooltip content={TooltipEntregas} cursor={{ fill: "#f1f5f9" }} />
                <Bar
                  dataKey="total"
                  fill="url(#gradienteEntregas)"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={48}
                  isAnimationActive={false}
                  className="cursor-pointer"
                  onClick={(entry) => {
                    const mes = (entry?.payload as { mes?: string } | undefined)?.mes;
                    if (mes) setMesConsolidado(mes);
                  }}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-1.5 text-center text-[11px] text-slate-400">Clique numa barra pra ver o consolidado daquele mês</p>
        </Secao>

        <Secao titulo="Conformidade por grupo (GHE)" icone={UsersRound} cor="emerald">
          {conformidade.porGrupo.length === 0 ? (
            <Vazio texto="Nenhum colaborador avaliado ainda — associe colaboradores a um grupo na aba Colaboradores." />
          ) : (
            <div className="space-y-2">
              {conformidade.porGrupo.map((g) => (
                <div key={g.grupo_id}>
                  <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-medium text-slate-700">{g.grupo_nome}</span>
                    <span className="shrink-0 text-slate-400">
                      {g.completos}/{g.total} · {g.percentual}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={cn("h-full rounded-full", g.percentual === 100 ? "bg-emerald-500" : g.percentual >= 70 ? "bg-amber-500" : "bg-red-500")}
                      style={{ width: `${g.percentual}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Secao>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {/* Vencendo em 30 dias */}
        <Secao titulo="Vencendo nos próximos 30 dias" icone={CalendarClock} cor="amber">
          {vencendoEm30Dias.length === 0 ? (
            <Vazio texto="Nada vencendo no próximo mês." />
          ) : (
            <div className="space-y-1">
              {vencendoEm30Dias.map((v) => (
                <button
                  key={`${v.colaborador_id}-${v.tipo_id}`}
                  type="button"
                  onClick={() => navigate(`/epi/colaboradores/${v.colaborador_id}`)}
                  className="flex w-full items-center justify-between gap-2 border-t border-slate-100 py-1.5 text-left first:border-t-0 hover:bg-slate-50"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-slate-700">{v.colaborador_nome}</p>
                    <p className="truncate text-xs text-slate-400">{v.tipo_nome}</p>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold",
                      v.dias_restantes <= 7 ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-700"
                    )}
                  >
                    {v.dias_restantes === 0 ? "Vence hoje" : `${v.dias_restantes}d`}
                  </span>
                  <ChevronRight size={14} className="hidden shrink-0 text-slate-300 sm:block" />
                </button>
              ))}
            </div>
          )}
        </Secao>

        {/* CA vencido/vencendo */}
        <Secao titulo="CA do catálogo vencido ou vencendo" icone={AlertTriangle} cor="rose">
          {caVencidoOuVencendo.length === 0 ? (
            <Vazio texto="Nenhum CA vencido ou vencendo nos próximos 30 dias." />
          ) : (
            <div className="space-y-1">
              {caVencidoOuVencendo.map((c) => (
                <div key={c.tipo_id} className="flex items-center justify-between gap-2 border-t border-slate-100 py-1.5 first:border-t-0">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-slate-700">{c.tipo_nome}</p>
                    <p className="truncate text-xs text-slate-400">
                      {c.ca ? `CA ${c.ca}` : "sem CA"} · {formatarData(c.validade_ca)}
                    </p>
                  </div>
                  {c.status === "vencido" ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-semibold text-red-700">
                      Vencido
                    </span>
                  ) : (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                      Vencendo
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </Secao>

        {/* Estoque baixo */}
        <Secao titulo="Estoque baixo no catálogo" icone={Boxes} cor="rose">
          {estoqueBaixo.length === 0 ? (
            <Vazio texto="Nenhum tipo com estoque mínimo configurado abaixo do teto." />
          ) : (
            <div className="space-y-1">
              {estoqueBaixo.map((e) => (
                <div key={e.tipo_id} className="flex items-center justify-between gap-2 border-t border-slate-100 py-1.5 first:border-t-0">
                  <p className="truncate text-xs font-medium text-slate-700">{e.tipo_nome}</p>
                  <span className="shrink-0 rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-semibold text-red-700">
                    {e.estoque_atual} / mínimo {e.estoque_minimo}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Secao>
      </div>

      {conformidade.percentual === 100 &&
        vencendoEm30Dias.length === 0 &&
        caVencidoOuVencendo.length === 0 &&
        colaboradoresSemGrupo === 0 &&
        estoqueBaixo.length === 0 && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-700">
          <CheckCircle2 size={18} />
          <p className="text-sm font-medium">Tudo em dia — nenhuma pendência encontrada no momento.</p>
        </div>
      )}

      <ConsolidadoMesModal mes={mesConsolidado} onClose={() => setMesConsolidado(null)} />
    </div>
  );
}
