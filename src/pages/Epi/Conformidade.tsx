import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, CheckCircle2, ChevronRight, ClipboardCheck, Loader2, Search, ShieldAlert } from "lucide-react";

import { cn } from "@/lib/utils";
import { notify } from "@/lib/notify";
import { getConformidade } from "@/modules/epi/epiService";
import { ChipConformidade } from "@/components/epi/ChipConformidade";
import { iniciais } from "@/modules/permissoes/permissoesBusca";
import type { ConformidadeColaborador } from "@/modules/epi/epiTypes";

/** Gradiente determinístico (mesmo nome sempre cai na mesma cor) — evita que
 * toda lista vire uma parede de blue-600/indigo-600 repetido, sem virar uma
 * sopa de cores aleatória a cada render. */
const GRADIENTES_AVATAR = [
  "from-blue-600 to-indigo-600",
  "from-violet-600 to-fuchsia-600",
  "from-teal-600 to-emerald-600",
  "from-amber-500 to-orange-600",
  "from-rose-600 to-pink-600",
  "from-cyan-600 to-blue-600",
];

function gradienteDe(nome: string): string {
  let soma = 0;
  for (let i = 0; i < nome.length; i++) soma += nome.charCodeAt(i);
  return GRADIENTES_AVATAR[soma % GRADIENTES_AVATAR.length];
}

export default function Conformidade() {
  const navigate = useNavigate();
  const [registros, setRegistros] = useState<ConformidadeColaborador[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [busca, setBusca] = useState("");
  const [soComPendencia, setSoComPendencia] = useState(false);

  useEffect(() => {
    (async () => {
      setCarregando(true);
      try {
        setRegistros(await getConformidade());
      } catch (e) {
        notify.error(e instanceof Error ? e.message : "Erro ao carregar conformidade");
      } finally {
        setCarregando(false);
      }
    })();
  }, []);

  const filtrados = useMemo(() => {
    const alvo = busca.trim().toLowerCase();
    return registros.filter((r) => {
      if (soComPendencia && r.completo) return false;
      if (!alvo) return true;
      return (
        r.colaborador_nome.toLowerCase().includes(alvo) ||
        (r.matricula ?? "").toLowerCase().includes(alvo) ||
        r.grupo_nome.toLowerCase().includes(alvo)
      );
    });
  }, [registros, busca, soComPendencia]);

  const resumo = useMemo(() => {
    const completos = registros.filter((r) => r.completo).length;
    return { total: registros.length, completos, pendentes: registros.length - completos };
  }, [registros]);

  return (
    <div className="space-y-4">
      <p className="text-xs text-slate-500">
        O que cada GHE exige × o que o colaborador realmente tem em mãos — pensado pra deixar a conferência de auditoria rápida.
      </p>

      {!carregando && registros.length > 0 && (
        <div className="space-y-2">
          {/* mesmo padrão dos cards de KPI do Dashboard (KpiCard em
              DashboardGestorParts.tsx): um card por métrica, ícone em caixa
              colorida + rótulo + número, com leve elevação — em vez de um
              bloco só dividido por linhas internas */}
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            <div className="flex flex-col items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-3 text-center shadow-sm transition hover:-translate-y-0.5 hover:shadow-md sm:flex-row sm:items-center sm:gap-3 sm:p-4 sm:text-left">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 sm:size-11">
                <ShieldAlert size={18} />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] leading-tight text-slate-500 sm:text-xs">Avaliados</p>
                <p className="text-lg font-bold leading-tight text-slate-800 sm:text-2xl">{resumo.total}</p>
              </div>
            </div>
            <div className="flex flex-col items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-3 text-center shadow-sm transition hover:-translate-y-0.5 hover:shadow-md sm:flex-row sm:items-center sm:gap-3 sm:p-4 sm:text-left">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 sm:size-11">
                <CheckCircle2 size={18} />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] leading-tight text-slate-500 sm:text-xs">Completos</p>
                <p className="text-lg font-bold leading-tight text-slate-800 sm:text-2xl">{resumo.completos}</p>
              </div>
            </div>
            <div
              className={cn(
                "flex flex-col items-center gap-1.5 rounded-xl border bg-white p-3 text-center shadow-sm transition hover:-translate-y-0.5 hover:shadow-md sm:flex-row sm:items-center sm:gap-3 sm:p-4 sm:text-left",
                resumo.pendentes > 0 ? "border-rose-200 ring-1 ring-rose-100" : "border-slate-200"
              )}
            >
              <span
                className={cn(
                  "flex size-9 shrink-0 items-center justify-center rounded-xl sm:size-11",
                  resumo.pendentes > 0 ? "bg-rose-50 text-rose-600" : "bg-slate-100 text-slate-500"
                )}
              >
                <AlertTriangle size={18} />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] leading-tight text-slate-500 sm:text-xs">Com pendência</p>
                <p className={cn("text-lg font-bold leading-tight sm:text-2xl", resumo.pendentes > 0 ? "text-rose-600" : "text-slate-800")}>
                  {resumo.pendentes}
                </p>
              </div>
            </div>
          </div>

          {/* barra de conformidade geral — visão rápida do "saúde do mês" sem
              precisar somar os três cards de cabeça */}
          <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5 shadow-sm">
            <div className="flex h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all"
                style={{ width: `${resumo.total ? (resumo.completos / resumo.total) * 100 : 0}%` }}
              />
            </div>
            <span className="shrink-0 text-xs font-semibold text-slate-500">
              {resumo.total ? Math.round((resumo.completos / resumo.total) * 100) : 0}% em conformidade
            </span>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por colaborador, matrícula ou grupo"
            className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-700 outline-none transition-shadow focus:border-blue-400 focus:ring-4 focus:ring-blue-50"
          />
        </div>
        <button
          type="button"
          onClick={() => setSoComPendencia((v) => !v)}
          className={cn(
            "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold",
            soComPendencia ? "border-rose-300 bg-rose-50 text-rose-700" : "border-slate-200 bg-white text-slate-500 hover:border-slate-300"
          )}
        >
          <AlertTriangle size={14} /> Só com pendência
        </button>
      </div>

      {carregando ? (
        <div className="flex items-center justify-center gap-2 py-16 text-slate-400">
          <Loader2 size={16} className="animate-spin" />
          <span className="text-sm">Carregando...</span>
        </div>
      ) : registros.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white py-16 text-slate-400">
          <ClipboardCheck size={26} />
          <p className="text-sm">Nenhum colaborador ativo está associado a um grupo (GHE) ainda.</p>
          <p className="max-w-sm text-center text-xs text-slate-400">
            Cadastre um grupo na aba "Grupos" e associe os colaboradores a ele pra ver o relatório aqui.
          </p>
        </div>
      ) : filtrados.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white py-16 text-slate-400">
          <Search size={26} />
          <p className="text-sm">Nenhum colaborador encontrado.</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtrados.map((r) => (
            <button
              key={r.colaborador_id}
              type="button"
              onClick={() => navigate(`/epi/colaboradores/${r.colaborador_id}`)}
              className="group relative flex w-full flex-col gap-2 overflow-hidden rounded-2xl border border-slate-200 bg-white p-3.5 pl-5 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md sm:flex-row sm:items-center sm:justify-between"
            >
              <span
                className={cn(
                  "absolute inset-y-0 left-0 w-1",
                  r.completo ? "bg-emerald-400" : "bg-rose-400"
                )}
              />

              <div className="flex min-w-0 items-center gap-3">
                {r.foto_url ? (
                  <img
                    src={r.foto_url}
                    alt={r.colaborador_nome}
                    className="size-10 shrink-0 rounded-full object-cover shadow-sm"
                  />
                ) : (
                  <span
                    className={cn(
                      "flex size-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-xs font-semibold text-white shadow-sm",
                      gradienteDe(r.colaborador_nome)
                    )}
                  >
                    {iniciais(r.colaborador_nome)}
                  </span>
                )}

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-sm font-semibold text-slate-800">{r.colaborador_nome}</p>
                    {r.completo ? (
                      <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">Completo</span>
                    ) : (
                      <span className="shrink-0 rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700">Pendência</span>
                    )}
                  </div>
                  <p className="truncate text-xs text-slate-500">
                    {[r.matricula ? `Matrícula ${r.matricula}` : null, r.grupo_nome].filter(Boolean).join(" · ")}
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {r.itens.map((i) => (
                      <ChipConformidade key={i.tipo_id} tipo_nome={i.tipo_nome} status={i.status} />
                    ))}
                  </div>
                </div>
              </div>
              <ChevronRight size={16} className="hidden shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-blue-400 sm:block" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
