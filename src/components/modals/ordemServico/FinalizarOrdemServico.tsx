import { useState, useEffect, useCallback } from "react";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";

import { AttachmentUploader } from "@/modules/attachment/attachmentUploader";
import type { ExistingAttachment } from "@/components/modals/machine/AdicionarEditarMachine";
import {
  getOSAttachments,
  uploadOSFechamentoAttachment,
} from "@/modules/attachment/attachmentService";
import { getPartners } from "@/modules/partner/partnerService";
import { notify } from "@/lib/notify";
import type { Partner } from "@/modules/partner/partnerTypes";
import { Loader2, Search, Building2, X as XIcon, Sparkles, Plus, Trash2, Receipt, Tag, Package, Hash } from "lucide-react";
import {
  listarMateriais,
  extrairRecibo,
  confirmarMateriais,
  type OsMaterial,
  type RascunhoReciboItem,
} from "@/modules/ordemServico/osMaterialService";

type Props = {
  open: boolean;
  onClose: () => void;
  osId: number;
  // Quando true, exige seleção de parceiro + valor do parceiro pra finalizar
  isExterno?: boolean;
  // Quando true, essa O.S. nasceu de um item reprovado na Inspeção — exige
  // pelo menos uma foto de fechamento comprovando a correção
  veioDeInspecao?: boolean;
  // Configurações > Manutenção > "Exigir foto ao finalizar qualquer O.S." —
  // mesma exigência de veioDeInspecao, só que pra TODA O.S., não só as de inspeção
  exigirFoto?: boolean;
  onConfirm: (
    resolucao: string,
    valorGasto: number,
    parceiro?: { id_parceiro: number; valor_parceiro: number } | null
  ) => Promise<void>;
};

function anexoToExisting(anexo: {
  id: number;
  nome_arquivo: string;
  url_arquivo: string;
  tipo_arquivo: string;
}): ExistingAttachment {
  return {
    id: anexo.id,
    nome: anexo.nome_arquivo,
    url: anexo.url_arquivo,
    tipo: anexo.tipo_arquivo,
  };
}

// ── Máscara de valor monetário brasileiro ────────────────
// Mantém sempre o formato "1.234,56" enquanto digita
function applyMask(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";

  const cents = parseInt(digits, 10);
  return (cents / 100).toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function parseValor(masked: string): number {
  if (!masked.trim()) return 0;
  const normalized = masked.replace(/\./g, "").replace(",", ".");
  const num = parseFloat(normalized);
  return Number.isNaN(num) ? 0 : num;
}

export function FinalizarOrdemServicoModal({
  open,
  onClose,
  osId,
  isExterno = false,
  veioDeInspecao = false,
  exigirFoto = false,
  onConfirm,
}: Props) {
  const [resolucao, setResolucao] = useState("");
  const [valorGasto, setValorGasto] = useState("");
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<{
    resolucao?: string;
    parceiro?: string;
  }>({});

  // ── Anexos (só de fechamento) ─────────────────────────────
  const [existingAttachments, setExistingAttachments] = useState<ExistingAttachment[]>([]);
  const [removedIds, setRemovedIds] = useState<number[]>([]);
  const [loadingAttachments, setLoadingAttachments] = useState(false);
  const [newFiles, setNewFiles] = useState<File[]>([]);

  // ── Parceiro (técnico externo) ────────────────────────────
  const [partners, setPartners] = useState<Partner[]>([]);
  const [loadingPartners, setLoadingPartners] = useState(false);
  const [partnerSearch, setPartnerSearch] = useState("");
  const [selectedPartner, setSelectedPartner] = useState<Partner | null>(null);
  const [valorParceiro, setValorParceiro] = useState("");

  // ── Materiais (peças/itens — lidos de recibo por I.A. ou digitados) ────
  // só persiste de fato quando o técnico clica em "Finalizar" (mesmo
  // espírito dos anexos novos: fica em memória até o submit do modal)
  const [materiaisExistentes, setMateriaisExistentes] = useState<OsMaterial[]>([]);
  const [materiaisPendentes, setMateriaisPendentes] = useState<RascunhoReciboItem[]>([]);
  const [origemMateriais, setOrigemMateriais] = useState<"manual" | "ia">("manual");
  const [lendoRecibo, setLendoRecibo] = useState(false);
  const [valorAjustadoManualmente, setValorAjustadoManualmente] = useState(false);

  const fetchAttachments = useCallback(async () => {
    if (!osId) return;
    setLoadingAttachments(true);
    try {
      const data = await getOSAttachments(osId);
      const fechamento = (data ?? []).filter(
        (a) => a.origem === "OS_FECHAMENTO"
      );
      setExistingAttachments(fechamento.map(anexoToExisting));
    } catch (err) {
      notify.error(err instanceof Error ? err.message : "Erro ao carregar os anexos");
    } finally {
      setLoadingAttachments(false);
    }
  }, [osId]);

  const fetchMateriais = useCallback(async () => {
    if (!osId) return;
    try {
      setMateriaisExistentes(await listarMateriais(osId));
    } catch (err) {
      notify.error(err instanceof Error ? err.message : "Erro ao carregar os materiais");
    }
  }, [osId]);

  const fetchPartners = useCallback(async () => {
    setLoadingPartners(true);
    try {
      const data = await getPartners();
      setPartners(data ?? []);
    } catch (err) {
      notify.error(err instanceof Error ? err.message : "Erro ao carregar parceiros");
    } finally {
      setLoadingPartners(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      fetchAttachments();
      fetchMateriais();
      if (isExterno) fetchPartners();
    } else {
      setResolucao("");
      setValorGasto("");
      setNewFiles([]);
      setRemovedIds([]);
      setErrors({});
      setSelectedPartner(null);
      setPartnerSearch("");
      setValorParceiro("");
      setMateriaisPendentes([]);
      setOrigemMateriais("manual");
      setValorAjustadoManualmente(false);
    }
  }, [open, isExterno, fetchAttachments, fetchMateriais, fetchPartners]);

  function handleRemoveExisting(id: number) {
    setRemovedIds((prev) => [...prev, id]);
  }

  function handleRestoreExisting(id: number) {
    setRemovedIds((prev) => prev.filter((rid) => rid !== id));
  }

  function handleValorChange(e: React.ChangeEvent<HTMLInputElement>) {
    setValorAjustadoManualmente(true);
    setValorGasto(applyMask(e.target.value));
  }

  // soma automática: materiais já salvos + o que está no rascunho — só
  // sobrescreve o campo se o técnico ainda não mexeu nele à mão (se mexeu,
  // respeita a escolha dele e não some por cima)
  useEffect(() => {
    if (valorAjustadoManualmente) return;
    const totalExistente = materiaisExistentes.reduce((acc, m) => acc + Number(m.valor_total), 0);
    const totalPendente = materiaisPendentes.reduce((acc, i) => acc + i.quantidade * i.valor_unitario, 0);
    const total = totalExistente + totalPendente;
    if (total > 0) {
      setValorGasto(total.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
    }
  }, [materiaisExistentes, materiaisPendentes, valorAjustadoManualmente]);

  async function handleFotoRecibo(e: React.ChangeEvent<HTMLInputElement>) {
    const foto = e.target.files?.[0];
    e.target.value = "";
    if (!foto) return;

    setLendoRecibo(true);
    try {
      const resultado = await extrairRecibo(osId, foto);
      setMateriaisPendentes((atual) => [...atual, ...resultado.itens]);
      setOrigemMateriais("ia");
      notify.success(
        resultado.loja ? `Recibo da ${resultado.loja} lido — confira os itens` : "Recibo lido — confira os itens"
      );
    } catch (err) {
      notify.error(err instanceof Error ? err.message : "Não foi possível ler o recibo");
    } finally {
      setLendoRecibo(false);
    }
  }

  function adicionarMaterialManual() {
    setMateriaisPendentes((atual) => [...atual, { descricao: "", quantidade: 1, valor_unitario: 0 }]);
  }

  function atualizarMaterialPendente(idx: number, campo: keyof RascunhoReciboItem, valor: string) {
    setMateriaisPendentes((atual) => {
      const copia = [...atual];
      const ehTexto = campo === "descricao" || campo === "categoria";
      copia[idx] = {
        ...copia[idx],
        [campo]: ehTexto ? valor : Number(valor.replace(",", ".")) || 0,
      };
      return copia;
    });
  }

  function removerMaterialPendente(idx: number) {
    setMateriaisPendentes((atual) => atual.filter((_, i) => i !== idx));
  }

  function handleValorParceiroChange(e: React.ChangeEvent<HTMLInputElement>) {
    setValorParceiro(applyMask(e.target.value));
  }

  function selectPartner(partner: Partner) {
    setSelectedPartner(partner);
    if (errors.parceiro) setErrors((prev) => ({ ...prev, parceiro: undefined }));
  }

  const filteredPartners = partners.filter((p) => {
    const q = partnerSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      p.nome?.toLowerCase().includes(q) ||
      p.cnpj?.toLowerCase().includes(q)
    );
  });

  async function handleSubmit() {
    const newErrors: typeof errors = {};

    if (!resolucao.trim()) {
      newErrors.resolucao = "A resolução é obrigatória.";
    }

    if (isExterno && !selectedPartner) {
      newErrors.parceiro = "Selecione o parceiro responsável pela execução.";
    }

    if ((veioDeInspecao || exigirFoto) && totalAnexos === 0) {
      notify.error(
        veioDeInspecao
          ? "Essa O.S. veio de um item reprovado na inspeção — anexe uma foto comprovando a correção na aba Anexos antes de finalizar."
          : "Anexe uma foto na aba Anexos antes de finalizar."
      );
      return;
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setErrors({});

    const valorGastoParsed = parseValor(valorGasto);

    const parceiroPayload =
      isExterno && selectedPartner
        ? {
            id_parceiro: selectedPartner.id,
            valor_parceiro: parseValor(valorParceiro),
          }
        : null;

    try {
      setLoading(true);

      if (newFiles.length > 0) {
        await Promise.all(
          newFiles.map((file) => uploadOSFechamentoAttachment(osId, file))
        );
      }

      if (materiaisPendentes.length > 0) {
        if (materiaisPendentes.some((i) => !i.descricao.trim())) {
          notify.error("Preencha a descrição de todos os materiais antes de finalizar");
          setLoading(false);
          return;
        }
        await confirmarMateriais(osId, materiaisPendentes, origemMateriais);
      }

      await onConfirm(resolucao, valorGastoParsed, parceiroPayload);

      setResolucao("");
      setValorGasto("");
      setValorParceiro("");
      setSelectedPartner(null);
      setNewFiles([]);
      setRemovedIds([]);
      setMateriaisPendentes([]);
      setOrigemMateriais("manual");
      setValorAjustadoManualmente(false);
      onClose();
    } catch (err) {
      notify.error(err instanceof Error ? err.message : "Erro ao finalizar a O.S.");
    } finally {
      setLoading(false);
    }
  }

  const totalAnexos =
    newFiles.length +
    existingAttachments.filter((a) => !removedIds.includes(a.id)).length;

  const canSubmit =
    !loading &&
    resolucao.trim().length > 0 &&
    (!isExterno || !!selectedPartner) &&
    (!(veioDeInspecao || exigirFoto) || totalAnexos > 0);

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) onClose();
      }}
    >
      <DialogContent
        className="
          w-[95vw] sm:w-full sm:max-w-3xl
          max-h-[85vh] overflow-hidden
          p-0 flex flex-col rounded-2xl
        "
      >
        <DialogHeader className="px-4 sm:px-6 pt-5 sm:pt-6 pb-3 text-left shrink-0">
          <DialogTitle className="text-left text-lg font-semibold">
            Finalizar Ordem de Serviço
          </DialogTitle>
          <DialogDescription className="text-left text-sm text-slate-500">
            {isExterno
              ? "Selecione o parceiro responsável e descreva a resolução."
              : "Descreva a resolução aplicada na manutenção."}
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="dados" className="flex flex-col flex-1 overflow-hidden">
          <div className="px-4 sm:px-6">
            <TabsList className="grid w-full grid-cols-2 bg-slate-100 p-1 rounded-xl h-10">
              <TabsTrigger
                value="dados"
                className="rounded-lg text-sm font-medium transition-all data-[state=active]:bg-white data-[state=active]:text-blue-600 data-[state=active]:shadow-sm data-[state=active]:border data-[state=active]:border-blue-200 data-[state=inactive]:text-slate-500"
              >
                Dados
              </TabsTrigger>
              <TabsTrigger
                value="anexos"
                className="rounded-lg text-sm font-medium transition-all data-[state=active]:bg-white data-[state=active]:text-blue-600 data-[state=active]:shadow-sm data-[state=active]:border data-[state=active]:border-blue-200 data-[state=inactive]:text-slate-500"
              >
                Anexos{totalAnexos > 0 ? ` (${totalAnexos})` : veioDeInspecao || exigirFoto ? " *" : ""}
              </TabsTrigger>
            </TabsList>
          </div>

          {/* TAB DADOS */}
          <TabsContent
            value="dados"
            forceMount
            className="flex-1 overflow-y-auto px-4 sm:px-6 pb-6 mt-4 data-[state=inactive]:hidden"
          >
            <div className="space-y-5">

              {/* PARCEIRO — só quando execução externa */}
              {isExterno && (
                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-slate-700">
                    Parceiro responsável <span className="text-red-400">*</span>
                  </label>

                  {selectedPartner ? (
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-violet-200 bg-violet-50 px-3.5 py-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="h-8 w-8 rounded-lg bg-violet-100 text-violet-600 flex items-center justify-center shrink-0">
                          <Building2 size={15} />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-violet-800 truncate">
                            {selectedPartner.nome}
                          </p>
                          {selectedPartner.cnpj && (
                            <p className="text-[11px] text-violet-500 truncate">
                              {selectedPartner.cnpj}
                            </p>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedPartner(null)}
                        className="h-7 w-7 rounded-lg flex items-center justify-center text-violet-500 hover:bg-violet-100 transition shrink-0"
                      >
                        <XIcon size={14} />
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-2 h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 shadow-sm transition-all hover:shadow-md focus-within:ring-2 focus-within:ring-blue-100 focus-within:border-blue-500">
                        <Search size={15} className="text-slate-400 shrink-0" />
                        <input
                          type="text"
                          value={partnerSearch}
                          onChange={(e) => setPartnerSearch(e.target.value)}
                          placeholder="Buscar parceiro por nome ou CNPJ..."
                          className="w-full text-sm text-slate-700 outline-none bg-transparent"
                        />
                      </div>

                      <div className="max-h-40 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100">
                        {loadingPartners && (
                          <div className="flex items-center justify-center gap-2 py-6 text-slate-400">
                            <Loader2 size={16} className="animate-spin" />
                            <span className="text-xs">Carregando parceiros...</span>
                          </div>
                        )}

                        {!loadingPartners && filteredPartners.length === 0 && (
                          <p className="text-xs text-slate-400 text-center py-6">
                            Nenhum parceiro encontrado.
                          </p>
                        )}

                        {!loadingPartners &&
                          filteredPartners.map((partner) => (
                            <button
                              key={partner.id}
                              type="button"
                              onClick={() => selectPartner(partner)}
                              className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-left hover:bg-blue-50/60 transition"
                            >
                              <div className="h-7 w-7 rounded-md bg-slate-50 text-slate-400 flex items-center justify-center shrink-0">
                                <Building2 size={13} />
                              </div>
                              <div className="min-w-0">
                                <p className="text-sm text-slate-700 truncate">{partner.nome}</p>
                                {partner.cnpj && (
                                  <p className="text-[11px] text-slate-400 truncate">{partner.cnpj}</p>
                                )}
                              </div>
                            </button>
                          ))}
                      </div>
                    </>
                  )}

                  {errors.parceiro && (
                    <p className="text-xs text-red-500">{errors.parceiro}</p>
                  )}
                </div>
              )}

              {/* RESOLUÇÃO */}
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-700">
                  Resolução <span className="text-red-400">*</span>
                </label>
                <textarea
                  value={resolucao}
                  onChange={(e) => {
                    setResolucao(e.target.value);
                    if (errors.resolucao) setErrors((prev) => ({ ...prev, resolucao: undefined }));
                  }}
                  placeholder="Descreva o que foi feito na manutenção..."
                  className={`
                    w-full min-h-[70px] sm:min-h-[90px]
                    rounded-xl border bg-white p-3
                    text-sm text-slate-700 shadow-sm
                    transition-all hover:shadow-md
                    outline-none focus:ring-2
                    ${errors.resolucao
                      ? "border-red-400 focus:ring-red-100 focus:border-red-400"
                      : "border-slate-200 focus:ring-blue-100 focus:border-blue-500"
                    }
                  `}
                />
                {errors.resolucao && (
                  <p className="text-xs text-red-500">{errors.resolucao}</p>
                )}
              </div>

              {/* MATERIAIS — leitura de recibo por I.A. + lista editável */}
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Materiais utilizados</label>

                <label
                  className={`
                    relative flex items-center gap-3 rounded-xl border-2 border-dashed
                    px-4 py-3.5 cursor-pointer transition-all group overflow-hidden
                    bg-gradient-to-r from-violet-50 via-blue-50 to-violet-50
                    ${lendoRecibo ? "border-violet-300" : "border-violet-200 hover:border-violet-400 hover:shadow-md"}
                  `}
                >
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="sr-only"
                    onChange={handleFotoRecibo}
                    disabled={lendoRecibo}
                  />
                  <div className="flex items-center justify-center h-10 w-10 rounded-full bg-gradient-to-br from-violet-600 to-blue-600 text-white shrink-0 shadow-sm group-hover:scale-105 transition-transform">
                    {lendoRecibo ? <Loader2 size={18} className="animate-spin" /> : <Sparkles size={18} />}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-violet-800">
                      {lendoRecibo ? "Lendo o recibo..." : "Tirar foto do recibo e preencher sozinho"}
                    </p>
                    <p className="text-xs text-violet-500">
                      {lendoRecibo ? "Isso leva só alguns segundos" : "Nossa I.A. identifica os itens e o valor pra você"}
                    </p>
                  </div>
                </label>

                {materiaisExistentes.length > 0 && (
                  <div className="space-y-1.5">
                    {materiaisExistentes.map((m) => (
                      <div key={m.id} className="flex items-center justify-between text-xs border border-slate-100 rounded-lg px-3 py-2 bg-slate-50">
                        <span className="text-slate-600">
                          {m.descricao} <span className="text-slate-400">({m.quantidade}x)</span>
                          {m.categoria && (
                            <span
                              title='Categoria genérica da peça — agrupa relatórios mesmo com nomes diferentes de loja'
                              className="ml-2 inline-block rounded-full bg-violet-100 text-violet-600 px-2 py-0.5 text-[10px] font-medium"
                            >
                              {m.categoria}
                            </span>
                          )}
                        </span>
                        <span className="font-medium text-slate-600">
                          {Number(m.valor_total).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {materiaisPendentes.map((item, idx) => {
                  const subtotal = (Number(item.quantidade) || 0) * (Number(item.valor_unitario) || 0);
                  const campoBase =
                    "w-full text-sm rounded-lg border border-slate-200 px-2.5 py-2 shadow-sm transition-all outline-none hover:shadow-md focus:border-blue-500 focus:ring-2 focus:ring-blue-100";
                  const rotulo =
                    "flex items-center gap-1 text-[10px] font-semibold text-slate-400 uppercase tracking-wide";

                  return (
                    <div key={idx} className="rounded-2xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-400">Material {idx + 1}</span>
                        <button
                          type="button"
                          onClick={() => removerMaterialPendente(idx)}
                          className="text-slate-300 hover:text-red-500 shrink-0"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>

                      <div className="space-y-1">
                        <label className={`${rotulo} text-violet-500`}>
                          <Tag size={11} /> Categoria
                        </label>
                        <input
                          value={item.categoria ?? ""}
                          onChange={(e) => atualizarMaterialPendente(idx, "categoria", e.target.value)}
                          placeholder="ex: correia"
                          title='Tipo genérico da peça (ex.: "correia", "rolamento") — usado pra agrupar relatórios mesmo quando a descrição do recibo muda de loja pra loja.'
                          className={`${campoBase} bg-violet-50 text-violet-700 font-medium`}
                        />
                      </div>

                      <div className="space-y-1">
                        <label className={rotulo}>
                          <Package size={11} /> Item
                        </label>
                        <input
                          value={item.descricao}
                          onChange={(e) => atualizarMaterialPendente(idx, "descricao", e.target.value)}
                          placeholder="Como está no recibo"
                          className={`${campoBase} bg-white`}
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div className="space-y-1">
                          <label className={rotulo}>
                            <Hash size={11} /> Quantidade
                          </label>
                          <input
                            value={item.quantidade}
                            onChange={(e) => atualizarMaterialPendente(idx, "quantidade", e.target.value)}
                            placeholder="1"
                            title="Quantidade comprada/usada"
                            className={`${campoBase} bg-white`}
                          />
                        </div>
                        <div className="space-y-1">
                          <label className={rotulo}>
                            <Receipt size={11} /> Valor unitário
                          </label>
                          <input
                            value={item.valor_unitario}
                            onChange={(e) => atualizarMaterialPendente(idx, "valor_unitario", e.target.value)}
                            placeholder="0,00"
                            title="Valor unitário em reais"
                            className={`${campoBase} bg-white`}
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between border-t border-slate-200 pt-2.5">
                        <span className="text-[11px] text-slate-400">Qtd × valor unitário</span>
                        <span className="text-sm font-semibold text-slate-700">
                          {subtotal.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                        </span>
                      </div>
                    </div>
                  );
                })}

                <button
                  type="button"
                  onClick={adicionarMaterialManual}
                  className="flex items-center gap-1 text-xs text-blue-600 hover:underline"
                >
                  <Plus size={13} /> Adicionar item manualmente
                </button>
              </div>

              {/* VALORES — lado a lado, inclusive em telas pequenas */}
              <div className="grid grid-cols-2 gap-3">
                {/* VALOR GASTO (peças/insumos, sempre existe) */}
                <div className="space-y-1.5 min-w-0">
                  <label className="text-sm font-medium text-slate-700 flex items-center gap-1.5">
                    <Receipt size={13} className="text-slate-400" />
                    Valor gasto {isExterno ? "(peças)" : "na manutenção"}
                  </label>
                  <div className="flex items-center gap-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 shadow-sm transition-all hover:shadow-md focus-within:ring-2 focus-within:ring-blue-100 focus-within:border-blue-500">
                    <span className="text-sm text-slate-400 shrink-0">R$</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={valorGasto}
                      onChange={handleValorChange}
                      placeholder="0,00"
                      className="w-full min-w-0 text-sm text-slate-700 outline-none bg-transparent"
                    />
                  </div>
                </div>

                {/* VALOR PARCEIRO — só quando execução externa */}
                {isExterno && (
                  <div className="space-y-1.5 min-w-0">
                    <label className="text-sm font-medium text-slate-700">
                      Valor do parceiro
                    </label>
                    <div className="flex items-center gap-1.5 h-11 w-full rounded-xl border border-violet-200 bg-white px-3 shadow-sm transition-all hover:shadow-md focus-within:ring-2 focus-within:ring-violet-100 focus-within:border-violet-500">
                      <span className="text-sm text-violet-400 shrink-0">R$</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={valorParceiro}
                        onChange={handleValorParceiroChange}
                        placeholder="0,00"
                        className="w-full min-w-0 text-sm text-slate-700 outline-none bg-transparent"
                      />
                    </div>
                  </div>
                )}
              </div>

              <p className="text-xs text-slate-400">
                Usado nos relatórios de custo por máquina{isExterno ? " e por parceiro" : ""}.
              </p>
            </div>
          </TabsContent>

          {/* TAB ANEXOS */}
          <TabsContent
            value="anexos"
            forceMount
            className="flex-1 overflow-y-auto px-4 sm:px-6 pb-6 mt-4 data-[state=inactive]:hidden"
          >
            {(veioDeInspecao || exigirFoto) && (
              <p className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-700">
                {veioDeInspecao
                  ? "Essa O.S. veio de um item reprovado na inspeção — anexe uma foto comprovando a correção antes de finalizar."
                  : "Anexe uma foto antes de finalizar."}
              </p>
            )}

            {loadingAttachments ? (
              <div className="flex flex-col items-center justify-center gap-2 py-10 text-slate-400">
                <Loader2 size={20} className="animate-spin" />
                <p className="text-xs">Carregando anexos...</p>
              </div>
            ) : (
              <AttachmentUploader
                newFiles={newFiles}
                onChangeNewFiles={setNewFiles}
                existingAttachments={existingAttachments}
                removedIds={removedIds}
                onRemoveExisting={handleRemoveExisting}
                onRestoreExisting={handleRestoreExisting}
              />
            )}
          </TabsContent>
        </Tabs>

        {/* FOOTER */}
        <div className="flex justify-end gap-2 px-4 sm:px-6 py-4 border-t border-slate-100 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-md text-sm font-medium text-slate-600 hover:bg-slate-100 transition"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={!canSubmit}
            className="px-4 py-2 rounded-md bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <Loader2 size={14} className="animate-spin" />
                Finalizando...
              </span>
            ) : (
              "Finalizar"
            )}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
