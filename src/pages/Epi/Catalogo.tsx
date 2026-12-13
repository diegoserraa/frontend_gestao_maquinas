import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  Boxes,
  ChevronDown,
  Download,
  Eye,
  FileText,
  HardHat,
  History,
  Loader2,
  Pencil,
  Plus,
  Search,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { DateInput } from "@/components/ui/date-input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { notify } from "@/lib/notify";
import { baixarArquivo } from "@/lib/baixarArquivo";
import { usePermissoes } from "@/modules/permissoes/usePermissoes";
import { useRelatorio } from "@/hooks/useRelatorio";
import { FILTROS_VAZIOS } from "@/modules/relatorios/types";
import type { FiltrosRelatorio, EstoqueEpiRelatorioItem } from "@/modules/relatorios/types";
import { RelatorioEstoqueEpiTable } from "@/modules/relatorios/RelatorioEstoqueEpiTable";
import { gerarPdfEstoqueEpi } from "@/modules/relatorios/epiEstoqueRelatorioPdf";
import {
  alternarStatusTipo,
  createTipo,
  getCaHistorico,
  getMovimentosEstoque,
  getTipos,
  movimentarEstoque,
  updateTipo,
} from "@/modules/epi/epiService";
import type { EpiCaHistorico, EpiEstoqueMovimento, EpiTipo, NovoEpiTipo, TipoMovimentoEstoque } from "@/modules/epi/epiTypes";

const TODOS_TIPOS = "__todos__";

function paraISODateEstoque(d: Date): string {
  const ano = d.getFullYear();
  const mes = String(d.getMonth() + 1).padStart(2, "0");
  const dia = String(d.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
}

function filtrosUltimos30DiasEstoque(): FiltrosRelatorio {
  const hoje = new Date();
  const trintaDiasAtras = new Date(hoje);
  trintaDiasAtras.setDate(trintaDiasAtras.getDate() - 30);
  return { ...FILTROS_VAZIOS, dataInicial: paraISODateEstoque(trintaDiasAtras), dataFinal: paraISODateEstoque(hoje) };
}

function formatarDataCurta(iso: string): string {
  return new Date(`${iso}T00:00:00`).toLocaleDateString("pt-BR");
}

function statusCa(tipo: EpiTipo): { label: string; className: string } | null {
  if (!tipo.validade_ca) return null;
  const dias = Math.ceil((new Date(tipo.validade_ca).getTime() - Date.now()) / 86_400_000);
  if (dias < 0) return { label: "CA vencido", className: "bg-red-50 text-red-700" };
  if (dias <= 30) return { label: `CA vence em ${dias}d`, className: "bg-amber-50 text-amber-700" };
  return { label: "CA em dia", className: "bg-emerald-50 text-emerald-700" };
}

/** Classe do chip de estoque — vermelho quando no/abaixo do mínimo configurado. */
function statusEstoque(tipo: EpiTipo): string {
  if (tipo.estoque_minimo != null && tipo.estoque_atual <= tipo.estoque_minimo) return "border-red-200 bg-red-50 text-red-700";
  if (tipo.estoque_atual <= 0) return "border-slate-200 bg-slate-50 text-slate-500";
  return "border-slate-200 bg-slate-50 text-slate-600";
}

function formatarDataHora(iso: string): string {
  return new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

function TipoModal({ tipo, onClose, onSalvo }: { tipo: EpiTipo | "novo" | null; onClose: () => void; onSalvo: () => void }) {
  const aberto = tipo !== null;
  const [dados, setDados] = useState<NovoEpiTipo>({ nome: "" });
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (!aberto) return;
    if (tipo === "novo") {
      setDados({ nome: "" });
    } else if (tipo) {
      setDados({
        nome: tipo.nome,
        ca: tipo.ca ?? "",
        validade_ca: tipo.validade_ca ? tipo.validade_ca.slice(0, 10) : "",
        vida_util_dias: tipo.vida_util_dias ?? undefined,
        estoque_minimo: tipo.estoque_minimo ?? undefined,
      });
    }
  }, [tipo, aberto]);

  async function salvar() {
    if (!dados.nome.trim()) return notify.error("Dê o nome do tipo de EPI");

    setSalvando(true);
    try {
      if (tipo === "novo") {
        await createTipo(dados);
        notify.success("Tipo de EPI cadastrado");
      } else if (tipo) {
        await updateTipo(tipo.id, dados);
        notify.success("Tipo de EPI atualizado");
      }
      onSalvo();
      onClose();
    } catch (e) {
      notify.error(e instanceof Error ? e.message : "Erro ao salvar tipo de EPI");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Dialog open={aberto} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="flex max-h-[85vh] w-[95vw] flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:w-full sm:max-w-md">
        <DialogHeader className="shrink-0 border-b bg-gradient-to-b from-slate-50/80 to-white px-4 pb-4 pt-5 text-left sm:px-6 sm:pt-6">
          <div className="flex items-center gap-3 pr-8">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-sm shadow-blue-200">
              <HardHat size={20} />
            </span>
            <div className="min-w-0">
              <DialogTitle className="text-left text-lg font-semibold">{tipo === "novo" ? "Novo tipo de EPI" : "Editar tipo de EPI"}</DialogTitle>
              <DialogDescription className="text-left text-xs text-slate-500 sm:text-sm">Ex.: "Luva de raspa", "Protetor auricular"</DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto bg-slate-50/40 px-4 py-4 sm:px-6">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">Nome *</label>
              <Input value={dados.nome} onChange={(e) => setDados((d) => ({ ...d, nome: e.target.value }))} className="h-10 bg-white" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">CA</label>
              <Input
                value={dados.ca ?? ""}
                onChange={(e) => setDados((d) => ({ ...d, ca: e.target.value }))}
                placeholder="Certificado de Aprovação"
                className="h-10 bg-white"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">Validade do CA</label>
              <DateInput value={dados.validade_ca ?? ""} onChange={(value) => setDados((d) => ({ ...d, validade_ca: value }))} />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">Vida útil (dias)</label>
              <Input
                type="number"
                min={1}
                value={dados.vida_util_dias ?? ""}
                onChange={(e) => setDados((d) => ({ ...d, vida_util_dias: e.target.value ? Number(e.target.value) : undefined }))}
                placeholder="Ex.: 90"
                className="h-10 bg-white"
              />
            </div>
          </div>
          <p className="text-[11px] text-slate-400">
            Com a vida útil preenchida, o sistema avisa automaticamente quando um colaborador estiver com a troca vencida.
          </p>

          <div className="space-y-1.5 border-t border-slate-200 pt-4">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">Estoque mínimo (opcional)</label>
            <Input
              type="number"
              min={0}
              value={dados.estoque_minimo ?? ""}
              onChange={(e) => setDados((d) => ({ ...d, estoque_minimo: e.target.value ? Number(e.target.value) : undefined }))}
              placeholder="Ex.: 10"
              className="h-10 bg-white"
            />
            <p className="text-[11px] text-slate-400">
              Abaixo dessa quantidade, o tipo entra no alerta de "estoque baixo" do Relatório. A quantidade em mãos em si é controlada
              pelo botão "Estoque" na lista, não aqui.
            </p>
          </div>
        </div>

        <DialogFooter className="shrink-0 flex flex-col-reverse gap-2 border-t bg-white px-4 py-3 sm:flex-row sm:justify-end sm:px-6">
          <Button type="button" variant="outline" onClick={onClose} className="h-10 w-full sm:h-9 sm:w-auto">
            Cancelar
          </Button>
          <Button type="button" onClick={salvar} disabled={salvando} className="h-10 w-full gap-1.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white sm:h-9 sm:w-auto">
            {salvando ? <Loader2 size={14} className="animate-spin" /> : null}
            Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function EstoqueModal({ tipo, onClose, onSalvo }: { tipo: EpiTipo | null; onClose: () => void; onSalvo: () => void }) {
  const aberto = tipo !== null;
  const [movimento, setMovimento] = useState<TipoMovimentoEstoque>("entrada");
  const [quantidade, setQuantidade] = useState("");
  const [motivo, setMotivo] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [historico, setHistorico] = useState<EpiEstoqueMovimento[]>([]);
  const [carregandoHistorico, setCarregandoHistorico] = useState(false);

  // CA mudou nesse lote? — opcional, só aparece numa entrada. Não é lote de
  // verdade: só atualiza o CA "atual" do catálogo e guarda uma foto de
  // quanto sobrava do CA anterior no epi_ca_historico.
  const [trocarCa, setTrocarCa] = useState(false);
  const [novoCa, setNovoCa] = useState("");
  const [novaValidadeCa, setNovaValidadeCa] = useState("");
  const [confirmouTrocaComEstoque, setConfirmouTrocaComEstoque] = useState(false);
  // alternativa ao "entendi, quero trocar mesmo assim": em vez de só deixar o
  // saldo combinado (lote antigo + novo), fecha a conta do CA anterior na
  // hora — dá saída exata do que sobrava, com motivo (perda, modelo
  // descontinuado etc.)
  const [encerrarLoteAnterior, setEncerrarLoteAnterior] = useState(false);
  const [motivoEncerramento, setMotivoEncerramento] = useState("");
  const [caHistorico, setCaHistorico] = useState<EpiCaHistorico[]>([]);
  const [carregandoCaHistorico, setCarregandoCaHistorico] = useState(false);

  useEffect(() => {
    if (!aberto || !tipo) return;
    setMovimento("entrada");
    setQuantidade("");
    setMotivo("");
    setTrocarCa(false);
    setNovoCa("");
    setNovaValidadeCa("");
    setConfirmouTrocaComEstoque(false);
    setEncerrarLoteAnterior(false);
    setMotivoEncerramento("");
    setCarregandoHistorico(true);
    getMovimentosEstoque(tipo.id)
      .then(setHistorico)
      .catch((e) => notify.error(e instanceof Error ? e.message : "Erro ao carregar histórico"))
      .finally(() => setCarregandoHistorico(false));
    setCarregandoCaHistorico(true);
    getCaHistorico(tipo.id)
      .then(setCaHistorico)
      .catch((e) => notify.error(e instanceof Error ? e.message : "Erro ao carregar histórico de CA"))
      .finally(() => setCarregandoCaHistorico(false));
  }, [tipo, aberto]);

  // só pede a confirmação extra quando a troca de CA de fato deixaria
  // estoque "órfão" pra trás — sem isso (tipo zerado, ou CA cadastrado pela
  // primeira vez) a troca é direta, sem fricção nenhuma
  const querTrocarCa = movimento === "entrada" && trocarCa && (novoCa.trim() !== "" || novaValidadeCa.trim() !== "");
  const sobraEstoqueAntigo = querTrocarCa && (tipo?.estoque_atual ?? 0) > 0;
  // encerrar o lote é uma confirmação por si só (é uma ação, não só uma
  // ciência) — só pede o checkbox "entendi" de quem vai deixar o saldo
  // combinado mesmo
  const precisaConfirmarTroca = sobraEstoqueAntigo && !encerrarLoteAnterior && !confirmouTrocaComEstoque;
  const precisaMotivoEncerramento = sobraEstoqueAntigo && encerrarLoteAnterior && !motivoEncerramento.trim();

  async function salvar() {
    if (!tipo) return;
    const quantidadeNum = Number(quantidade);
    if (!quantidadeNum || quantidadeNum <= 0) return notify.error("Informe uma quantidade válida");
    if (precisaConfirmarTroca) return notify.error("Confirme que entende o que acontece com o estoque do CA anterior");
    if (precisaMotivoEncerramento) return notify.error("Diga o motivo de encerrar o lote anterior");

    setSalvando(true);
    try {
      await movimentarEstoque(
        tipo.id,
        movimento,
        quantidadeNum,
        motivo || undefined,
        querTrocarCa ? novoCa.trim() || undefined : undefined,
        querTrocarCa ? novaValidadeCa.trim() || undefined : undefined,
        sobraEstoqueAntigo && encerrarLoteAnterior ? true : undefined,
        sobraEstoqueAntigo && encerrarLoteAnterior ? motivoEncerramento.trim() : undefined
      );
      notify.success(movimento === "entrada" ? "Entrada registrada" : "Saída registrada");
      onSalvo();
      onClose();
    } catch (e) {
      notify.error(e instanceof Error ? e.message : "Erro ao movimentar estoque");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Dialog open={aberto} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="flex max-h-[85vh] w-[95vw] flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:w-full sm:max-w-md">
        <DialogHeader className="shrink-0 border-b bg-gradient-to-b from-slate-50/80 to-white px-4 pb-4 pt-5 text-left sm:px-6 sm:pt-6">
          <div className="flex items-center gap-3 pr-8">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-sm shadow-blue-200">
              <Boxes size={20} />
            </span>
            <div className="min-w-0">
              <DialogTitle className="truncate text-left text-lg font-semibold">{tipo?.nome}</DialogTitle>
              <DialogDescription className="text-left text-xs text-slate-500 sm:text-sm">
                Em mãos agora: <span className="font-semibold text-slate-700">{tipo?.estoque_atual ?? 0}</span>
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto bg-slate-50/40 px-4 py-4 sm:px-6">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setMovimento("entrada")}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-sm font-semibold transition-all",
                movimento === "entrada" ? "border-emerald-600 bg-emerald-600 text-white shadow-md" : "border-slate-200 bg-white text-slate-600 hover:border-emerald-300"
              )}
            >
              <ArrowDownCircle size={16} /> Entrada
            </button>
            <button
              type="button"
              onClick={() => setMovimento("saida")}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-sm font-semibold transition-all",
                movimento === "saida" ? "border-red-600 bg-red-600 text-white shadow-md" : "border-slate-200 bg-white text-slate-600 hover:border-red-300"
              )}
            >
              <ArrowUpCircle size={16} /> Saída
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">Quantidade *</label>
              <Input type="number" min={1} value={quantidade} onChange={(e) => setQuantidade(e.target.value)} className="h-10 bg-white" />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">Motivo (opcional)</label>
              <Input
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                placeholder={movimento === "entrada" ? "Ex.: compra, reposição" : "Ex.: perda, avaria"}
                className="h-10 bg-white"
              />
            </div>
          </div>

          {movimento === "entrada" && (
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              {!trocarCa ? (
                <button
                  type="button"
                  onClick={() => setTrocarCa(true)}
                  className="text-xs font-medium text-blue-600 hover:underline"
                >
                  O CA mudou neste lote?
                </button>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Novo CA deste lote</p>
                    <button type="button" onClick={() => setTrocarCa(false)} className="text-[11px] font-medium text-slate-400 hover:text-slate-600">
                      Cancelar
                    </button>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">Novo CA</label>
                      <Input value={novoCa} onChange={(e) => setNovoCa(e.target.value)} placeholder={tipo?.ca ? `Atual: ${tipo.ca}` : "Certificado de Aprovação"} className="h-10 bg-white" />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">Nova validade</label>
                      <DateInput value={novaValidadeCa} onChange={setNovaValidadeCa} />
                    </div>
                  </div>

                  {sobraEstoqueAntigo && (
                    <div className="space-y-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-800">
                      <div className="flex gap-2">
                        <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                        <p>
                          Ainda tem <strong>{tipo?.estoque_atual}</strong> unidade{tipo?.estoque_atual === 1 ? "" : "s"} em estoque com o CA atual
                          {tipo?.ca ? ` (${tipo.ca})` : ""}.
                        </p>
                      </div>

                      {!encerrarLoteAnterior && (
                        <label className="flex items-center gap-2 pl-5 font-medium">
                          <input
                            type="checkbox"
                            checked={confirmouTrocaComEstoque}
                            onChange={(e) => setConfirmouTrocaComEstoque(e.target.checked)}
                            className="size-3.5 rounded border-amber-400"
                          />
                          Entendi, ainda vou entregar essas — deixar no saldo combinado
                        </label>
                      )}

                      <div className="space-y-2 border-t border-amber-200 pt-2">
                        <label className="flex items-center gap-2 pl-5 font-medium">
                          <input
                            type="checkbox"
                            checked={encerrarLoteAnterior}
                            onChange={(e) => {
                              setEncerrarLoteAnterior(e.target.checked);
                              if (e.target.checked) setConfirmouTrocaComEstoque(false);
                            }}
                            className="size-3.5 rounded border-amber-400"
                          />
                          Encerrar esse lote agora (dar saída d{tipo?.estoque_atual === 1 ? "a" : "as"} {tipo?.estoque_atual} unidade
                          {tipo?.estoque_atual === 1 ? "" : "s"})
                        </label>
                        {encerrarLoteAnterior && (
                          <Input
                            value={motivoEncerramento}
                            onChange={(e) => setMotivoEncerramento(e.target.value)}
                            placeholder="Motivo (ex.: modelo descontinuado, perda, avaria)"
                            className="ml-5 h-9 w-[calc(100%-1.25rem)] border-amber-300 bg-white text-xs"
                          />
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="border-t border-slate-200 pt-3">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Histórico</p>
            {carregandoHistorico ? (
              <div className="flex items-center justify-center gap-2 py-4 text-slate-400">
                <Loader2 size={14} className="animate-spin" />
              </div>
            ) : historico.length === 0 ? (
              <p className="py-3 text-center text-xs text-slate-400">Nenhuma movimentação ainda.</p>
            ) : (
              <div className="max-h-48 space-y-2 overflow-y-auto">
                {historico.map((m) => (
                  <div key={m.id} className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-xs first:border-t-0 first:pt-0">
                    <div className="min-w-0">
                      <p className="truncate text-slate-700">{m.motivo || (m.entrega_item_id ? "Entrega de EPI" : "Sem motivo informado")}</p>
                      <p className="truncate text-slate-400">
                        {formatarDataHora(m.criado_em)}
                        {m.criado_por_nome ? ` · ${m.criado_por_nome}` : ""}
                      </p>
                    </div>
                    <span className={cn("shrink-0 font-semibold", m.tipo_movimento === "entrada" ? "text-emerald-600" : "text-red-600")}>
                      {m.tipo_movimento === "entrada" ? "+" : "-"}
                      {m.quantidade}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {caHistorico.length > 0 && (
            <div className="border-t border-slate-200 pt-3">
              <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <History size={12} /> Histórico de troca de CA
              </p>
              {carregandoCaHistorico ? (
                <div className="flex items-center justify-center gap-2 py-4 text-slate-400">
                  <Loader2 size={14} className="animate-spin" />
                </div>
              ) : (
                <div className="max-h-40 space-y-2 overflow-y-auto">
                  {caHistorico.map((h) => (
                    <div key={h.id} className="border-t border-slate-100 pt-2 text-xs first:border-t-0 first:pt-0">
                      <p className="text-slate-700">
                        CA <span className="font-medium">{h.ca_anterior ?? "—"}</span> → <span className="font-medium">{h.ca_novo ?? "—"}</span>
                      </p>
                      <p className="text-slate-400">
                        {formatarDataHora(h.criado_em)}
                        {h.trocado_por_nome ? ` · ${h.trocado_por_nome}` : ""} · sobrava {h.estoque_no_momento} unidade
                        {h.estoque_no_momento === 1 ? "" : "s"} do CA anterior
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <DialogFooter className="shrink-0 flex flex-col-reverse gap-2 border-t bg-white px-4 py-3 sm:flex-row sm:justify-end sm:px-6">
          <Button type="button" variant="outline" onClick={onClose} className="h-10 w-full sm:h-9 sm:w-auto">
            Cancelar
          </Button>
          <Button
            type="button"
            onClick={salvar}
            disabled={salvando || precisaConfirmarTroca || precisaMotivoEncerramento}
            className="h-10 w-full gap-1.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white sm:h-9 sm:w-auto"
          >
            {salvando ? <Loader2 size={14} className="animate-spin" /> : null}
            Confirmar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function Catalogo() {
  const { pode } = usePermissoes();
  const podeEditar = pode("epi.gerenciar_cadastro");
  const podeVerRelatorio = pode("relatorios.ver");

  const [tipos, setTipos] = useState<EpiTipo[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [busca, setBusca] = useState("");
  const [editando, setEditando] = useState<EpiTipo | "novo" | null>(null);
  const [movimentando, setMovimentando] = useState<EpiTipo | null>(null);

  const [mostrarRastreabilidade, setMostrarRastreabilidade] = useState(false);
  const [filtrosEstoque, setFiltrosEstoque] = useState<FiltrosRelatorio>(filtrosUltimos30DiasEstoque);
  const [baixandoPdf, setBaixandoPdf] = useState(false);
  const relatorioEstoque = useRelatorio<EstoqueEpiRelatorioItem>("/epi-estoque/preview", "/epi-estoque", "estoque-de-epi.xlsx");

  async function carregar() {
    setCarregando(true);
    try {
      setTipos(await getTipos());
    } catch (e) {
      notify.error(e instanceof Error ? e.message : "Erro ao carregar catálogo de EPI");
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregar();
  }, []);

  useEffect(() => {
    if (!mostrarRastreabilidade || relatorioEstoque.dados.length > 0) return;
    relatorioEstoque.visualizar(filtrosUltimos30DiasEstoque());
    // só na primeira vez que o painel abre — depois quem decide quando buscar de novo é o botão "Visualizar"
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mostrarRastreabilidade]);

  async function baixarPdfEstoque() {
    setBaixandoPdf(true);
    try {
      const tipoSelecionado = tipos.find((t) => String(t.id) === filtrosEstoque.tipoEpiId);
      const periodoLabel =
        filtrosEstoque.dataInicial && filtrosEstoque.dataFinal
          ? `${formatarDataCurta(filtrosEstoque.dataInicial)} a ${formatarDataCurta(filtrosEstoque.dataFinal)}`
          : "Todo o período";
      const pdf = await gerarPdfEstoqueEpi({
        empresaNome: relatorioEstoque.dados[0]?.empresa_nome ?? "-",
        periodoLabel,
        tipoFiltradoLabel: tipoSelecionado ? tipoSelecionado.nome : "Todos os tipos",
        itens: relatorioEstoque.dados,
      });
      baixarArquivo(pdf, "estoque-de-epi.pdf");
    } catch (e) {
      notify.error(e instanceof Error ? e.message : "Erro ao gerar PDF");
    } finally {
      setBaixandoPdf(false);
    }
  }

  async function alternarStatus(t: EpiTipo) {
    try {
      await alternarStatusTipo(t.id, !t.ativo);
      setTipos((prev) => prev.map((x) => (x.id === t.id ? { ...x, ativo: !x.ativo } : x)));
    } catch (e) {
      notify.error(e instanceof Error ? e.message : "Erro ao atualizar status");
    }
  }

  const tiposFiltrados = useMemo(() => {
    const alvo = busca.trim().toLowerCase();
    if (!alvo) return tipos;
    return tipos.filter((t) => t.nome.toLowerCase().includes(alvo) || (t.ca ?? "").toLowerCase().includes(alvo));
  }, [tipos, busca]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-slate-500">Catálogo de tipos de EPI, com CA, vida útil e estoque em mãos.</p>
        <div className="flex flex-col gap-2 sm:flex-row">
          {podeVerRelatorio && (
            <button
              type="button"
              onClick={() => setMostrarRastreabilidade((v) => !v)}
              className={cn(
                "inline-flex w-full items-center justify-center gap-1.5 rounded-lg border px-3.5 py-2.5 text-xs font-medium shadow-sm sm:w-auto sm:py-2",
                mostrarRastreabilidade ? "border-blue-200 bg-blue-50 text-blue-700" : "border-slate-200 bg-white text-slate-600 hover:border-blue-300 hover:text-blue-600"
              )}
            >
              <History size={14} /> Rastreabilidade
              <ChevronDown size={14} className={cn("transition-transform", mostrarRastreabilidade && "rotate-180")} />
            </button>
          )}
          {podeEditar && (
            <button
              type="button"
              onClick={() => setEditando("novo")}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 px-3.5 py-2.5 text-xs font-medium text-white shadow-sm sm:w-auto sm:py-2"
            >
              <Plus size={14} /> Novo tipo
            </button>
          )}
        </div>
      </div>

      {mostrarRastreabilidade && podeVerRelatorio && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="h-1 w-full bg-gradient-to-r from-slate-400 to-slate-500" />
          <div className="space-y-3 p-3.5 sm:p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-700">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-slate-50 text-slate-500">
                <History size={14} />
              </span>
              Rastreabilidade de estoque
            </div>
            <p className="text-xs text-slate-500">
              Linha do tempo de entradas, saídas e trocas de CA de todos os tipos — pronta pra auditoria ou prestação de contas.
            </p>
            <p className="rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-slate-500">
              <span className="font-semibold text-emerald-600">Entrada</span> = chegou estoque novo ·{" "}
              <span className="font-semibold text-rose-600">Saída</span> = saiu (uso, perda, descarte) ·{" "}
              <span className="font-semibold text-blue-600">Troca de CA</span> = só troca o certificado, não muda a quantidade ·{" "}
              <span className="font-semibold text-slate-600">Saldo depois</span> = quanto ficou em estoque após aquele evento.
            </p>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Data inicial</label>
                <DateInput value={filtrosEstoque.dataInicial} onChange={(v) => setFiltrosEstoque((f) => ({ ...f, dataInicial: v }))} />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Data final</label>
                <DateInput value={filtrosEstoque.dataFinal} onChange={(v) => setFiltrosEstoque((f) => ({ ...f, dataFinal: v }))} />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Tipo de EPI</label>
                <Select
                  value={filtrosEstoque.tipoEpiId || TODOS_TIPOS}
                  onValueChange={(v) => setFiltrosEstoque((f) => ({ ...f, tipoEpiId: v === TODOS_TIPOS ? "" : v }))}
                >
                  <SelectTrigger className="h-10 w-full bg-white">
                    <SelectValue placeholder="Todos os tipos" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={TODOS_TIPOS}>Todos os tipos</SelectItem>
                    {tipos.map((t) => (
                      <SelectItem key={t.id} value={String(t.id)}>
                        {t.nome}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
              <Button
                type="button"
                onClick={() => relatorioEstoque.visualizar(filtrosEstoque)}
                disabled={relatorioEstoque.loading}
                className="h-10 w-full gap-1.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white sm:h-9 sm:w-auto"
              >
                {relatorioEstoque.loading ? <Loader2 size={14} className="animate-spin" /> : <Eye size={14} />} Visualizar
              </Button>
              {pode("relatorios.exportar") && (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => relatorioEstoque.exportar(filtrosEstoque)}
                    disabled={relatorioEstoque.exportando}
                    className="h-10 w-full gap-1.5 sm:h-9 sm:w-auto"
                  >
                    {relatorioEstoque.exportando ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />} Exportar Excel
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={baixarPdfEstoque}
                    disabled={baixandoPdf || relatorioEstoque.dados.length === 0}
                    className="h-10 w-full gap-1.5 sm:h-9 sm:w-auto"
                  >
                    {baixandoPdf ? <Loader2 size={14} className="animate-spin" /> : <FileText size={14} />} Baixar PDF
                  </Button>
                </>
              )}
            </div>

            <RelatorioEstoqueEpiTable dados={relatorioEstoque.dados} loading={relatorioEstoque.loading} />
          </div>
        </div>
      )}

      {!carregando && tipos.length > 0 && (
        <div className="relative">
          <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por nome ou CA"
            className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-700 outline-none focus:border-blue-400"
          />
        </div>
      )}

      {carregando ? (
        <div className="flex items-center justify-center gap-2 py-16 text-slate-400">
          <Loader2 size={16} className="animate-spin" />
          <span className="text-sm">Carregando...</span>
        </div>
      ) : tipos.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white py-16 text-slate-400">
          <HardHat size={26} />
          <p className="text-sm">Nenhum tipo de EPI cadastrado ainda.</p>
        </div>
      ) : tiposFiltrados.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white py-16 text-slate-400">
          <Search size={26} />
          <p className="text-sm">Nenhum tipo de EPI encontrado.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {tiposFiltrados.map((t) => {
            const ca = statusCa(t);
            return (
              <div
                key={t.id}
                className={cn(
                  "group relative flex flex-col overflow-hidden rounded-2xl border bg-white shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-lg",
                  t.ativo ? "border-slate-200" : "border-slate-200 opacity-60"
                )}
              >
                {/* mesma faixa de destaque e mesmo cartão vertical do Grupos —
                    linguagem visual única pro módulo inteiro */}
                <div className="h-1 w-full bg-gradient-to-r from-blue-600 to-indigo-600" />

                <div className="flex flex-1 flex-col gap-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-sm shadow-blue-200">
                        <HardHat size={20} />
                      </span>
                      <div className="min-w-0 pt-0.5">
                        <p className="truncate text-sm font-semibold text-slate-800">{t.nome}</p>
                        <p className="truncate text-xs text-slate-500">
                          {[t.ca ? `CA ${t.ca}` : null, t.vida_util_dias ? `troca a cada ${t.vida_util_dias}d` : null].filter(Boolean).join(" · ") ||
                            "Sem CA cadastrado"}
                        </p>
                      </div>
                    </div>
                    <span
                      className={cn(
                        "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold",
                        t.ativo ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"
                      )}
                    >
                      {t.ativo ? "Ativo" : "Inativo"}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {ca && <span className={cn("rounded-full px-2.5 py-1 text-[11px] font-semibold", ca.className)}>{ca.label}</span>}
                    <span className={cn("inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold", statusEstoque(t))}>
                      <Boxes size={11} /> {t.estoque_atual} em estoque
                    </span>
                  </div>
                </div>

                {podeEditar && (
                  <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/60 px-4 py-2.5">
                    <Switch checked={t.ativo} onCheckedChange={() => alternarStatus(t)} label={`Marcar como ${t.ativo ? "inativo" : "ativo"}`} />
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setMovimentando(t)}
                        className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 transition-colors hover:bg-blue-50 hover:text-blue-600"
                        title="Movimentar estoque"
                      >
                        <Boxes size={13} /> Estoque
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditando(t)}
                        className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 transition-colors hover:bg-blue-50 hover:text-blue-600"
                      >
                        <Pencil size={13} /> Editar
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <TipoModal tipo={editando} onClose={() => setEditando(null)} onSalvo={carregar} />
      <EstoqueModal tipo={movimentando} onClose={() => setMovimentando(null)} onSalvo={carregar} />
    </div>
  );
}
