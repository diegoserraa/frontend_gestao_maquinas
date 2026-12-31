import { useState } from "react";
import { createPortal } from "react-dom";
import { Sparkles, Loader2, AlertTriangle, ShieldAlert, History, ExternalLink, Wrench, X } from "lucide-react";

import { gerarSugestaoIA, type SugestaoIA } from "@/modules/ordemServico/ordemServicoService";

type Props = {
  osId: number;
};

/** Sugestão de diagnóstico por IA — botão próximo às ações da O.S., abre
 * num modal. Sempre sob demanda: abrir o modal não dispara a busca sozinho,
 * é preciso clicar em "Buscar sugestão" — cada geração custa uma chamada de
 * API + buscas na web. Combina o histórico de O.S. dessa máquina com uma
 * pesquisa na web pra sugerir causas prováveis e passos de reparo. */
export function OSSugestaoIA({ osId }: Props) {
  const [aberto, setAberto] = useState(false);
  const [sugestao, setSugestao] = useState<SugestaoIA | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function gerar() {
    setCarregando(true);
    setErro(null);
    try {
      setSugestao(await gerarSugestaoIA(osId));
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
              <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-5 py-4">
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
                      Combina o histórico de manutenção dessa máquina com uma busca na web pra sugerir causas prováveis e passos de reparo.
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
          <p className="text-[11px] font-medium uppercase tracking-wide text-violet-400">
            Gerado por IA — confira antes de aplicar
          </p>

          {sugestao.causas_provaveis.length > 0 && (
            <div>
              <p className="mb-1.5 text-xs font-semibold text-slate-700">Causas prováveis</p>
              <ul className="space-y-1">
                {sugestao.causas_provaveis.map((c, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-slate-600">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-violet-400" />
                    {c}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {sugestao.passos_recomendados.length > 0 && (
            <div>
              <p className="mb-1.5 text-xs font-semibold text-slate-700">Passos recomendados</p>
              <ol className="space-y-1.5">
                {sugestao.passos_recomendados.map((p, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-slate-600">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-violet-100 text-[10px] font-bold text-violet-600">
                      {i + 1}
                    </span>
                    {p}
                  </li>
                ))}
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

          {sugestao.baseado_no_historico && (
            <div className="flex items-start gap-2 rounded-xl border border-slate-200 px-3.5 py-3 text-sm text-slate-600">
              <History size={14} className="mt-0.5 shrink-0 text-slate-400" />
              {sugestao.baseado_no_historico}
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
