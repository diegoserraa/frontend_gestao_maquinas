import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  Sparkles,
  Loader2,
  AlertTriangle,
  ShieldAlert,
  History,
  Globe,
  ExternalLink,
  Wrench,
  X,
} from "lucide-react";

import { gerarSugestaoIA, type SugestaoIA, type ItemSugestao, type OrigemSugestao } from "@/modules/ordemServico/ordemServicoService";

type Props = {
  osId: number;
};

type Filtro = "tudo" | "historico" | "web";

// badge visual por origem — só historico/web/materiais ganham marcação;
// "geral" (raciocínio próprio do modelo, sem fonte) fica sem badge pra não
// poluir a tela com um rótulo que não diz nada.
const BADGE_ORIGEM: Partial<Record<OrigemSugestao, { label: string; className: string; icon: React.ReactNode }>> = {
  historico: { label: "Histórico", className: "bg-indigo-50 text-indigo-600", icon: <History size={9} /> },
  materiais: { label: "Peça recorrente", className: "bg-amber-50 text-amber-700", icon: <Wrench size={9} /> },
  web: { label: "Web", className: "bg-sky-50 text-sky-600", icon: <Globe size={9} /> },
};

function pertenceAoFiltro(origem: OrigemSugestao, filtro: Filtro): boolean {
  if (filtro === "tudo") return true;
  if (filtro === "historico") return origem === "historico" || origem === "materiais";
  return origem === "web";
}

function ItemComOrigem({ item }: { item: ItemSugestao }) {
  const badge = BADGE_ORIGEM[item.origem];
  return (
    <li className="flex items-start gap-2 text-sm text-slate-700">
      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-violet-400" />
      <span className="flex-1">
        {item.texto}
        {badge && (
          <span className={`ml-1.5 inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 align-middle text-[9px] font-semibold ${badge.className}`}>
            {badge.icon}
            {badge.label}
          </span>
        )}
      </span>
    </li>
  );
}

/** Sugestão de diagnóstico por IA — botão próximo às ações da O.S., abre
 * num modal. Sempre sob demanda: abrir o modal não dispara a busca sozinho,
 * é preciso clicar em "Buscar sugestão" — cada geração custa uma chamada de
 * API + buscas na web. Combina o histórico de O.S. dessa máquina, os
 * materiais trocados repetidamente e uma pesquisa na web numa resposta só —
 * o filtro Tudo/Histórico/Web abaixo é só client-side, não gera nova chamada. */
export function OSSugestaoIA({ osId }: Props) {
  const [aberto, setAberto] = useState(false);
  const [sugestao, setSugestao] = useState<SugestaoIA | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<Filtro>("tudo");

  async function gerar() {
    setCarregando(true);
    setErro(null);
    try {
      setSugestao(await gerarSugestaoIA(osId));
      setFiltro("tudo");
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Erro ao gerar sugestão por IA");
    } finally {
      setCarregando(false);
    }
  }

  function handleAbrir(e: React.MouseEvent) {
    e.stopPropagation();
    setAberto(true);
  }

  function handleFechar() {
    setAberto(false);
  }

  const contagem = useMemo(() => {
    if (!sugestao) return { historico: 0, web: 0 };
    const todos = [...sugestao.causas_provaveis, ...sugestao.passos_recomendados];
    return {
      historico: todos.filter((i) => i.origem === "historico" || i.origem === "materiais").length,
      web: todos.filter((i) => i.origem === "web").length,
    };
  }, [sugestao]);

  const causasFiltradas = sugestao?.causas_provaveis.filter((c) => pertenceAoFiltro(c.origem, filtro)) ?? [];
  const passosFiltrados = sugestao?.passos_recomendados.filter((p) => pertenceAoFiltro(p.origem, filtro)) ?? [];

  return (
    <>
      <button
        type="button"
        onClick={handleAbrir}
        className="
          h-11 flex-1 min-w-[150px] rounded-xl flex items-center justify-center gap-1.5
          text-sm font-semibold whitespace-nowrap transition-all active:scale-[0.98]
          border border-violet-200 bg-violet-50 hover:bg-violet-100 text-violet-700
        "
      >
        <Sparkles size={16} />
        Sugestão por IA
      </button>

      {aberto &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 p-4"
            onClick={handleFechar}
          >
            <div
              className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex shrink-0 items-center justify-between border-b border-slate-100 bg-gradient-to-r from-violet-50 to-white px-5 py-4">
                <div className="flex items-center gap-2">
                  <Sparkles size={17} className="text-violet-500" />
                  <h2 className="text-sm font-semibold text-slate-800">Sugestão de diagnóstico por IA</h2>
                </div>
                <button
                  type="button"
                  onClick={handleFechar}
                  className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
                {!sugestao && !erro && !carregando && (
                  <div className="flex flex-col items-start gap-3">
                    <p className="text-sm text-slate-500">
                      Combina o histórico de manutenção dessa máquina, as peças trocadas com frequência e uma busca na web pra sugerir causas prováveis e passos de reparo.
                    </p>
                    <button
                      type="button"
                      onClick={gerar}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-violet-600 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-violet-700"
                    >
                      <Sparkles size={14} />
                      Buscar sugestão
                    </button>
                  </div>
                )}

                {carregando && (
                  <div className="flex flex-col items-center justify-center gap-2 py-8 text-slate-400">
                    <Loader2 size={22} className="animate-spin text-violet-500" />
                    <p className="text-xs">Consultando histórico da máquina e a web...</p>
                  </div>
                )}

                {erro && (
                  <div className="flex items-start gap-2 rounded-xl border border-rose-100 bg-rose-50 px-3.5 py-3 text-xs text-rose-600">
                    <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                    {erro}
                  </div>
                )}

                {sugestao && (
                  <div className="space-y-4">
                    {sugestao.materiais_recorrentes.length > 0 && (
                      <div className="rounded-xl border border-amber-200 bg-gradient-to-br from-amber-50 to-orange-50 p-3">
                        <p className="flex items-center gap-1.5 text-xs font-semibold text-amber-800">
                          <Wrench size={12} />
                          Peça trocada toda hora nessa máquina
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {sugestao.materiais_recorrentes.map((m, i) => (
                            <span
                              key={i}
                              className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-white px-2.5 py-1 text-xs font-medium text-amber-900 shadow-sm"
                            >
                              {m.descricao}
                              <span className="rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold text-white">{m.vezes}x</span>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="flex items-center justify-between">
                      <p className="text-[11px] font-medium uppercase tracking-wide text-violet-400">
                        Gerado por IA — confira antes de aplicar
                      </p>
                      <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-medium">
                        {(["tudo", "historico", "web"] as const).map((f) => (
                          <button
                            key={f}
                            type="button"
                            onClick={() => setFiltro(f)}
                            className={`rounded-md px-2.5 py-1 transition ${
                              filtro === f ? "bg-white text-violet-700 shadow-sm" : "text-slate-500 hover:text-slate-700"
                            }`}
                          >
                            {f === "tudo" ? "Tudo" : f === "historico" ? `Histórico (${contagem.historico})` : `Web (${contagem.web})`}
                          </button>
                        ))}
                      </div>
                    </div>

                    {causasFiltradas.length === 0 && passosFiltrados.length === 0 && (
                      <p className="rounded-xl border border-dashed border-slate-200 px-3.5 py-3 text-center text-xs text-slate-400">
                        Nada específico dessa fonte nessa sugestão — veja em "Tudo".
                      </p>
                    )}

                    {causasFiltradas.length > 0 && (
                      <div>
                        <p className="mb-1.5 text-xs font-semibold text-slate-700">Causas prováveis</p>
                        <ul className="space-y-1.5">
                          {causasFiltradas.map((c, i) => (
                            <ItemComOrigem key={i} item={c} />
                          ))}
                        </ul>
                      </div>
                    )}

                    {passosFiltrados.length > 0 && (
                      <div>
                        <p className="mb-1.5 text-xs font-semibold text-slate-700">Passos recomendados</p>
                        <ol className="space-y-1.5">
                          {passosFiltrados.map((p, i) => {
                            const badge = BADGE_ORIGEM[p.origem];
                            return (
                              <li key={i} className="flex items-start gap-2 text-sm text-slate-700">
                                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-violet-100 text-[10px] font-bold text-violet-600">
                                  {i + 1}
                                </span>
                                <span className="flex-1">
                                  {p.texto}
                                  {badge && (
                                    <span className={`ml-1.5 inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 align-middle text-[9px] font-semibold ${badge.className}`}>
                                      {badge.icon}
                                      {badge.label}
                                    </span>
                                  )}
                                </span>
                              </li>
                            );
                          })}
                        </ol>
                      </div>
                    )}

                    {sugestao.pecas_possiveis.length > 0 && (
                      <div>
                        <p className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-slate-700">
                          <Wrench size={11} /> Peças possíveis
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {sugestao.pecas_possiveis.map((p, i) => (
                            <span key={i} className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-600">
                              {p}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {sugestao.observacao_seguranca && (
                      <div className="flex items-start gap-2 rounded-xl border border-amber-100 bg-amber-50 px-3.5 py-3 text-sm text-amber-700">
                        <ShieldAlert size={15} className="mt-0.5 shrink-0" />
                        {sugestao.observacao_seguranca}
                      </div>
                    )}

                    {sugestao.fontes.length > 0 && (
                      <div>
                        <p className="mb-1.5 text-xs font-semibold text-slate-700">Fontes consultadas</p>
                        <ul className="space-y-1">
                          {sugestao.fontes.map((f, i) => (
                            <li key={i}>
                              <a
                                href={f.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-xs text-violet-600 hover:underline"
                              >
                                <ExternalLink size={11} className="shrink-0" />
                                <span className="truncate">{f.titulo}</span>
                              </a>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {sugestao && (
                <div className="shrink-0 border-t border-slate-100 px-5 py-3">
                  <button
                    type="button"
                    onClick={gerar}
                    disabled={carregando}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {carregando ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
                    {carregando ? "Gerando..." : "Gerar novamente"}
                  </button>
                </div>
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

export default OSSugestaoIA;
