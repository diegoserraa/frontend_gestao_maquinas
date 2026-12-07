import { useEffect, useMemo, useState } from "react";
import { HardHat, Loader2, Pencil, Plus, Search, UsersRound } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { notify } from "@/lib/notify";
import { usePermissoes } from "@/modules/permissoes/usePermissoes";
import { alternarStatusGrupo, createGrupo, getGrupos, getTipos, updateGrupo } from "@/modules/epi/epiService";
import type { EpiGrupo, EpiTipo, NovoEpiGrupo } from "@/modules/epi/epiTypes";

function GrupoModal({ grupo, onClose, onSalvo }: { grupo: EpiGrupo | "novo" | null; onClose: () => void; onSalvo: () => void }) {
  const aberto = grupo !== null;
  const [dados, setDados] = useState<NovoEpiGrupo>({ nome: "", tipo_ids: [] });
  const [tipos, setTipos] = useState<EpiTipo[]>([]);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (!aberto) return;
    getTipos()
      .then((lista) => setTipos(lista.filter((t) => t.ativo)))
      .catch((e) => notify.error(e instanceof Error ? e.message : "Erro ao carregar tipos de EPI"));

    if (grupo === "novo") {
      setDados({ nome: "", tipo_ids: [] });
    } else if (grupo) {
      setDados({ nome: grupo.nome, descricao: grupo.descricao ?? "", tipo_ids: grupo.tipo_ids });
    }
  }, [grupo, aberto]);

  function alternarTipo(tipoId: number) {
    setDados((d) => ({
      ...d,
      tipo_ids: d.tipo_ids.includes(tipoId) ? d.tipo_ids.filter((id) => id !== tipoId) : [...d.tipo_ids, tipoId],
    }));
  }

  async function salvar() {
    if (!dados.nome.trim()) return notify.error("Dê o nome do grupo");
    if (dados.tipo_ids.length === 0) return notify.error("Marque ao menos um EPI obrigatório pra esse grupo");

    setSalvando(true);
    try {
      if (grupo === "novo") {
        await createGrupo(dados);
        notify.success("Grupo cadastrado");
      } else if (grupo) {
        await updateGrupo(grupo.id, dados);
        notify.success("Grupo atualizado");
      }
      onSalvo();
      onClose();
    } catch (e) {
      notify.error(e instanceof Error ? e.message : "Erro ao salvar grupo");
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
              <UsersRound size={20} />
            </span>
            <div className="min-w-0">
              <DialogTitle className="text-left text-lg font-semibold">{grupo === "novo" ? "Novo grupo (GHE)" : "Editar grupo"}</DialogTitle>
              <DialogDescription className="text-left text-xs text-slate-500 sm:text-sm">Ex.: "Soldadores", "Operadores de linha"</DialogDescription>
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
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">Descrição</label>
              <Input
                value={dados.descricao ?? ""}
                onChange={(e) => setDados((d) => ({ ...d, descricao: e.target.value }))}
                placeholder="Ex.: ruído e centelhas"
                className="h-10 bg-white"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">EPIs obrigatórios pra esse grupo *</label>
            {tipos.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-300 bg-white px-3 py-4 text-center text-xs text-slate-400">
                Cadastre tipos de EPI no Catálogo antes de criar um grupo.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {tipos.map((t) => {
                  const ativo = dados.tipo_ids.includes(t.id);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => alternarTipo(t.id)}
                      className={cn(
                        "rounded-xl border px-3 py-3 text-left text-xs font-semibold transition-all",
                        ativo ? "border-blue-600 bg-blue-600 text-white shadow-md" : "border-slate-200 bg-white text-slate-700 hover:border-blue-300"
                      )}
                    >
                      {t.nome}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          <p className="text-[11px] text-slate-400">
            O relatório de Conformidade compara essa lista com o que cada colaborador do grupo realmente tem em mãos.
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

export default function Grupos() {
  const { pode } = usePermissoes();
  const podeEditar = pode("epi.gerenciar_cadastro");

  const [grupos, setGrupos] = useState<EpiGrupo[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [editando, setEditando] = useState<EpiGrupo | "novo" | null>(null);
  const [busca, setBusca] = useState("");

  async function carregar() {
    setCarregando(true);
    try {
      setGrupos(await getGrupos());
    } catch (e) {
      notify.error(e instanceof Error ? e.message : "Erro ao carregar grupos");
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregar();
  }, []);

  async function alternarStatus(g: EpiGrupo) {
    try {
      await alternarStatusGrupo(g.id, !g.ativo);
      setGrupos((prev) => prev.map((x) => (x.id === g.id ? { ...x, ativo: !x.ativo } : x)));
    } catch (e) {
      notify.error(e instanceof Error ? e.message : "Erro ao atualizar status");
    }
  }

  const gruposFiltrados = useMemo(() => {
    const alvo = busca.trim().toLowerCase();
    if (!alvo) return grupos;
    return grupos.filter(
      (g) => g.nome.toLowerCase().includes(alvo) || (g.descricao ?? "").toLowerCase().includes(alvo) || g.tipos_nomes.some((n) => n.toLowerCase().includes(alvo))
    );
  }, [grupos, busca]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-slate-500">
          Grupos Homogêneos de Exposição (GHE) — define quais EPIs são obrigatórios pra cada função, pra comparar com o que foi
          realmente entregue.
        </p>
        {podeEditar && (
          <button
            type="button"
            onClick={() => setEditando("novo")}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 px-3.5 py-3 text-sm font-medium text-white shadow-sm sm:w-auto sm:shrink-0 sm:py-2 sm:text-xs"
          >
            <Plus size={16} /> Novo grupo
          </button>
        )}
      </div>

      {!carregando && grupos.length > 0 && (
        <div className="relative">
          <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por nome, descrição ou EPI"
            className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-700 outline-none focus:border-blue-400"
          />
        </div>
      )}

      {carregando ? (
        <div className="flex items-center justify-center gap-2 py-16 text-slate-400">
          <Loader2 size={16} className="animate-spin" />
          <span className="text-sm">Carregando...</span>
        </div>
      ) : grupos.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white py-16 text-slate-400">
          <UsersRound size={26} />
          <p className="text-sm">Nenhum grupo cadastrado ainda.</p>
        </div>
      ) : gruposFiltrados.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white py-16 text-slate-400">
          <Search size={26} />
          <p className="text-sm">Nenhum grupo encontrado.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {gruposFiltrados.map((g) => (
            <div
              key={g.id}
              className={cn(
                "group relative flex flex-col overflow-hidden rounded-2xl border bg-white shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-lg",
                g.ativo ? "border-slate-200" : "border-slate-200 opacity-60"
              )}
            >
              {/* faixa de destaque no topo — mesmo gradiente da marca usado no
                  modal, dá o "selo" visual de card premium sem precisar de
                  mais nenhuma cor nova no sistema */}
              <div className="h-1 w-full bg-gradient-to-r from-blue-600 to-indigo-600" />

              <div className="flex flex-1 flex-col gap-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-sm shadow-blue-200">
                      <UsersRound size={20} />
                    </span>
                    <div className="min-w-0 pt-0.5">
                      <p className="truncate text-sm font-semibold text-slate-800">{g.nome}</p>
                      <p className="truncate text-xs text-slate-500">{g.descricao || "Sem descrição"}</p>
                    </div>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold",
                      g.ativo ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"
                    )}
                  >
                    {g.ativo ? "Ativo" : "Inativo"}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
                  <HardHat size={13} />
                  {g.tipos_nomes.length} EPI{g.tipos_nomes.length === 1 ? "" : "s"} obrigatório{g.tipos_nomes.length === 1 ? "" : "s"}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {g.tipos_nomes.map((nome) => (
                    <span key={nome} className="rounded-full border border-blue-100 bg-blue-50/60 px-2.5 py-1 text-[11px] font-medium text-blue-700">
                      {nome}
                    </span>
                  ))}
                </div>
              </div>

              {podeEditar && (
                <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/60 px-4 py-2.5">
                  <Switch checked={g.ativo} onCheckedChange={() => alternarStatus(g)} label={`Marcar grupo como ${g.ativo ? "inativo" : "ativo"}`} />
                  <button
                    type="button"
                    onClick={() => setEditando(g)}
                    className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 transition-colors hover:bg-blue-50 hover:text-blue-600"
                  >
                    <Pencil size={13} /> Editar
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <GrupoModal grupo={editando} onClose={() => setEditando(null)} onSalvo={carregar} />
    </div>
  );
}
