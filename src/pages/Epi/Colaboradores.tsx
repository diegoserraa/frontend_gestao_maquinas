import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Camera, ChevronRight, HardHat, Loader2, Pencil, Plus, Search, Upload, User, Users } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { DateInput } from "@/components/ui/date-input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { notify } from "@/lib/notify";
import { normalizeAndCompressImage } from "@/lib/imageCompression";
import { usePermissoes } from "@/modules/permissoes/usePermissoes";
import {
  alternarStatusColaborador,
  atualizarFotoColaborador,
  createColaborador,
  getColaboradores,
  getConformidade,
  getGrupos,
  updateColaborador,
} from "@/modules/epi/epiService";
import { EntregaEpiModal } from "@/components/modals/epi/EntregaEpiModal";
import { ImportarColaboradoresModal } from "@/components/modals/epi/ImportarColaboradoresModal";
import { FilaDeFotosModal } from "@/components/modals/epi/FilaDeFotosModal";
import type { Colaborador, EpiGrupo, NovoColaborador } from "@/modules/epi/epiTypes";

const SEM_GRUPO = "__sem_grupo__";

function Avatar({ fotoUrl, nome, className }: { fotoUrl: string | null; nome: string; className?: string }) {
  return fotoUrl ? (
    <img src={fotoUrl} alt={nome} className={cnAvatar(className)} />
  ) : (
    <span className={`${cnAvatar(className)} flex items-center justify-center bg-slate-100 text-slate-400`}>
      <User size={18} />
    </span>
  );
}
function cnAvatar(extra?: string) {
  return `size-10 shrink-0 rounded-full border border-slate-200 object-cover ${extra ?? ""}`;
}

function ColaboradorModal({
  colaborador,
  onClose,
  onSalvo,
}: {
  colaborador: Colaborador | "novo" | null;
  onClose: () => void;
  onSalvo: () => void;
}) {
  const aberto = colaborador !== null;
  const [dados, setDados] = useState<NovoColaborador>({ nome: "" });
  const [salvando, setSalvando] = useState(false);
  const [foto, setFoto] = useState<File | null>(null);
  const [fotoPreview, setFotoPreview] = useState<string | null>(null);
  const [grupos, setGrupos] = useState<EpiGrupo[]>([]);
  const inputFotoRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!aberto) return;
    setFoto(null);
    getGrupos()
      .then((lista) => setGrupos(lista.filter((g) => g.ativo)))
      .catch((e) => notify.error(e instanceof Error ? e.message : "Erro ao carregar grupos"));

    if (colaborador === "novo") {
      setDados({ nome: "" });
      setFotoPreview(null);
    } else if (colaborador) {
      setDados({
        nome: colaborador.nome,
        matricula: colaborador.matricula ?? "",
        cargo: colaborador.cargo ?? "",
        setor: colaborador.setor ?? "",
        data_admissao: colaborador.data_admissao ? colaborador.data_admissao.slice(0, 10) : "",
        grupo_id: colaborador.grupo_id,
      });
      setFotoPreview(colaborador.foto_url);
    }
  }, [colaborador, aberto]);

  async function selecionarFoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const comprimida = await normalizeAndCompressImage(file);
    setFoto(comprimida);
    setFotoPreview(URL.createObjectURL(comprimida));
    e.target.value = "";
  }

  async function salvar() {
    if (!dados.nome.trim()) return notify.error("Dê o nome do colaborador");

    setSalvando(true);
    try {
      let id: number;
      if (colaborador === "novo") {
        id = (await createColaborador(dados)).id;
        notify.success("Colaborador cadastrado");
      } else {
        id = colaborador!.id;
        await updateColaborador(id, dados);
        notify.success("Colaborador atualizado");
      }

      if (foto) {
        try {
          await atualizarFotoColaborador(id, foto);
        } catch (e) {
          notify.error(e instanceof Error ? e.message : "Colaborador salvo, mas a foto não foi enviada");
        }
      }

      onSalvo();
      onClose();
    } catch (e) {
      notify.error(e instanceof Error ? e.message : "Erro ao salvar colaborador");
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
              <Users size={20} />
            </span>
            <div className="min-w-0">
              <DialogTitle className="text-left text-lg font-semibold">
                {colaborador === "novo" ? "Novo colaborador" : "Editar colaborador"}
              </DialogTitle>
              <DialogDescription className="text-left text-xs text-slate-500 sm:text-sm">
                Não precisa de login no sistema.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto bg-slate-50/40 px-4 py-4 sm:px-6">
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => inputFotoRef.current?.click()}
              className="group relative flex size-20 items-center justify-center overflow-hidden rounded-full border-2 border-dashed border-slate-300 bg-white hover:border-blue-400"
              title="Adicionar foto"
            >
              {fotoPreview ? (
                <img src={fotoPreview} alt="Foto do colaborador" className="h-full w-full object-cover" />
              ) : (
                <User size={28} className="text-slate-300" />
              )}
              <span className="absolute inset-0 flex items-center justify-center bg-slate-900/0 text-white opacity-0 transition-all group-hover:bg-slate-900/40 group-hover:opacity-100">
                <Camera size={18} />
              </span>
            </button>
            <input ref={inputFotoRef} type="file" accept="image/*" capture="user" onChange={selecionarFoto} className="hidden" />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">Nome *</label>
            <Input value={dados.nome} onChange={(e) => setDados((d) => ({ ...d, nome: e.target.value }))} className="h-10 bg-white" />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">Matrícula</label>
              <Input value={dados.matricula ?? ""} onChange={(e) => setDados((d) => ({ ...d, matricula: e.target.value }))} className="h-10 bg-white" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">Cargo</label>
              <Input value={dados.cargo ?? ""} onChange={(e) => setDados((d) => ({ ...d, cargo: e.target.value }))} className="h-10 bg-white" />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">Setor</label>
              <Input value={dados.setor ?? ""} onChange={(e) => setDados((d) => ({ ...d, setor: e.target.value }))} className="h-10 bg-white" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">Data de admissão</label>
              <DateInput value={dados.data_admissao ?? ""} onChange={(value) => setDados((d) => ({ ...d, data_admissao: value }))} />
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">Grupo (GHE)</label>
            <Select
              value={dados.grupo_id ? String(dados.grupo_id) : SEM_GRUPO}
              onValueChange={(v) => setDados((d) => ({ ...d, grupo_id: v === SEM_GRUPO ? null : Number(v) }))}
            >
              <SelectTrigger className="h-10 w-full bg-white">
                <SelectValue placeholder="Sem grupo" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={SEM_GRUPO}>Sem grupo</SelectItem>
                {grupos.map((g) => (
                  <SelectItem key={g.id} value={String(g.id)}>
                    {g.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-[11px] text-slate-400">Define quais EPIs são obrigatórios pra esse colaborador no relatório de Conformidade.</p>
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

export default function Colaboradores() {
  const navigate = useNavigate();
  const { pode } = usePermissoes();
  const podeEditar = pode("epi.gerenciar_cadastro");
  const podeEntregar = pode("epi.registrar_entrega");

  const [colaboradores, setColaboradores] = useState<Colaborador[]>([]);
  const [busca, setBusca] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [editando, setEditando] = useState<Colaborador | "novo" | null>(null);
  const [importarAberto, setImportarAberto] = useState(false);
  const [filaFotosAberta, setFilaFotosAberta] = useState(false);
  const [entregaPara, setEntregaPara] = useState<Colaborador | null>(null);
  const [tiposPreSelecao, setTiposPreSelecao] = useState<number[] | undefined>(undefined);

  async function abrirEntrega(colaborador: Colaborador) {
    // busca a conformidade ANTES de abrir: o modal só lê tiposParaPreSelecionar
    // uma vez, no instante em que abre — chegar depois não adianta
    let pendentes: number[] | undefined;
    if (colaborador.grupo_id) {
      const conformidade = await getConformidade(colaborador.id).catch(() => []);
      const faltando = conformidade[0]?.itens.filter((i) => i.status !== "ok").map((i) => i.tipo_id) ?? [];
      if (faltando.length > 0) pendentes = faltando;
    }
    setTiposPreSelecao(pendentes);
    setEntregaPara(colaborador);
  }

  const semFoto = useMemo(() => colaboradores.filter((c) => c.ativo && !c.foto_url), [colaboradores]);

  const colaboradoresFiltrados = useMemo(() => {
    const alvo = busca.trim().toLowerCase();
    if (!alvo) return colaboradores;
    return colaboradores.filter(
      (c) => c.nome.toLowerCase().includes(alvo) || (c.matricula ?? "").toLowerCase().includes(alvo) || (c.setor ?? "").toLowerCase().includes(alvo)
    );
  }, [colaboradores, busca]);

  async function carregar() {
    setCarregando(true);
    try {
      setColaboradores(await getColaboradores());
    } catch (e) {
      notify.error(e instanceof Error ? e.message : "Erro ao carregar colaboradores");
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregar();
  }, []);

  async function alternarStatus(c: Colaborador) {
    try {
      await alternarStatusColaborador(c.id, !c.ativo);
      setColaboradores((prev) => prev.map((x) => (x.id === c.id ? { ...x, ativo: !x.ativo } : x)));
    } catch (e) {
      notify.error(e instanceof Error ? e.message : "Erro ao atualizar status");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <p className="text-xs text-slate-500">Cadastro leve, sem precisar criar login no sistema.</p>
        {podeEditar && (
          <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center">
            <button
              type="button"
              onClick={() => setImportarAberto(true)}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-600 hover:border-slate-300"
            >
              <Upload size={14} /> Importar funcionários
            </button>
            {semFoto.length > 0 && (
              <button
                type="button"
                onClick={() => setFilaFotosAberta(true)}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-700 hover:border-amber-300"
              >
                <Camera size={14} /> Fotos pendentes ({semFoto.length})
              </button>
            )}
            <button
              type="button"
              onClick={() => setEditando("novo")}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 px-3.5 py-2 text-xs font-medium text-white shadow-sm"
            >
              <Plus size={14} /> Novo colaborador
            </button>
          </div>
        )}
      </div>

      <div className="relative">
        <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar por nome, matrícula ou setor"
          className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-700 outline-none focus:border-blue-400"
        />
      </div>

      {carregando ? (
        <div className="flex items-center justify-center gap-2 py-16 text-slate-400">
          <Loader2 size={16} className="animate-spin" />
          <span className="text-sm">Carregando...</span>
        </div>
      ) : colaboradores.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white py-16 text-slate-400">
          <Users size={26} />
          <p className="text-sm">Nenhum colaborador cadastrado ainda.</p>
        </div>
      ) : colaboradoresFiltrados.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white py-16 text-slate-400">
          <Search size={26} />
          <p className="text-sm">Nenhum colaborador encontrado.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {colaboradoresFiltrados.map((c) => (
            <div key={c.id} className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                onClick={() => navigate(`/epi/colaboradores/${c.id}`)}
                className="group flex min-w-0 items-center gap-3 text-left sm:flex-1"
                title="Ver perfil completo e histórico de EPI"
              >
                <Avatar fotoUrl={c.foto_url} nome={c.nome} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-800 group-hover:text-blue-600">{c.nome}</p>
                  <p className="truncate text-xs text-slate-500">
                    {[c.matricula, c.cargo, c.setor, c.grupo_nome].filter(Boolean).join(" · ") || "-"}
                  </p>
                </div>
                <ChevronRight size={15} className="shrink-0 text-slate-300 group-hover:text-blue-400" />
              </button>
              <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                {podeEntregar && c.ativo && (
                  <button
                    type="button"
                    onClick={() => abrirEntrega(c)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-medium text-blue-700 hover:border-blue-300"
                  >
                    <HardHat size={13} /> Entregar EPI
                  </button>
                )}
                {podeEditar && (
                  <>
                    <button type="button" onClick={() => setEditando(c)} className="rounded-lg p-2 text-slate-400 hover:bg-blue-50 hover:text-blue-600" title="Editar">
                      <Pencil size={14} />
                    </button>
                    <Switch checked={c.ativo} onCheckedChange={() => alternarStatus(c)} label={c.ativo ? "Ativo" : "Inativo"} />
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <ColaboradorModal colaborador={editando} onClose={() => setEditando(null)} onSalvo={carregar} />
      <ImportarColaboradoresModal
        open={importarAberto}
        onClose={() => setImportarAberto(false)}
        onImportado={carregar}
        onAbrirFilaFotos={() => {
          setImportarAberto(false);
          setFilaFotosAberta(true);
        }}
      />
      <FilaDeFotosModal
        open={filaFotosAberta}
        onClose={() => setFilaFotosAberta(false)}
        pendentes={semFoto}
        onFotoSalva={(atualizado) => setColaboradores((prev) => prev.map((c) => (c.id === atualizado.id ? atualizado : c)))}
      />
      <EntregaEpiModal
        open={!!entregaPara}
        onClose={() => setEntregaPara(null)}
        colaboradorInicial={entregaPara}
        tiposParaPreSelecionar={tiposPreSelecao}
      />
    </div>
  );
}
