import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  HardHat,
  Loader2,
  Minus,
  Plus,
  RotateCcw,
  Search,
  User,
  X,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { notify } from "@/lib/notify";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AssinaturaCanvas, type AssinaturaCanvasHandle } from "@/components/epi/AssinaturaCanvas";
import { CapturaFotoIdentidade, type CapturaFotoIdentidadeHandle } from "@/components/epi/CapturaFotoIdentidade";
import { normalizeAndCompressImage } from "@/lib/imageCompression";
import { uploadEpiEntregaAttachment } from "@/modules/attachment/attachmentService";
import {
  createEntrega,
  getColaboradores,
  getTipos,
  getUltimaEntregaDoColaborador,
} from "@/modules/epi/epiService";
import { MOTIVOS_ENTREGA } from "@/modules/epi/epiTypes";
import type { Colaborador, EpiEntrega, EpiTipo, MotivoEntregaEpi } from "@/modules/epi/epiTypes";

/** Mesmo texto (palavra por palavra) da constante TERMO_EPI_V1 do backend —
 * só pra exibição; o que vale de verdade é o snapshot que o servidor grava. */
const TERMO_EPI_TEXTO =
  "Declaro ter recebido o(s) Equipamento(s) de Proteção Individual (EPI) descrito(s) nesta ficha, " +
  "em perfeito estado de conservação, e estou ciente de que: (1) o uso é obrigatório durante toda a " +
  "jornada de trabalho na função a que se destina; (2) devo zelar pela guarda e conservação do(s) item(ns); " +
  "(3) devo comunicar imediatamente qualquer dano, extravio ou necessidade de troca.";

type Selecao = { quantidade: number; motivo: MotivoEntregaEpi };

type Passo = 0 | 1 | 2 | 3;

type Props = {
  open: boolean;
  onClose: () => void;
  /** pula a etapa 1 (quem recebe) direto pra etapa 2, já com esse colaborador. */
  colaboradorInicial?: Colaborador | null;
  /** ids dos tipos já vêm marcados ao abrir — pensado pra "Resolver pendência"
   * (vindo da Conformidade), onde a pessoa já sabe o que precisa entregar e
   * não devia ter que lembrar/adivinhar e marcar de novo manualmente. */
  tiposParaPreSelecionar?: number[];
  /** chamado depois de registrar com sucesso, pra quem estiver olhando o histórico atualizar a lista. */
  onRegistrada?: (entrega: EpiEntrega) => void;
};

export function EntregaEpiModal({ open, onClose, colaboradorInicial = null, tiposParaPreSelecionar, onRegistrada }: Props) {
  const [isMobile, setIsMobile] = useState(false);

  const [passo, setPasso] = useState<Passo>(0);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState<{ entrega: EpiEntrega; fotoComFalha: boolean } | null>(null);

  const [colaboradores, setColaboradores] = useState<Colaborador[]>([]);
  const [tipos, setTipos] = useState<EpiTipo[]>([]);
  const [busca, setBusca] = useState("");

  const [colaborador, setColaborador] = useState<Colaborador | null>(null);
  const [ultimaEntrega, setUltimaEntrega] = useState<EpiEntrega | null>(null);

  const [selecoes, setSelecoes] = useState<Record<number, Selecao>>({});
  const [treinamentoRealizado, setTreinamentoRealizado] = useState(false);
  const [foto, setFoto] = useState<File | null>(null);
  const [assinaturaVazia, setAssinaturaVazia] = useState(true);
  const [fotoIdentidadeVazia, setFotoIdentidadeVazia] = useState(true);
  const assinaturaRef = useRef<AssinaturaCanvasHandle>(null);
  const fotoIdentidadeRef = useRef<CapturaFotoIdentidadeHandle>(null);
  const inputFotoRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 1024);
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    if (!open) return;

    setErro(null);
    setEnviado(null);
    setEnviando(false);
    setBusca("");
    setSelecoes({});
    setTreinamentoRealizado(false);
    setFoto(null);
    setAssinaturaVazia(true);
    setFotoIdentidadeVazia(true);
    setColaborador(colaboradorInicial);
    setUltimaEntrega(null);
    setPasso(colaboradorInicial ? 1 : 0);
    setCarregando(true);

    (async () => {
      try {
        const [listaColaboradores, listaTipos] = await Promise.all([getColaboradores(), getTipos()]);
        setColaboradores(listaColaboradores.filter((c) => c.ativo));
        setTipos(listaTipos.filter((t) => t.ativo));

        if (colaboradorInicial) {
          const ultima = await getUltimaEntregaDoColaborador(colaboradorInicial.id).catch(() => null);
          setUltimaEntrega(ultima);

          if (tiposParaPreSelecionar?.length) {
            const novas: Record<number, Selecao> = {};
            for (const tipoId of tiposParaPreSelecionar) {
              const jaRecebeu = ultima?.itens.some((i) => i.tipo_id === tipoId);
              novas[tipoId] = { quantidade: 1, motivo: jaRecebeu ? "troca_desgaste" : "entrega_inicial" };
            }
            setSelecoes(novas);
          }
        }
      } catch (e) {
        setErro(e instanceof Error ? e.message : "Erro ao carregar dados do EPI");
      } finally {
        setCarregando(false);
      }
    })();
    // tiposParaPreSelecionar só importa no momento em que o modal abre — não
    // deve re-disparar o efeito (e apagar a seleção) se o array mudar de
    // referência num re-render do componente pai enquanto o modal já está aberto
    // colaboradorInicial é comparado pelo id, não pela referência do objeto:
    // depois de uma entrega bem-sucedida, o ColaboradorPerfil recarrega os
    // dados (pra atualizar a conformidade) e passa um objeto NOVO pra essa
    // mesma pessoa — se o efeito disparasse por referência, ele resetaria o
    // wizard (voltando pro passo 1) bem na hora em que o modal ainda está
    // aberto mostrando a tela de sucesso.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, colaboradorInicial?.id]);

  async function selecionarColaborador(c: Colaborador) {
    setColaborador(c);
    setSelecoes({});
    setUltimaEntrega(null);
    setPasso(1);
    try {
      const ultima = await getUltimaEntregaDoColaborador(c.id);
      setUltimaEntrega(ultima);
    } catch {
      // sem última entrega não bloqueia nada, só não mostra o atalho
    }
  }

  function repetirUltima() {
    if (!ultimaEntrega || ultimaEntrega.itens.length === 0) return;
    const novas: Record<number, Selecao> = {};
    for (const item of ultimaEntrega.itens) {
      if (item.tipo_id == null) continue;
      novas[item.tipo_id] = { quantidade: item.quantidade, motivo: "troca_desgaste" };
    }
    setSelecoes(novas);
    setPasso(2);
  }

  function toggleTipo(tipo: EpiTipo) {
    setSelecoes((prev) => {
      const copia = { ...prev };
      if (copia[tipo.id]) {
        delete copia[tipo.id];
        return copia;
      }
      const jaRecebeu = ultimaEntrega?.itens.some((i) => i.tipo_id === tipo.id);
      copia[tipo.id] = { quantidade: 1, motivo: jaRecebeu ? "troca_desgaste" : "entrega_inicial" };
      return copia;
    });
  }

  function ajustarQuantidade(tipoId: number, delta: number) {
    setSelecoes((prev) => {
      const atual = prev[tipoId];
      if (!atual) return prev;
      const nova = Math.min(99, Math.max(1, atual.quantidade + delta));
      return { ...prev, [tipoId]: { ...atual, quantidade: nova } };
    });
  }

  function mudarMotivo(tipoId: number, motivo: MotivoEntregaEpi) {
    setSelecoes((prev) => (prev[tipoId] ? { ...prev, [tipoId]: { ...prev[tipoId], motivo } } : prev));
  }

  async function selecionarFoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFoto(await normalizeAndCompressImage(file));
    e.target.value = "";
  }

  async function confirmar() {
    if (!colaborador) return;
    const dataUrl = assinaturaRef.current?.obterDataUrl();
    if (!dataUrl) {
      setErro("Assine antes de confirmar");
      return;
    }
    const fotoIdentidade = fotoIdentidadeRef.current?.obterDataUrl();
    if (!fotoIdentidade) {
      setErro("Capture a foto antes de confirmar");
      return;
    }

    setEnviando(true);
    setErro(null);
    try {
      const itens = Object.entries(selecoes).map(([tipoId, sel]) => ({
        tipo_id: Number(tipoId),
        quantidade: sel.quantidade,
        motivo: sel.motivo,
      }));

      const entrega = await createEntrega({
        colaborador_id: colaborador.id,
        treinamento_realizado: treinamentoRealizado,
        assinatura: dataUrl,
        foto_identidade: fotoIdentidade,
        itens,
      });

      let fotoComFalha = false;
      if (foto) {
        try {
          await uploadEpiEntregaAttachment(entrega.id, foto);
        } catch {
          fotoComFalha = true;
        }
      }

      onRegistrada?.(entrega);
      setEnviado({ entrega, fotoComFalha });
      setPasso(3);
    } catch (e) {
      notify.error(e instanceof Error ? e.message : "Erro ao registrar entrega");
    } finally {
      setEnviando(false);
    }
  }

  function registrarOutro() {
    setColaborador(null);
    setUltimaEntrega(null);
    setSelecoes({});
    setTreinamentoRealizado(false);
    setFoto(null);
    setAssinaturaVazia(true);
    setFotoIdentidadeVazia(true);
    setEnviado(null);
    setPasso(0);
  }

  const colaboradoresFiltrados = colaboradores.filter((c) => {
    const alvo = busca.trim().toLowerCase();
    if (!alvo) return true;
    return c.nome.toLowerCase().includes(alvo) || (c.matricula ?? "").toLowerCase().includes(alvo);
  });

  // matrícula batendo em cheio: mostra um cartão de confirmação com foto grande,
  // tipo "é esse aqui?" — isso que faz as vezes do crachá, sem precisar imprimir nada
  const buscaLimpa = busca.trim().toLowerCase();
  const matriculaConfirmada =
    buscaLimpa.length > 0 ? colaboradores.find((c) => (c.matricula ?? "").toLowerCase() === buscaLimpa) : undefined;

  const totalItens = Object.keys(selecoes).length;
  const podeAvancarParaAssinatura = totalItens > 0;
  const podeConfirmar = !assinaturaVazia && !fotoIdentidadeVazia && !enviando;

  const corpo = carregando ? (
    <div className="flex items-center justify-center gap-2 py-16 text-slate-400">
      <Loader2 size={16} className="animate-spin" />
      <span className="text-sm">Carregando...</span>
    </div>
  ) : erro && passo !== 2 ? (
    <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{erro}</div>
  ) : passo === 3 && enviado ? (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
        <Check size={24} />
      </span>
      <p className="font-semibold text-emerald-800">Entrega registrada com sucesso.</p>
      <p className="text-xs text-emerald-700">
        {enviado.entrega.itens.length} ite{enviado.entrega.itens.length === 1 ? "m" : "ns"} para {enviado.entrega.colaborador_nome}.
      </p>
      {enviado.fotoComFalha && <p className="text-xs text-amber-700">A foto não foi enviada, mas a entrega já está salva.</p>}
    </div>
  ) : passo === 0 ? (
    <div className="space-y-3">
      <div className="relative">
        <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Digite a matrícula ou o nome"
          inputMode="numeric"
          autoFocus
          className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 text-sm text-slate-700 outline-none focus:border-blue-400"
        />
      </div>

      {matriculaConfirmada && (
        <button
          type="button"
          onClick={() => selecionarColaborador(matriculaConfirmada)}
          className="flex w-full items-center gap-3 rounded-2xl border-2 border-blue-500 bg-blue-50/60 p-3 text-left shadow-sm"
        >
          {matriculaConfirmada.foto_url ? (
            <img src={matriculaConfirmada.foto_url} alt={matriculaConfirmada.nome} className="size-14 shrink-0 rounded-full border border-blue-200 object-cover" />
          ) : (
            <span className="flex size-14 shrink-0 items-center justify-center rounded-full border border-blue-200 bg-white text-blue-300">
              <User size={24} />
            </span>
          )}
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-semibold uppercase tracking-wide text-blue-600">É esse?</span>
            <span className="block truncate text-base font-bold text-slate-800">{matriculaConfirmada.nome}</span>
            <span className="block truncate text-xs text-slate-500">
              {[matriculaConfirmada.matricula, matriculaConfirmada.setor].filter(Boolean).join(" · ")}
            </span>
          </span>
          <ChevronRight size={18} className="shrink-0 text-blue-400" />
        </button>
      )}

      <div className="max-h-72 space-y-1.5 overflow-y-auto">
        {colaboradoresFiltrados.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-400">Nenhum colaborador encontrado.</p>
        ) : (
          colaboradoresFiltrados.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => selecionarColaborador(c)}
              className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-left text-sm hover:border-blue-300 hover:bg-blue-50/40"
            >
              <span className="min-w-0">
                <span className="block truncate font-medium text-slate-800">{c.nome}</span>
                {(c.matricula || c.setor) && (
                  <span className="block truncate text-xs text-slate-400">
                    {[c.matricula, c.setor].filter(Boolean).join(" · ")}
                  </span>
                )}
              </span>
              <ChevronRight size={15} className="shrink-0 text-slate-300" />
            </button>
          ))
        )}
      </div>
    </div>
  ) : passo === 1 ? (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
        <span className="min-w-0 text-sm font-medium text-slate-700">{colaborador?.nome}</span>
        {!colaboradorInicial && (
          <button type="button" onClick={() => setPasso(0)} className="shrink-0 text-xs font-medium text-blue-600 hover:underline">
            Trocar
          </button>
        )}
      </div>

      {!!tiposParaPreSelecionar?.length && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
          <AlertTriangle size={14} className="shrink-0" />
          <span>Já marcamos abaixo o que está pendente pra esse colaborador — confira e avance.</span>
        </div>
      )}

      {!!ultimaEntrega?.itens.length && (
        <button
          type="button"
          onClick={repetirUltima}
          className="flex w-full items-center gap-2.5 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-left hover:border-blue-300"
        >
          <RotateCcw size={16} className="shrink-0 text-blue-600" />
          <span className="min-w-0 text-xs text-blue-800">
            <span className="font-semibold">Repetir última entrega:</span>{" "}
            {ultimaEntrega.itens.map((i) => i.tipo_nome).join(", ")}
          </span>
        </button>
      )}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {tipos.map((tipo) => {
          const ativo = !!selecoes[tipo.id];
          return (
            <button
              key={tipo.id}
              type="button"
              onClick={() => toggleTipo(tipo)}
              className={cn(
                "rounded-xl border px-3 py-3 text-left text-xs font-semibold transition-all",
                ativo
                  ? "border-blue-600 bg-blue-600 text-white shadow-md"
                  : "border-slate-200 bg-white text-slate-700 hover:border-blue-300"
              )}
            >
              {tipo.nome}
            </button>
          );
        })}
      </div>

      {totalItens > 0 && (
        <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3">
          <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">Itens selecionados</p>
          {Object.entries(selecoes).map(([tipoIdStr, sel]) => {
            const tipoId = Number(tipoIdStr);
            const tipo = tipos.find((t) => t.id === tipoId);
            if (!tipo) return null;
            return (
              <div key={tipoId} className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 first:border-t-0 first:pt-0">
                <span className="text-sm font-medium text-slate-700">{tipo.nome}</span>
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1 rounded-lg border border-slate-200">
                    <button type="button" onClick={() => ajustarQuantidade(tipoId, -1)} className="flex size-7 items-center justify-center text-slate-500 hover:text-slate-700">
                      <Minus size={12} />
                    </button>
                    <span className="w-5 text-center text-xs font-semibold tabular-nums">{sel.quantidade}</span>
                    <button type="button" onClick={() => ajustarQuantidade(tipoId, 1)} className="flex size-7 items-center justify-center text-slate-500 hover:text-slate-700">
                      <Plus size={12} />
                    </button>
                  </div>
                  <select
                    value={sel.motivo}
                    onChange={(e) => mudarMotivo(tipoId, e.target.value as MotivoEntregaEpi)}
                    className="rounded-lg border border-slate-200 bg-white px-1.5 py-1 text-[11px] text-slate-600 outline-none"
                  >
                    {MOTIVOS_ENTREGA.map((m) => (
                      <option key={m.valor} value={m.valor}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  ) : (
    // passo === 2 (assinatura)
    <div className="space-y-3">
      <div className="rounded-xl border border-slate-200 bg-white p-3">
        <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-slate-400">Resumo</p>
        <ul className="space-y-1 text-sm text-slate-700">
          {Object.entries(selecoes).map(([tipoIdStr, sel]) => {
            const tipo = tipos.find((t) => t.id === Number(tipoIdStr));
            return (
              <li key={tipoIdStr}>
                {sel.quantidade}× {tipo?.nome} — {MOTIVOS_ENTREGA.find((m) => m.valor === sel.motivo)?.label}
              </li>
            );
          })}
        </ul>
      </div>

      <div className="max-h-28 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
        {TERMO_EPI_TEXTO}
      </div>

      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input
          type="checkbox"
          checked={treinamentoRealizado}
          onChange={(e) => setTreinamentoRealizado(e.target.checked)}
          className="size-4 rounded border-slate-300"
        />
        Treinamento sobre uso correto realizado
      </label>

      <div>
        <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-slate-400">Assinatura</p>
        <AssinaturaCanvas ref={assinaturaRef} onMudar={setAssinaturaVazia} />
      </div>

      <div>
        <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-slate-400">
          Foto de quem está recebendo (ao lado da assinatura, reforça a prova)
        </p>
        <CapturaFotoIdentidade ref={fotoIdentidadeRef} onMudar={(v) => setFotoIdentidadeVazia(!v)} />
      </div>

      <div>
        <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-slate-400">Foto dos itens entregues (opcional)</p>
        {foto ? (
          <div className="relative inline-block">
            <img src={URL.createObjectURL(foto)} alt="Foto dos itens" className="h-20 w-20 rounded-xl border border-slate-200 object-cover" />
            <button type="button" onClick={() => setFoto(null)} className="absolute -right-2 -top-2 flex size-6 items-center justify-center rounded-full bg-slate-800 text-white shadow">
              <X size={13} />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => inputFotoRef.current?.click()}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 px-3 py-2 text-xs font-medium text-slate-500 hover:border-blue-300 hover:text-blue-600 sm:w-auto"
          >
            <Camera size={14} /> Adicionar foto dos itens
          </button>
        )}
      </div>
      <input ref={inputFotoRef} type="file" accept="image/*" capture="environment" onChange={selecionarFoto} className="hidden" />

      {erro && <p className="text-xs text-red-600">{erro}</p>}
    </div>
  );

  const rodape =
    passo === 3 ? (
      <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button type="button" onClick={onClose} className={cn("rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-600 hover:border-slate-300", isMobile ? "h-12" : "h-9")}>
          Fechar
        </button>
        <button
          type="button"
          onClick={registrarOutro}
          className={cn(
            "inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-sm font-semibold text-white shadow-sm shadow-blue-200",
            isMobile ? "h-12" : "h-9 px-4"
          )}
        >
          Registrar para outro colaborador
        </button>
      </div>
    ) : carregando || (erro && passo !== 2) ? null : (
      <div className="flex w-full items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setPasso((p) => (p === 0 ? p : ((p - 1) as Passo)))}
          disabled={passo === 0}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-600 hover:border-slate-300 disabled:cursor-not-allowed disabled:opacity-40",
            isMobile ? "h-12" : "h-9"
          )}
        >
          <ChevronLeft size={16} /> Voltar
        </button>

        {passo === 1 ? (
          <button
            type="button"
            onClick={() => setPasso(2)}
            disabled={!podeAvancarParaAssinatura}
            className={cn(
              "inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-sm font-semibold text-white shadow-sm shadow-blue-200 disabled:opacity-60 disabled:shadow-none",
              isMobile ? "h-12 flex-1" : "h-9 px-4"
            )}
          >
            Próxima <ChevronRight size={16} />
          </button>
        ) : passo === 2 ? (
          <button
            type="button"
            onClick={confirmar}
            disabled={!podeConfirmar}
            className={cn(
              "inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-sm font-semibold text-white shadow-sm shadow-blue-200 disabled:opacity-60 disabled:shadow-none",
              isMobile ? "h-12 flex-1" : "h-9 px-4"
            )}
          >
            {enviando ? <Loader2 size={16} className="animate-spin" /> : null}
            Confirmar entrega
          </button>
        ) : null}
      </div>
    );

  const tituloDaEtapa = ["Quem recebe", "O que entregar", "Assinatura", "Pronto"][passo];

  if (isMobile) {
    return (
      <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
        <DialogContent
          showCloseButton={false}
          className="fixed inset-0 top-0 left-0 flex h-[100dvh] w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none border-0 p-0"
        >
          <DialogHeader className="shrink-0 flex-row items-center gap-3 space-y-0 border-b bg-gradient-to-b from-slate-50/80 to-white px-4 py-3 text-left sm:px-6">
            <div className="mx-auto flex w-full max-w-xl items-center gap-3">
              <button type="button" onClick={onClose} className="flex size-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100" aria-label="Cancelar">
                <ChevronLeft size={18} />
              </button>
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-sm shadow-blue-200">
                <HardHat size={16} />
              </span>
              <div className="min-w-0 flex-1">
                <DialogTitle className="truncate text-left text-sm font-semibold text-slate-900">Nova entrega de EPI</DialogTitle>
                <DialogDescription className="truncate text-left text-xs text-slate-500">{tituloDaEtapa}</DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="min-h-0 flex-1 overflow-y-auto bg-slate-50 p-4 sm:px-6">
            <div className="mx-auto w-full max-w-xl">{corpo}</div>
          </div>

          {rodape && (
            <div className="shrink-0 border-t border-slate-200 bg-white p-3 sm:px-6">
              <div className="mx-auto w-full max-w-xl">{rodape}</div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="flex max-h-[85vh] w-[95vw] flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:w-full sm:max-w-lg">
        <DialogHeader className="shrink-0 border-b bg-gradient-to-b from-slate-50/80 to-white px-6 pb-4 pt-6 text-left">
          <div className="flex items-center gap-3 pr-8">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-sm shadow-blue-200">
              <HardHat size={20} />
            </span>
            <div className="min-w-0">
              <DialogTitle className="text-left text-lg font-semibold">Nova entrega de EPI</DialogTitle>
              <DialogDescription className="text-left text-sm text-slate-500">{tituloDaEtapa}</DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto bg-slate-50/40 px-6 py-4">{corpo}</div>

        {rodape && <DialogFooter className="shrink-0 flex-row justify-between border-t bg-white px-6 py-3">{rodape}</DialogFooter>}
      </DialogContent>
    </Dialog>
  );
}
