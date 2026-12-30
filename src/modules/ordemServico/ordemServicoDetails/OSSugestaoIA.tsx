import { useState } from "react";
import { Sparkles, Loader2, AlertTriangle, ShieldAlert, History, ExternalLink, Wrench } from "lucide-react";

import { gerarSugestaoIA, type SugestaoIA } from "@/modules/ordemServico/ordemServicoService";

type Props = {
  osId: number;
};

/** Sugestão de diagnóstico por IA — sempre sob demanda (botão), nunca
 * dispara sozinha ao abrir a tela: cada geração custa uma chamada de API
 * + buscas na web. Combina o histórico de O.S. dessa máquina com uma
 * pesquisa na web pra sugerir causas prováveis e passos de reparo. */
export function OSSugestaoIA({ osId }: Props) {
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

  return (
    <div className="bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Sparkles size={17} className="text-violet-500" />
          <h2 className="font-semibold text-slate-800 text-sm">Sugestão de diagnóstico por IA</h2>
        </div>

        {!sugestao && (
          <button
            type="button"
            onClick={gerar}
            disabled={carregando}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {carregando ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
            {carregando ? "Gerando..." : "Gerar sugestão"}
          </button>
        )}

        {sugestao && (
          <button
            type="button"
            onClick={gerar}
            disabled={carregando}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {carregando ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
            {carregando ? "Gerando..." : "Gerar novamente"}
          </button>
        )}
      </div>

      {!sugestao && !erro && !carregando && (
        <p className="mt-2 text-xs text-slate-400">
          Combina o histórico de manutenção dessa máquina com uma busca na web pra sugerir causas prováveis e passos de reparo.
        </p>
      )}

      {erro && (
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-100 bg-rose-50 px-3.5 py-3 text-xs text-rose-600">
          <AlertTriangle size={14} className="mt-0.5 shrink-0" />
          {erro}
        </div>
      )}

      {sugestao && (
        <div className="mt-4 space-y-4">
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
  );
}

export default OSSugestaoIA;
