import { useEffect, useMemo, useState } from "react";
import { Loader2, Mail, Building2, Factory, Circle, CircleCheck } from "lucide-react";

import { cn } from "@/lib/utils";
import { notify } from "@/lib/notify";
import { listarContatosSite, marcarContatoSiteComoLido } from "@/modules/contatoSite/contatoSiteService";
import type { ContatoSite, OrigemContatoSite } from "@/modules/contatoSite/contatoSiteTypes";

const ROTULO_ORIGEM: Record<OrigemContatoSite, string> = {
  zdm: "ZDM Solutions",
  mymaq: "MyMaq360",
};

const ROTULO_INTENT: Record<string, string> = {
  demo: "Demonstração",
  orcamento: "Orçamento",
};

function formatarData(iso: string): string {
  return new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

/** Leads recebidos pelo formulário de contato do site institucional
 * (zdmsolutions.com.br) — só o ADMIN vê, é comercial da ZDM, não dado
 * operacional de cliente do sistema. */
export default function ContatosSite() {
  const [contatos, setContatos] = useState<ContatoSite[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [filtroOrigem, setFiltroOrigem] = useState<"todas" | OrigemContatoSite>("todas");
  const [soNaoLidos, setSoNaoLidos] = useState(false);
  const [alterando, setAlterando] = useState<number | null>(null);

  async function carregar() {
    setCarregando(true);
    try {
      setContatos(await listarContatosSite());
    } catch (e) {
      notify.error(e instanceof Error ? e.message : "Erro ao carregar contatos do site");
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregar();
  }, []);

  const filtrados = useMemo(() => {
    return contatos.filter((c) => {
      const casaOrigem = filtroOrigem === "todas" || c.origem === filtroOrigem;
      const casaLido = !soNaoLidos || !c.lido;
      return casaOrigem && casaLido;
    });
  }, [contatos, filtroOrigem, soNaoLidos]);

  const totalNaoLidos = contatos.filter((c) => !c.lido).length;

  async function alternarLido(c: ContatoSite) {
    const novo = !c.lido;
    setAlterando(c.id);
    try {
      const atualizado = await marcarContatoSiteComoLido(c.id, novo);
      setContatos((prev) => prev.map((x) => (x.id === c.id ? atualizado : x)));
    } catch (e) {
      notify.error(e instanceof Error ? e.message : "Erro ao atualizar contato");
    } finally {
      setAlterando(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Contatos do site</h1>
          <p className="text-sm text-slate-500">
            Mensagens recebidas pelo formulário do site institucional (zdmsolutions.com.br).
          </p>
        </div>
        <span className="inline-flex w-fit items-center gap-2 rounded-lg bg-blue-50 px-3 py-1.5 text-blue-700">
          <Mail size={15} />
          <span className="text-base font-bold tabular-nums">{totalNaoLidos}</span>
          <span className="text-xs text-blue-600/70">não lido(s) / {contatos.length} no total</span>
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            ["todas", "Todas as origens"],
            ["zdm", "ZDM Solutions"],
            ["mymaq", "MyMaq360"],
          ] as const
        ).map(([valor, rotulo]) => (
          <button
            key={valor}
            type="button"
            onClick={() => setFiltroOrigem(valor)}
            className={cn(
              "rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
              filtroOrigem === valor
                ? "bg-slate-800 text-white"
                : "border border-slate-200 bg-white text-slate-600 hover:border-slate-300"
            )}
          >
            {rotulo}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setSoNaoLidos((v) => !v)}
          className={cn(
            "rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
            soNaoLidos
              ? "bg-blue-600 text-white"
              : "border border-slate-200 bg-white text-slate-600 hover:border-slate-300"
          )}
        >
          Só não lidos
        </button>
      </div>

      {carregando ? (
        <div className="flex items-center justify-center gap-2 py-16 text-slate-400">
          <Loader2 size={16} className="animate-spin" />
          <span className="text-sm">Carregando...</span>
        </div>
      ) : filtrados.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white py-16 text-slate-400">
          <Mail size={26} />
          <p className="text-sm">Nenhum contato encontrado.</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtrados.map((c) => (
            <div
              key={c.id}
              className={cn(
                "rounded-xl border bg-white p-4 shadow-sm",
                !c.lido ? "border-blue-200 bg-blue-50/30" : "border-slate-200"
              )}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <span
                    className={cn(
                      "flex size-9 shrink-0 items-center justify-center rounded-lg",
                      c.origem === "zdm" ? "bg-slate-100 text-slate-600" : "bg-emerald-50 text-emerald-600"
                    )}
                  >
                    <Factory size={16} />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-sm font-semibold text-slate-800">{c.nome}</p>
                      {c.empresa && (
                        <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                          <Building2 size={11} /> {c.empresa}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500">
                      <a href={`mailto:${c.email}`} className="hover:underline">{c.email}</a>
                      {" · "}
                      {ROTULO_ORIGEM[c.origem]}
                      {c.intent && ` · ${ROTULO_INTENT[c.intent] ?? c.intent}`}
                      {" · "}
                      {formatarData(c.criado_em)}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => alternarLido(c)}
                  disabled={alterando === c.id}
                  title={c.lido ? "Marcar como não lido" : "Marcar como lido"}
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors disabled:opacity-60",
                    c.lido
                      ? "border-slate-200 bg-white text-slate-500 hover:border-slate-300"
                      : "border-blue-200 bg-blue-50 text-blue-700 hover:border-blue-300"
                  )}
                >
                  {alterando === c.id ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : c.lido ? (
                    <CircleCheck size={13} />
                  ) : (
                    <Circle size={13} />
                  )}
                  {c.lido ? "Lido" : "Não lido"}
                </button>
              </div>

              <p className="mt-3 whitespace-pre-wrap text-sm text-slate-700">{c.mensagem}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
