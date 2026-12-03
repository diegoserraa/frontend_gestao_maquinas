import { useEffect, useState } from "react";
import { HardHat, Loader2, Pencil, Plus } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { notify } from "@/lib/notify";
import { usePermissoes } from "@/modules/permissoes/usePermissoes";
import { alternarStatusTipo, createTipo, getTipos, updateTipo } from "@/modules/epi/epiService";
import type { EpiTipo, NovoEpiTipo } from "@/modules/epi/epiTypes";

function statusCa(tipo: EpiTipo): { label: string; className: string } | null {
  if (!tipo.validade_ca) return null;
  const dias = Math.ceil((new Date(tipo.validade_ca).getTime() - Date.now()) / 86_400_000);
  if (dias < 0) return { label: "CA vencido", className: "bg-red-50 text-red-700" };
  if (dias <= 30) return { label: `CA vence em ${dias}d`, className: "bg-amber-50 text-amber-700" };
  return { label: "CA em dia", className: "bg-emerald-50 text-emerald-700" };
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
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">Nome *</label>
            <Input value={dados.nome} onChange={(e) => setDados((d) => ({ ...d, nome: e.target.value }))} className="h-10 bg-white" />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">CA (Certificado de Aprovação)</label>
            <Input value={dados.ca ?? ""} onChange={(e) => setDados((d) => ({ ...d, ca: e.target.value }))} className="h-10 bg-white" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">Validade do CA</label>
              <Input
                type="date"
                value={dados.validade_ca ?? ""}
                onChange={(e) => setDados((d) => ({ ...d, validade_ca: e.target.value }))}
                className="h-10 bg-white"
              />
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

export default function Catalogo() {
  const { pode } = usePermissoes();
  const podeEditar = pode("epi.gerenciar_cadastro");

  const [tipos, setTipos] = useState<EpiTipo[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [editando, setEditando] = useState<EpiTipo | "novo" | null>(null);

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

  async function alternarStatus(t: EpiTipo) {
    try {
      await alternarStatusTipo(t.id, !t.ativo);
      setTipos((prev) => prev.map((x) => (x.id === t.id ? { ...x, ativo: !x.ativo } : x)));
    } catch (e) {
      notify.error(e instanceof Error ? e.message : "Erro ao atualizar status");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-slate-500">Catálogo de tipos de EPI, com CA e vida útil pra calcular a próxima troca.</p>
        {podeEditar && (
          <button
            type="button"
            onClick={() => setEditando("novo")}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 px-3.5 py-2 text-xs font-medium text-white shadow-sm sm:w-auto"
          >
            <Plus size={14} /> Novo tipo
          </button>
        )}
      </div>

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
      ) : (
        <div className="space-y-2">
          {tipos.map((t) => {
            const ca = statusCa(t);
            return (
              <div key={t.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-sm font-medium text-slate-800">{t.nome}</p>
                    {ca && <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold", ca.className)}>{ca.label}</span>}
                  </div>
                  <p className="truncate text-xs text-slate-500">
                    {[t.ca ? `CA ${t.ca}` : null, t.vida_util_dias ? `troca a cada ${t.vida_util_dias}d` : null].filter(Boolean).join(" · ") || "-"}
                  </p>
                </div>
                {podeEditar && (
                  <div className="flex shrink-0 items-center gap-2">
                    <button type="button" onClick={() => setEditando(t)} className="rounded-lg p-2 text-slate-400 hover:bg-blue-50 hover:text-blue-600" title="Editar">
                      <Pencil size={14} />
                    </button>
                    <Switch checked={t.ativo} onCheckedChange={() => alternarStatus(t)} label={t.ativo ? "Ativo" : "Inativo"} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <TipoModal tipo={editando} onClose={() => setEditando(null)} onSalvo={carregar} />
    </div>
  );
}
