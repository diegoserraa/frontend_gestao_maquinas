import { useEffect, useState } from "react";
import { Camera, ListChecks, Loader2, Plus, Trash2, Pencil, Wrench, X } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { ConfirmDialog } from "@/components/modals/machine/confirmDialog";
import { notify } from "@/lib/notify";
import { usePermissoes } from "@/modules/permissoes/usePermissoes";
import { createModelo, deleteModelo, getModelos, updateModelo } from "@/modules/inspecao/inspecaoService";
import type { InspecaoModelo } from "@/modules/inspecao/inspecaoTypes";

type ItemRascunho = { pergunta: string; fotoObrigatoria: boolean };

function ModeloModal({
  modelo,
  onClose,
  onSalvo,
}: {
  modelo: InspecaoModelo | "novo" | null;
  onClose: () => void;
  onSalvo: () => void;
}) {
  const aberto = modelo !== null;
  const [nome, setNome] = useState("");
  const [itens, setItens] = useState<ItemRascunho[]>([{ pergunta: "", fotoObrigatoria: false }]);
  const [abrirOsAutomatico, setAbrirOsAutomatico] = useState(false);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (!aberto) return;
    if (modelo === "novo") {
      setNome("");
      setItens([{ pergunta: "", fotoObrigatoria: false }]);
      setAbrirOsAutomatico(false);
    } else if (modelo) {
      setNome(modelo.nome);
      setItens(modelo.itens.map((i) => ({ pergunta: i.pergunta, fotoObrigatoria: i.foto_obrigatoria })));
      setAbrirOsAutomatico(modelo.abrir_os_automatico);
    }
  }, [modelo, aberto]);

  function alterarPergunta(i: number, pergunta: string) {
    setItens((prev) => prev.map((it, idx) => (idx === i ? { ...it, pergunta } : it)));
  }

  function alternarFoto(i: number) {
    setItens((prev) => prev.map((it, idx) => (idx === i ? { ...it, fotoObrigatoria: !it.fotoObrigatoria } : it)));
  }

  function removerItem(i: number) {
    setItens((prev) => prev.filter((_, idx) => idx !== i));
  }

  const totalFotoObrigatoria = itens.filter((i) => i.fotoObrigatoria && i.pergunta.trim()).length;

  async function salvar() {
    if (!nome.trim()) return notify.error("Dê um nome pro modelo");
    const validos = itens
      .map((i) => ({ pergunta: i.pergunta.trim(), fotoObrigatoria: i.fotoObrigatoria }))
      .filter((i) => i.pergunta.length > 0);
    if (validos.length === 0) return notify.error("Adicione pelo menos uma pergunta");

    setSalvando(true);
    try {
      const dados = {
        nome: nome.trim(),
        abrir_os_automatico: abrirOsAutomatico,
        itens: validos.map((it, idx) => ({ ordem: idx + 1, pergunta: it.pergunta, foto_obrigatoria: it.fotoObrigatoria })),
      };
      if (modelo === "novo") {
        await createModelo(dados);
        notify.success("Modelo criado");
      } else if (modelo) {
        await updateModelo(modelo.id, dados);
        notify.success("Modelo atualizado");
      }
      onSalvo();
      onClose();
    } catch (e) {
      notify.error(e instanceof Error ? e.message : "Erro ao salvar modelo");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Dialog open={aberto} onOpenChange={(v) => !v && onClose()}>
      {/* checklist pode crescer bastante (10-20+ perguntas) — diferente dos
          modais curtos (ex.: VinculoExternoModal), aqui precisa do mesmo
          esqueleto "header fixo + corpo rolável + rodapé fixo" das telas de
          cadastro (ver AdicionarEditarUser/Sector/Partner), senão o botão
          "Salvar" pode ficar inacessível com a lista grande no celular */}
      <DialogContent className="flex max-h-[85vh] w-[95vw] flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:w-full sm:max-w-xl">
        <DialogHeader className="shrink-0 border-b bg-gradient-to-b from-slate-50/80 to-white px-4 pb-4 pt-5 text-left sm:px-6 sm:pt-6">
          <div className="flex items-center gap-3 pr-8">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-sm shadow-blue-200">
              <ListChecks size={20} />
            </span>
            <div className="min-w-0 flex-1">
              <DialogTitle className="text-left text-lg font-semibold">
                {modelo === "novo" ? "Novo modelo de checklist" : "Editar modelo"}
              </DialogTitle>
              <DialogDescription className="text-left text-xs text-slate-500 sm:text-sm">
                Ex.: "Prensa", "Torno", "Genérico"
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto bg-slate-50/40 px-4 py-4 sm:px-6">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">Nome do modelo *</label>
            <Input
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Ex.: Prensa hidráulica"
              className="h-10 bg-white focus-visible:border-blue-400 focus-visible:ring-2 focus-visible:ring-blue-100"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">Perguntas do checklist *</label>
              <div className="flex items-center gap-1.5">
                <span className="rounded-full bg-slate-200/70 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                  {itens.filter((i) => i.pergunta.trim()).length} pergunta(s)
                </span>
                {totalFotoObrigatoria > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
                    <Camera size={10} /> {totalFotoObrigatoria} com foto
                  </span>
                )}
              </div>
            </div>

            <div className="space-y-2">
              {itens.map((item, i) => (
                <div
                  key={i}
                  className="group flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2 py-1.5 shadow-sm transition-colors focus-within:border-blue-300 focus-within:ring-2 focus-within:ring-blue-100"
                >
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[11px] font-bold text-slate-500">
                    {i + 1}
                  </span>
                  <Input
                    value={item.pergunta}
                    onChange={(e) => alterarPergunta(i, e.target.value)}
                    placeholder="Ex.: Botão de emergência funciona?"
                    className="h-9 border-0 bg-transparent px-1 shadow-none focus-visible:ring-0"
                  />

                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        onClick={() => alternarFoto(i)}
                        className={cn(
                          "flex size-8 shrink-0 items-center justify-center rounded-lg transition-colors",
                          item.fotoObrigatoria
                            ? "bg-blue-50 text-blue-600 hover:bg-blue-100"
                            : "text-slate-300 hover:bg-slate-100 hover:text-slate-500"
                        )}
                      >
                        <Camera size={15} />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="top">
                      <p className="text-xs">
                        {item.fotoObrigatoria
                          ? "Foto obrigatória quando reprovado — clique pra desativar"
                          : "Exigir foto quando esse item for reprovado"}
                      </p>
                    </TooltipContent>
                  </Tooltip>

                  <button
                    type="button"
                    onClick={() => removerItem(i)}
                    disabled={itens.length <= 1}
                    className="shrink-0 rounded-lg p-2 text-slate-300 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-30"
                    title="Remover pergunta"
                  >
                    <X size={15} />
                  </button>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setItens((prev) => [...prev, { pergunta: "", fotoObrigatoria: false }])}
              className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-500 hover:border-blue-300 hover:text-blue-600"
            >
              <Plus size={13} /> Adicionar pergunta
            </button>

            <p className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <Camera size={11} /> Clique no ícone de câmera pra exigir foto só naquele item, quando reprovado.
            </p>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-3 shadow-sm">
            <div className="flex min-w-0 items-center gap-3">
              <span
                className={cn(
                  "flex size-9 shrink-0 items-center justify-center rounded-lg",
                  abrirOsAutomatico ? "bg-amber-50 text-amber-600" : "bg-slate-100 text-slate-400"
                )}
              >
                <Wrench size={16} />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-700">Abrir O.S. automaticamente</p>
                <p className="text-xs text-slate-500">
                  Qualquer item desse checklist respondido NÃO OK já sai com uma O.S. corretiva aberta e
                  vinculada, sem precisar do botão manual. Deixe desligado pra decidir caso a caso.
                </p>
              </div>
            </div>
            <Switch checked={abrirOsAutomatico} onCheckedChange={setAbrirOsAutomatico} label="Abrir O.S. automaticamente" />
          </div>
        </div>

        <DialogFooter className="shrink-0 flex flex-col-reverse gap-2 border-t bg-white px-4 py-3 sm:flex-row sm:justify-end sm:px-6">
          <Button type="button" variant="outline" onClick={onClose} className="h-10 w-full sm:h-9 sm:w-auto">
            Cancelar
          </Button>
          <Button
            type="button"
            onClick={salvar}
            disabled={salvando}
            className="h-10 w-full gap-1.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white sm:h-9 sm:w-auto"
          >
            {salvando ? <Loader2 size={14} className="animate-spin" /> : null}
            Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function Modelos() {
  const { pode } = usePermissoes();
  const podeEditar = pode("inspecao.configurar_modelos");

  const [modelos, setModelos] = useState<InspecaoModelo[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [editando, setEditando] = useState<InspecaoModelo | "novo" | null>(null);
  const [excluindo, setExcluindo] = useState<InspecaoModelo | null>(null);
  const [excluindoCarregando, setExcluindoCarregando] = useState(false);

  async function carregar() {
    setCarregando(true);
    try {
      setModelos(await getModelos());
    } catch (e) {
      notify.error(e instanceof Error ? e.message : "Erro ao carregar modelos");
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregar();
  }, []);

  async function confirmarExclusao() {
    if (!excluindo) return;
    setExcluindoCarregando(true);
    try {
      await deleteModelo(excluindo.id);
      notify.success("Modelo excluído");
      setExcluindo(null);
      carregar();
    } catch (e) {
      notify.error(e instanceof Error ? e.message : "Erro ao excluir modelo");
    } finally {
      setExcluindoCarregando(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-slate-500">
          Cada modelo é um checklist reutilizável por tipo de máquina — não precisa de um por
          máquina individual.
        </p>
        {podeEditar && (
          <button
            type="button"
            onClick={() => setEditando("novo")}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 px-3.5 py-3 text-sm font-medium text-white shadow-sm sm:w-auto sm:shrink-0 sm:py-2 sm:text-xs"
          >
            <Plus size={16} /> Novo modelo
          </button>
        )}
      </div>

      {carregando ? (
        <div className="flex items-center justify-center gap-2 py-16 text-slate-400">
          <Loader2 size={16} className="animate-spin" />
          <span className="text-sm">Carregando...</span>
        </div>
      ) : modelos.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white py-16 text-slate-400">
          <ListChecks size={26} />
          <p className="text-sm">Nenhum modelo de checklist ainda.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 2xl:grid-cols-3">
          {modelos.map((m) => {
            const totalComFoto = m.itens.filter((i) => i.foto_obrigatoria).length;
            return (
              <div
                key={m.id}
                className="flex h-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-3 p-3.5">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                      <ListChecks size={16} />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-800">{m.nome}</p>
                      <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                        <span>{m.itens.length} pergunta(s)</span>
                        {totalComFoto > 0 && (
                          <span
                            title={`${totalComFoto} pergunta(s) exigem foto quando reprovadas`}
                            className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700"
                          >
                            <Camera size={10} /> {totalComFoto} com foto
                          </span>
                        )}
                        {m.abrir_os_automatico && (
                          <span
                            title="Abre O.S. corretiva automaticamente pra itens reprovados"
                            className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700"
                          >
                            <Wrench size={10} /> O.S. automática
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  {podeEditar && (
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setEditando(m)}
                        className="rounded-lg p-2 text-slate-400 hover:bg-blue-50 hover:text-blue-600"
                        title="Editar"
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setExcluindo(m)}
                        className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        title="Excluir"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  )}
                </div>
                <ul className="grid flex-1 auto-rows-min grid-cols-1 content-start gap-x-4 gap-y-1 border-t border-slate-100 bg-slate-50/50 px-3.5 py-2.5 lg:grid-cols-2">
                  {m.itens.map((i) => (
                    <li key={i.id ?? i.ordem} className="flex items-start gap-1.5 text-xs text-slate-500">
                      <span className="shrink-0 text-slate-400">{i.ordem}.</span>
                      <span className="min-w-0">{i.pergunta}</span>
                      {i.foto_obrigatoria && (
                        <Camera size={11} className="shrink-0 text-blue-500" aria-label="Exige foto quando reprovado" />
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      )}

      <ModeloModal modelo={editando} onClose={() => setEditando(null)} onSalvo={carregar} />

      <ConfirmDialog
        open={!!excluindo}
        title="Excluir modelo de checklist"
        description={`Excluir o modelo "${excluindo?.nome}"? Máquinas que usam ele precisarão escolher outro — o histórico de inspeções já feitas com ele continua intacto.`}
        loading={excluindoCarregando}
        onOpenChange={(v) => !v && setExcluindo(null)}
        onConfirm={confirmarExclusao}
      />
    </div>
  );
}
