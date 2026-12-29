import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Boxes, Camera, Loader2, Plus, Trash2, Check, X } from "lucide-react";

import { usePermissoes } from "@/modules/permissoes/usePermissoes";
import { acoesDaOS } from "@/modules/ordemServico/regrasAcoesOS";
import type { OrdemServico } from "@/modules/ordemServico/ordemServicoType";
import type { UserRole } from "@/modules/login/loginType";
import {
  listarMateriais,
  extrairRecibo,
  confirmarMateriais,
  excluirMaterial,
  type OsMaterial,
  type RascunhoReciboItem,
} from "@/modules/ordemServico/osMaterialService";

type Props = {
  os: OrdemServico;
  userRole: UserRole;
  userId: number;
};

function formatarMoeda(valor: number): string {
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function OSMateriais({ os, userRole, userId }: Props) {
  const { pode } = usePermissoes();
  const acoes = acoesDaOS(os, userId, pode, userRole);
  // mesma regra de quem pode finalizar a O.S. — registrar material é parte do fechamento
  const podeEditar = acoes.finalizar || pode("os.agir_em_qualquer");

  const [materiais, setMateriais] = useState<OsMaterial[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [lendoRecibo, setLendoRecibo] = useState(false);
  const [rascunho, setRascunho] = useState<RascunhoReciboItem[] | null>(null);
  const [salvando, setSalvando] = useState(false);
  const inputFotoRef = useRef<HTMLInputElement>(null);

  const carregar = useCallback(async () => {
    setCarregando(true);
    try {
      setMateriais(await listarMateriais(os.id));
    } catch {
      toast.error("Não foi possível carregar os materiais da O.S.");
    } finally {
      setCarregando(false);
    }
  }, [os.id]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  async function handleFotoSelecionada(e: React.ChangeEvent<HTMLInputElement>) {
    const foto = e.target.files?.[0];
    e.target.value = "";
    if (!foto) return;

    setLendoRecibo(true);
    try {
      const resultado = await extrairRecibo(os.id, foto);
      setRascunho(resultado.itens);
      if (resultado.loja) {
        toast.success(`Recibo da ${resultado.loja} lido — confira os itens antes de salvar`);
      } else {
        toast.success("Recibo lido — confira os itens antes de salvar");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível ler o recibo");
    } finally {
      setLendoRecibo(false);
    }
  }

  function adicionarLinhaManual() {
    setRascunho((atual) => [...(atual ?? []), { descricao: "", quantidade: 1, valor_unitario: 0 }]);
  }

  function atualizarLinha(idx: number, campo: keyof RascunhoReciboItem, valor: string) {
    setRascunho((atual) => {
      if (!atual) return atual;
      const copia = [...atual];
      copia[idx] = {
        ...copia[idx],
        [campo]: campo === "descricao" ? valor : Number(valor.replace(",", ".")) || 0,
      };
      return copia;
    });
  }

  function removerLinha(idx: number) {
    setRascunho((atual) => (atual ? atual.filter((_, i) => i !== idx) : atual));
  }

  async function handleConfirmarRascunho() {
    if (!rascunho || rascunho.length === 0) return;
    const invalido = rascunho.some((i) => !i.descricao.trim());
    if (invalido) {
      toast.error("Preencha a descrição de todos os itens");
      return;
    }

    setSalvando(true);
    try {
      await confirmarMateriais(os.id, rascunho, "ia");
      toast.success("Materiais salvos");
      setRascunho(null);
      await carregar();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível salvar os materiais");
    } finally {
      setSalvando(false);
    }
  }

  async function handleExcluir(materialId: number) {
    try {
      await excluirMaterial(os.id, materialId);
      toast.success("Material removido");
      await carregar();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível remover o material");
    }
  }

  const totalConfirmado = materiais.reduce((acc, m) => acc + Number(m.valor_total), 0);

  return (
    <div className="bg-white p-5 sm:p-6">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Boxes size={17} className="text-slate-400" />
          <h2 className="font-semibold text-slate-800 text-sm">Materiais utilizados</h2>
        </div>
        {podeEditar && !rascunho && (
          <div className="flex gap-2">
            <input
              ref={inputFotoRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="sr-only"
              onChange={handleFotoSelecionada}
            />
            <button
              type="button"
              disabled={lendoRecibo}
              onClick={() => inputFotoRef.current?.click()}
              className="flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-100 disabled:opacity-60"
            >
              {lendoRecibo ? <Loader2 size={14} className="animate-spin" /> : <Camera size={14} />}
              {lendoRecibo ? "Lendo recibo..." : "Ler recibo com I.A."}
            </button>
          </div>
        )}
      </div>

      {carregando ? (
        <p className="text-xs text-slate-400">Carregando...</p>
      ) : (
        <>
          {materiais.length === 0 && !rascunho && (
            <p className="text-xs text-slate-400">Nenhum material registrado nessa O.S.</p>
          )}

          {materiais.length > 0 && (
            <div className="space-y-1.5 mb-3">
              {materiais.map((m) => (
                <div key={m.id} className="flex items-center justify-between text-xs border border-slate-100 rounded-lg px-3 py-2">
                  <div>
                    <span className="font-medium text-slate-700">{m.descricao}</span>
                    <span className="text-slate-400 ml-2">
                      {m.quantidade}x {formatarMoeda(Number(m.valor_unitario))}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-slate-700">{formatarMoeda(Number(m.valor_total))}</span>
                    {podeEditar && (
                      <button type="button" onClick={() => handleExcluir(m.id)} className="text-slate-300 hover:text-red-500">
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
              <div className="text-right text-xs font-semibold text-slate-700 pt-1">
                Total: {formatarMoeda(totalConfirmado)}
              </div>
            </div>
          )}

          {rascunho && (
            <div className="space-y-2 border border-blue-100 bg-blue-50/40 rounded-xl p-3">
              <p className="text-xs text-slate-500 mb-1">Confira os itens antes de salvar — você pode corrigir qualquer campo.</p>
              {rascunho.map((item, idx) => (
                <div key={idx} className="grid grid-cols-[1fr_60px_90px_auto] gap-2 items-center">
                  <input
                    value={item.descricao}
                    onChange={(e) => atualizarLinha(idx, "descricao", e.target.value)}
                    placeholder="Descrição"
                    className="text-xs rounded-lg border border-slate-200 px-2 py-1.5"
                  />
                  <input
                    value={item.quantidade}
                    onChange={(e) => atualizarLinha(idx, "quantidade", e.target.value)}
                    placeholder="Qtd"
                    className="text-xs rounded-lg border border-slate-200 px-2 py-1.5"
                  />
                  <input
                    value={item.valor_unitario}
                    onChange={(e) => atualizarLinha(idx, "valor_unitario", e.target.value)}
                    placeholder="Valor unit."
                    className="text-xs rounded-lg border border-slate-200 px-2 py-1.5"
                  />
                  <button type="button" onClick={() => removerLinha(idx)} className="text-slate-300 hover:text-red-500">
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={adicionarLinhaManual}
                  className="flex items-center gap-1 text-xs text-blue-600 hover:underline"
                >
                  <Plus size={13} /> Adicionar item
                </button>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setRascunho(null)}
                    className="flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100"
                  >
                    <X size={13} /> Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={salvando}
                    onClick={handleConfirmarRascunho}
                    className="flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-60"
                  >
                    {salvando ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />} Confirmar e salvar
                  </button>
                </div>
              </div>
            </div>
          )}

          {podeEditar && !rascunho && (
            <button
              type="button"
              onClick={adicionarLinhaManual}
              className="mt-1 flex items-center gap-1 text-xs text-blue-600 hover:underline"
            >
              <Plus size={13} /> Adicionar material manualmente
            </button>
          )}
        </>
      )}
    </div>
  );
}
