import { useEffect, useMemo, useState, type MouseEvent } from "react";
import { Link } from "react-router-dom";
import { ClipboardList, Download, Loader2, ChevronDown, ChevronUp, TriangleAlert, Wrench, Cog, Rows3 } from "lucide-react";

import { cn } from "@/lib/utils";
import { notify } from "@/lib/notify";
import { baixarArquivo } from "@/lib/baixarArquivo";
import { agruparPorMaquina } from "@/lib/agruparPorMaquina";
import { usePermissoes } from "@/modules/permissoes/usePermissoes";
import { getStatusStyle } from "@/modules/ordemServico/ordemServicoDetails/osDetailsHelpers";
import { abrirOsDaResposta, getInspecao, getInspecoes } from "@/modules/inspecao/inspecaoService";
import { gerarPdfInspecao } from "@/modules/inspecao/inspecaoFichaPdf";
import type { Inspecao, InspecaoResposta } from "@/modules/inspecao/inspecaoTypes";

const ROTULO_RESPOSTA: Record<string, { label: string; className: string }> = {
  ok: { label: "OK", className: "bg-emerald-100 text-emerald-700" },
  nao_ok: { label: "NÃO OK", className: "bg-red-100 text-red-700" },
  nao_se_aplica: { label: "N/A", className: "bg-slate-100 text-slate-500" },
};

function formatarData(iso: string): string {
  return new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

/** Mostra a etapa atual da O.S. vinculada (ou, se já finalizada, deixa
 * explícito que aquela não conformidade foi corrigida) — visível pra
 * qualquer um que acesse o histórico, inclusive quem não tem permissão de
 * abrir O.S. (ex.: um técnico de segurança do trabalho fiscalizando só
 * precisa VER o que foi corrigido, não precisa poder abrir uma O.S. nova).
 * Link direto pra O.S. completa, que já mostra resolução/data/motivo. */
function OsStatusBadge({ osId, status }: { osId: number; status?: string | null }) {
  const estilo = getStatusStyle(status);
  const Icone = estilo.icon;
  const finalizada = String(status ?? "").toUpperCase() === "FINALIZADA";
  const rotulo = finalizada ? "Corrigido" : estilo.label;

  return (
    <Link
      to={`/ordens-servico/${osId}`}
      title={finalizada ? "Não conformidade corrigida — ver O.S. completa" : `O.S. #${osId} — ${estilo.label}`}
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold transition-colors hover:brightness-95",
        estilo.badge
      )}
    >
      <Icone size={11} /> {rotulo} · #{osId}
    </Link>
  );
}

function LinhaResposta({ resposta, podeAbrirOs, onAberto }: { resposta: InspecaoResposta; podeAbrirOs: boolean; onAberto: () => void }) {
  const [abrindo, setAbrindo] = useState(false);
  const estilo = ROTULO_RESPOSTA[resposta.resposta];

  async function abrir() {
    setAbrindo(true);
    try {
      await abrirOsDaResposta(resposta.id);
      notify.success("O.S. aberta a partir desse item");
      onAberto();
    } catch (e) {
      notify.error(e instanceof Error ? e.message : "Erro ao abrir O.S.");
    } finally {
      setAbrindo(false);
    }
  }

  return (
    <div className="flex flex-wrap items-start justify-between gap-2 border-t border-slate-100 py-2 first:border-t-0">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold", estilo.className)}>
            {estilo.label}
          </span>
          <p className="truncate text-sm text-slate-700">{resposta.pergunta}</p>
        </div>
        {resposta.observacao && <p className="mt-0.5 text-xs text-slate-500">{resposta.observacao}</p>}

        {!!resposta.anexos?.length && (
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {resposta.anexos.map((anexo) => (
              <a
                key={anexo.id}
                href={anexo.url_arquivo}
                target="_blank"
                rel="noopener noreferrer"
                title={`Ver foto: ${anexo.nome_arquivo}`}
                className="block size-12 shrink-0 overflow-hidden rounded-lg border border-slate-200 hover:border-blue-300"
              >
                <img src={anexo.url_arquivo} alt={anexo.nome_arquivo} className="size-full object-cover" />
              </a>
            ))}
          </div>
        )}
      </div>

      {resposta.resposta === "nao_ok" && (
        resposta.ordem_servico_id ? (
          // visível pra qualquer um (fiscalização inclusive), não só quem pode abrir O.S.
          <OsStatusBadge osId={resposta.ordem_servico_id} status={resposta.os_status} />
        ) : podeAbrirOs ? (
          <button
            type="button"
            onClick={abrir}
            disabled={abrindo}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2 py-1 text-[11px] font-medium text-red-700 hover:border-red-300 disabled:opacity-60"
          >
            {abrindo ? <Loader2 size={11} className="animate-spin" /> : <Wrench size={11} />}
            Abrir O.S.
          </button>
        ) : null
      )}
    </div>
  );
}

function CardInspecao({ inspecao, podeAbrirOs }: { inspecao: Inspecao; podeAbrirOs: boolean }) {
  const [aberto, setAberto] = useState(false);
  const [detalhe, setDetalhe] = useState<Inspecao | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [baixando, setBaixando] = useState(false);

  async function carregarDetalhe(): Promise<Inspecao> {
    if (detalhe) return detalhe;
    const carregado = await getInspecao(inspecao.id);
    setDetalhe(carregado);
    return carregado;
  }

  async function alternar() {
    if (aberto) {
      setAberto(false);
      return;
    }
    setAberto(true);
    if (!detalhe) {
      setCarregando(true);
      try {
        await carregarDetalhe();
      } catch (e) {
        notify.error(e instanceof Error ? e.message : "Erro ao carregar inspeção");
      } finally {
        setCarregando(false);
      }
    }
  }

  async function baixarPdf(e: MouseEvent) {
    e.stopPropagation();
    setBaixando(true);
    try {
      const completa = await carregarDetalhe();
      const pdf = await gerarPdfInspecao(completa);
      baixarArquivo(pdf, `Inspecao-${inspecao.id}.pdf`);
    } catch (err) {
      notify.error(err instanceof Error ? err.message : "Erro ao gerar PDF");
    } finally {
      setBaixando(false);
    }
  }

  const temReprovados = (inspecao.total_reprovados ?? 0) > 0;

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex w-full items-center justify-between gap-2 p-3.5">
        <button type="button" onClick={alternar} className="flex min-w-0 flex-1 items-center gap-3 text-left">
          <span
            className={cn(
              "flex size-9 shrink-0 items-center justify-center rounded-lg",
              temReprovados ? "bg-red-50 text-red-600" : "bg-emerald-50 text-emerald-600"
            )}
          >
            {temReprovados ? <TriangleAlert size={16} /> : <ClipboardList size={16} />}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-slate-800">{inspecao.maquina_nome}</p>
            <p className="truncate text-xs text-slate-500">
              {inspecao.modelo_nome} · {formatarData(inspecao.criado_em)}
              {temReprovados && ` · ${inspecao.total_reprovados} reprovado(s)`}
            </p>
          </div>
        </button>
        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={baixarPdf}
            disabled={baixando}
            title="Baixar PDF da inspeção"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
          >
            {baixando ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}
          </button>
          <button type="button" onClick={alternar} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100">
            {aberto ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>
        </div>
      </div>

      {aberto && (
        <div className="border-t border-slate-100 px-3.5 pb-3.5">
          {carregando ? (
            <div className="flex items-center justify-center gap-2 py-6 text-slate-400">
              <Loader2 size={14} className="animate-spin" />
              <span className="text-xs">Carregando...</span>
            </div>
          ) : (
            detalhe?.respostas?.map((r) => (
              <LinhaResposta
                key={r.id}
                resposta={r}
                podeAbrirOs={podeAbrirOs}
                onAberto={() => getInspecao(inspecao.id).then(setDetalhe)}
              />
            ))
          )}
        </div>
      )}
    </div>
  );
}

function CardMaquina({ grupo, podeAbrirOs }: { grupo: { maquina_nome: string; itens: Inspecao[] }; podeAbrirOs: boolean }) {
  const [aberto, setAberto] = useState(false);
  const totalReprovados = grupo.itens.reduce((soma, i) => soma + (i.total_reprovados ?? 0), 0);
  const temReprovados = totalReprovados > 0;
  const ultima = grupo.itens[0];

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <button type="button" onClick={() => setAberto((v) => !v)} className="flex w-full items-center justify-between gap-3 p-3.5 text-left">
        <div className="flex min-w-0 items-center gap-3">
          <span
            className={cn(
              "flex size-9 shrink-0 items-center justify-center rounded-lg",
              temReprovados ? "bg-red-50 text-red-600" : "bg-emerald-50 text-emerald-600"
            )}
          >
            {temReprovados ? <TriangleAlert size={16} /> : <Cog size={16} />}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-slate-800">{grupo.maquina_nome}</p>
            <p className="truncate text-xs text-slate-500">
              {grupo.itens.length} inspeção{grupo.itens.length === 1 ? "" : "ões"} no período · última em {formatarData(ultima.criado_em)}
              {temReprovados && ` · ${totalReprovados} reprovado(s) no total`}
            </p>
          </div>
        </div>
        {aberto ? <ChevronUp size={16} className="shrink-0 text-slate-400" /> : <ChevronDown size={16} className="shrink-0 text-slate-400" />}
      </button>

      {aberto && (
        <div className="space-y-2.5 border-t border-slate-100 bg-slate-50/60 p-3">
          {grupo.itens.map((i) => (
            <CardInspecao key={i.id} inspecao={i} podeAbrirOs={podeAbrirOs} />
          ))}
        </div>
      )}
    </div>
  );
}

/** Histórico de inspeções realizadas — lista + detalhe de cada checklist
 * preenchido, com botão pra abrir O.S. em cima de um item reprovado. */
export default function InspecaoHistorico() {
  const { pode } = usePermissoes();
  const podeAbrirOs = pode("inspecao.abrir_os");

  const [inspecoes, setInspecoes] = useState<Inspecao[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [soReprovadas, setSoReprovadas] = useState(false);
  // "por máquina" é o padrão: a mesma máquina costuma aparecer várias vezes
  // seguidas numa lista só cronológica (reinspeção no mesmo dia, por
  // exemplo), o que dificulta ver o histórico de UMA máquina específica.
  const [visao, setVisao] = useState<"maquina" | "cronologico">("maquina");

  async function carregar() {
    setCarregando(true);
    try {
      setInspecoes(await getInspecoes());
    } catch (e) {
      notify.error(e instanceof Error ? e.message : "Erro ao carregar inspeções");
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregar();
  }, []);

  const filtradas = useMemo(
    () => (soReprovadas ? inspecoes.filter((i) => (i.total_reprovados ?? 0) > 0) : inspecoes),
    [inspecoes, soReprovadas]
  );

  const porMaquina = useMemo(() => agruparPorMaquina(filtradas), [filtradas]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-500">
          {visao === "maquina" ? "Inspeções de segurança agrupadas por máquina." : "Inspeções de segurança já realizadas, mais recentes primeiro."}
        </p>
        <div className="flex items-center gap-2">
          <div className="flex rounded-lg border border-slate-200 bg-white p-0.5">
            <button
              type="button"
              onClick={() => setVisao("maquina")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                visao === "maquina" ? "bg-blue-600 text-white shadow-sm" : "text-slate-500 hover:text-slate-700"
              )}
            >
              <Cog size={13} /> Por máquina
            </button>
            <button
              type="button"
              onClick={() => setVisao("cronologico")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                visao === "cronologico" ? "bg-blue-600 text-white shadow-sm" : "text-slate-500 hover:text-slate-700"
              )}
            >
              <Rows3 size={13} /> Cronológico
            </button>
          </div>
          <button
            type="button"
            onClick={() => setSoReprovadas((v) => !v)}
            className={cn(
              "rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
              soReprovadas ? "bg-red-600 text-white" : "border border-slate-200 bg-white text-slate-600 hover:border-slate-300"
            )}
          >
            Só com reprovados
          </button>
        </div>
      </div>

      {carregando ? (
        <div className="flex items-center justify-center gap-2 py-16 text-slate-400">
          <Loader2 size={16} className="animate-spin" />
          <span className="text-sm">Carregando...</span>
        </div>
      ) : filtradas.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white py-16 text-slate-400">
          <ClipboardList size={26} />
          <p className="text-sm">Nenhuma inspeção encontrada.</p>
        </div>
      ) : visao === "maquina" ? (
        <div className="space-y-2.5">
          {porMaquina.map((grupo) => (
            <CardMaquina key={grupo.maquina_id} grupo={grupo} podeAbrirOs={podeAbrirOs} />
          ))}
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtradas.map((i) => (
            <CardInspecao key={i.id} inspecao={i} podeAbrirOs={podeAbrirOs} />
          ))}
        </div>
      )}
    </div>
  );
}
