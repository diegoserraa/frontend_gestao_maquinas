import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ChevronLeft, Download, FileDown, HardHat, Loader2, ShieldCheck, Clock, AlertTriangle, User, CheckCircle2 } from "lucide-react";

import { cn } from "@/lib/utils";
import { notify } from "@/lib/notify";
import { baixarArquivo } from "@/lib/baixarArquivo";
import { usePermissoes } from "@/modules/permissoes/usePermissoes";
import { getColaborador, getConformidade, getEntregas } from "@/modules/epi/epiService";
import { gerarPdfFichaEpi } from "@/modules/epi/epiFichaPdf";
import { baixarTudoDoColaborador } from "@/modules/epi/colaboradorExport";
import { itensAtuais, somarQuantidade } from "@/modules/epi/epiStatus";
import { ChipConformidade } from "@/components/epi/ChipConformidade";
import type { Colaborador, ConformidadeColaborador, EpiEntrega } from "@/modules/epi/epiTypes";
import { EntregaEpiModal } from "@/components/modals/epi/EntregaEpiModal";

function formatarData(iso: string): string {
  return new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" });
}

/** `ehAtual` = esse item é o mais recente do seu tipo (não foi "aposentado"
 * por uma troca mais nova) — só ele mostra selo de vencimento; um item
 * antigo já reposto fica sem selo (não é mais o que vale). */
function statusItem(item: EpiEntrega["itens"][number], ehAtual: boolean): { label: string; className: string } | null {
  if (item.cancelada_em) return { label: "Cancelado", className: "bg-slate-100 text-slate-500" };
  if (!ehAtual) return null;
  if (!item.proxima_troca_em) return null;
  const dias = Math.ceil((new Date(item.proxima_troca_em).getTime() - Date.now()) / 86_400_000);
  if (dias < 0) return { label: `Vencido há ${Math.abs(dias)}d`, className: "bg-red-50 text-red-700" };
  if (dias <= 15) return { label: `Vence em ${dias}d`, className: "bg-amber-50 text-amber-700" };
  return { label: "Em dia", className: "bg-emerald-50 text-emerald-700" };
}

export default function ColaboradorPerfil() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { pode } = usePermissoes();
  const podeEntregar = pode("epi.registrar_entrega");

  const [colaborador, setColaborador] = useState<Colaborador | null>(null);
  const [entregas, setEntregas] = useState<EpiEntrega[]>([]);
  const [conformidade, setConformidade] = useState<ConformidadeColaborador | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [baixandoTudo, setBaixandoTudo] = useState(false);
  const [baixandoFichaId, setBaixandoFichaId] = useState<number | null>(null);
  const [entregaAberta, setEntregaAberta] = useState(false);

  // mostrarCarregando=false é usado pra recarregar em silêncio depois de uma
  // entrega (onRegistrada) — a página tem um "if (carregando) return
  // <Spinner/>" logo abaixo, e esse early-return desmonta a página inteira
  // (modal de entrega incluso) enquanto ele está true. Se recarregássemos
  // com o spinner ligado ali, o modal some da tela no meio da entrega e
  // remonta do zero (voltando pro passo 1) quando a página volta — é esse o
  // "o modal reabre sozinho" que o usuário reportou.
  async function carregar(mostrarCarregando = true) {
    if (!id) return;
    if (mostrarCarregando) setCarregando(true);
    try {
      const [c, lista] = await Promise.all([getColaborador(Number(id)), getEntregas({ colaboradorId: Number(id) })]);
      setColaborador(c);
      setEntregas(lista);
      if (c.grupo_id) {
        getConformidade(Number(id))
          .then((reg) => setConformidade(reg[0] ?? null))
          .catch(() => setConformidade(null));
      } else {
        setConformidade(null);
      }
    } catch (e) {
      notify.error(e instanceof Error ? e.message : "Erro ao carregar colaborador");
    } finally {
      if (mostrarCarregando) setCarregando(false);
    }
  }

  useEffect(() => {
    carregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // só o item mais recente de cada tipo conta — um já reposto não é mais "o que vale"
  const atuais = useMemo(() => itensAtuais(entregas), [entregas]);
  const idsAtuais = useMemo(() => new Set(atuais.map((i) => i.id)), [atuais]);

  // o que falta/venceu segundo o GHE — pré-marcado automaticamente em
  // QUALQUER entrega (botão "Entregar EPI" ou "Resolver pendência", não tem
  // mais diferença de comportamento entre os dois), pra não exigir que a
  // pessoa lembre de cabeça o que o grupo do colaborador exige
  const tiposPendentes = useMemo(
    () => conformidade?.itens.filter((i) => i.status !== "ok").map((i) => i.tipo_id) ?? [],
    [conformidade]
  );

  const stats = useMemo(() => {
    const vencidos = atuais.filter((i) => i.proxima_troca_em && new Date(i.proxima_troca_em).getTime() < Date.now());
    const ultima = entregas[0]?.criado_em;
    // soma de verdade (2 luvas + 2 capacetes = 4), não contagem de tipos
    return { itensEmMaos: somarQuantidade(atuais), vencidos: somarQuantidade(vencidos), ultima };
  }, [atuais, entregas]);

  async function baixarTudo() {
    if (!colaborador) return;
    setBaixandoTudo(true);
    try {
      await baixarTudoDoColaborador(colaborador, entregas);
    } catch (e) {
      notify.error(e instanceof Error ? e.message : "Erro ao gerar exportação");
    } finally {
      setBaixandoTudo(false);
    }
  }

  async function baixarFicha(entrega: EpiEntrega) {
    setBaixandoFichaId(entrega.id);
    try {
      const pdf = await gerarPdfFichaEpi(entrega);
      baixarArquivo(pdf, `ficha-epi-${entrega.id}.pdf`);
    } catch (e) {
      notify.error(e instanceof Error ? e.message : "Erro ao gerar a ficha");
    } finally {
      setBaixandoFichaId(null);
    }
  }

  if (carregando) {
    return (
      <div className="flex items-center justify-center gap-2 py-24 text-slate-400">
        <Loader2 size={16} className="animate-spin" />
        <span className="text-sm">Carregando...</span>
      </div>
    );
  }

  if (!colaborador) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white py-16 text-slate-400">
        <User size={26} />
        <p className="text-sm">Colaborador não encontrado.</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <button
        type="button"
        onClick={() => navigate("/epi/colaboradores")}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-700"
      >
        <ChevronLeft size={16} /> Colaboradores
      </button>

      {/* Cabeçalho de identidade */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="h-16 bg-gradient-to-r from-[#16244A] to-[#1e3a6e]" />
        <div className="flex flex-col gap-4 px-5 pb-5 sm:flex-row sm:items-end sm:gap-5 sm:px-6">
          <div className="-mt-10 shrink-0">
            {colaborador.foto_url ? (
              <img src={colaborador.foto_url} alt={colaborador.nome} className="size-24 rounded-2xl border-4 border-white object-cover shadow-md" />
            ) : (
              <span className="flex size-24 items-center justify-center rounded-2xl border-4 border-white bg-slate-100 text-slate-300 shadow-md">
                <User size={36} />
              </span>
            )}
          </div>

          <div className="min-w-0 flex-1 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-xl font-bold text-slate-900">{colaborador.nome}</h1>
              <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-semibold", colaborador.ativo ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500")}>
                {colaborador.ativo ? "Ativo" : "Inativo"}
              </span>
            </div>
            <p className="truncate text-sm text-slate-500">
              {[colaborador.matricula ? `Matrícula ${colaborador.matricula}` : null, colaborador.cargo, colaborador.setor, colaborador.grupo_nome]
                .filter(Boolean)
                .join(" · ") || "-"}
            </p>
          </div>

          <div className="flex w-full flex-col gap-2 pb-1 sm:w-auto sm:shrink-0 sm:flex-row sm:flex-wrap">
            {podeEntregar && colaborador.ativo && (
              <button
                type="button"
                onClick={() => setEntregaAberta(true)}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 hover:border-blue-300 sm:w-auto"
              >
                <HardHat size={14} /> Entregar EPI
              </button>
            )}
            <button
              type="button"
              onClick={baixarTudo}
              disabled={baixandoTudo || entregas.length === 0}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 px-3 py-2 text-xs font-semibold text-white shadow-sm disabled:opacity-50 sm:w-auto"
              title="Baixa todas as fichas assinadas num .zip, pronto pra fiscalização"
            >
              {baixandoTudo ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
              Baixar tudo
            </button>
          </div>
        </div>
      </div>

      {/* Resumo rápido — ícone em cima e texto centralizado no mobile (nada
          de truncar "04 de dez..." sem dar pra ler), vira linha normal a
          partir do sm, mesmo padrão já usado em Epi/Conformidade.tsx */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <div className="flex flex-col items-center gap-1 rounded-xl border border-slate-200 bg-white p-3 text-center shadow-sm sm:flex-row sm:items-center sm:gap-2 sm:p-4 sm:text-left">
          <div className="flex items-center gap-1.5 text-slate-400 sm:flex-col sm:items-start sm:gap-0">
            <ShieldCheck size={15} className="shrink-0" />
            <span className="text-[11px] font-medium leading-tight sm:text-xs">Itens em mãos</span>
          </div>
          <p className="text-xl font-bold leading-tight text-slate-900 sm:mt-1.5 sm:text-2xl">{stats.itensEmMaos}</p>
        </div>
        <div className="flex flex-col items-center gap-1 rounded-xl border border-slate-200 bg-white p-3 text-center shadow-sm sm:flex-row sm:items-center sm:gap-2 sm:p-4 sm:text-left">
          <div className={cn("flex items-center gap-1.5 sm:flex-col sm:items-start sm:gap-0", stats.vencidos > 0 ? "text-red-400" : "text-slate-400")}>
            <AlertTriangle size={15} className="shrink-0" />
            <span className="text-[11px] font-medium leading-tight sm:text-xs">Vencidos</span>
          </div>
          <p className={cn("text-xl font-bold leading-tight sm:mt-1.5 sm:text-2xl", stats.vencidos > 0 ? "text-red-600" : "text-slate-900")}>
            {stats.vencidos}
          </p>
        </div>
        <div className="flex flex-col items-center gap-1 rounded-xl border border-slate-200 bg-white p-3 text-center shadow-sm sm:flex-row sm:items-center sm:gap-2 sm:p-4 sm:text-left">
          <div className="flex items-center gap-1.5 text-slate-400 sm:flex-col sm:items-start sm:gap-0">
            <Clock size={15} className="shrink-0" />
            <span className="text-[11px] font-medium leading-tight sm:text-xs">Última entrega</span>
          </div>
          <p className="text-sm font-bold leading-tight text-slate-900 sm:mt-1.5 sm:text-lg">{stats.ultima ? formatarData(stats.ultima) : "-"}</p>
        </div>
      </div>

      {/* Conformidade do GHE — só aparece se o colaborador tiver grupo definido */}
      {conformidade && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-slate-700">Conformidade do grupo ({colaborador.grupo_nome})</p>
            {conformidade.completo ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                <CheckCircle2 size={11} /> Completo
              </span>
            ) : (
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-semibold text-red-700">
                  <AlertTriangle size={11} /> Com pendência
                </span>
                {podeEntregar && colaborador.ativo && (
                  <button
                    type="button"
                    onClick={() => setEntregaAberta(true)}
                    className="hidden rounded-lg bg-red-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-red-700 sm:inline-flex sm:items-center"
                  >
                    Resolver pendência
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="mt-2 flex flex-wrap gap-1.5">
            {conformidade.itens.map((i) => (
              <ChipConformidade key={i.tipo_id} tipo_nome={i.tipo_nome} status={i.status} />
            ))}
          </div>

          {/* no mobile a versão de cima (espremida ao lado do badge) vira só
              o badge; o botão de ação ganha a linha toda e mais destaque, no
              fim do card (depois dos chips), pra não passar batido numa tela
              pequena */}
          {!conformidade.completo && podeEntregar && colaborador.ativo && (
            <button
              type="button"
              onClick={() => setEntregaAberta(true)}
              className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 px-4 py-2 text-sm font-bold text-white shadow-sm shadow-red-200 sm:hidden"
            >
              <AlertTriangle size={16} /> Resolver pendência
            </button>
          )}
        </div>
      )}

      {/* Histórico completo */}
      <div>
        <p className="mb-2 text-sm font-semibold text-slate-700">Histórico de entregas</p>

        {entregas.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white py-12 text-slate-400">
            <HardHat size={24} />
            <p className="text-sm">Nenhuma entrega registrada ainda.</p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {entregas.map((entrega) => (
              <div key={entrega.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-medium text-slate-400">{formatarData(entrega.criado_em)} · entregue por {entrega.entregue_por_nome}</p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {entrega.itens.map((item) => {
                        const status = statusItem(item, idsAtuais.has(item.id));
                        return (
                          <span key={item.id} className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs text-slate-700">
                            {item.quantidade}× {item.tipo_nome}
                            {status && <span className={cn("rounded-full px-1.5 py-0.5 text-[9px] font-semibold", status.className)}>{status.label}</span>}
                          </span>
                        );
                      })}
                    </div>
                    <p className="mt-1.5 text-xs text-slate-400">
                      {entrega.treinamento_realizado ? "Treinamento registrado" : "Sem treinamento registrado"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => baixarFicha(entrega)}
                    disabled={baixandoFichaId === entrega.id}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:border-blue-300 hover:text-blue-600 disabled:opacity-50"
                  >
                    {baixandoFichaId === entrega.id ? <Loader2 size={12} className="animate-spin" /> : <FileDown size={12} />}
                    Ficha
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <EntregaEpiModal
        open={entregaAberta}
        onClose={() => setEntregaAberta(false)}
        colaboradorInicial={colaborador}
        tiposParaPreSelecionar={tiposPendentes.length > 0 ? tiposPendentes : undefined}
        onRegistrada={() => carregar(false)}
      />
    </div>
  );
}
