import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronDown, Download, ExternalLink, HardHat, Loader2, Plus, Search, X } from "lucide-react";

import { cn } from "@/lib/utils";
import { notify } from "@/lib/notify";
import { baixarArquivo } from "@/lib/baixarArquivo";
import { usePermissoes } from "@/modules/permissoes/usePermissoes";
import { cancelarItem, getEntrega, getEntregas } from "@/modules/epi/epiService";
import { gerarPdfFichaEpi } from "@/modules/epi/epiFichaPdf";
import { itensAtuais } from "@/modules/epi/epiStatus";
import { MOTIVOS_ENTREGA } from "@/modules/epi/epiTypes";
import type { EpiEntrega, EpiEntregaItem } from "@/modules/epi/epiTypes";
import { EntregaEpiModal } from "@/components/modals/epi/EntregaEpiModal";
import { CancelarItemEpiModal } from "@/components/modals/epi/CancelarItemEpiModal";

type GrupoColaborador = {
  colaboradorId: number;
  nome: string;
  matricula: string | null;
  /** mais recente primeiro — mesma ordem da listagem original */
  entregas: EpiEntrega[];
};

/** Uma linha por colaborador, não por ficha — quem recebeu EPI várias vezes
 * (ex.: reposição) não deve se repetir na lista; tudo daquela pessoa mora
 * dentro do mesmo "expandir". */
function agruparPorColaborador(entregas: EpiEntrega[]): GrupoColaborador[] {
  const mapa = new Map<number, GrupoColaborador>();
  for (const entrega of entregas) {
    let grupo = mapa.get(entrega.colaborador_id);
    if (!grupo) {
      grupo = { colaboradorId: entrega.colaborador_id, nome: entrega.colaborador_nome, matricula: entrega.colaborador_matricula, entregas: [] };
      mapa.set(entrega.colaborador_id, grupo);
    }
    grupo.entregas.push(entrega);
  }
  return [...mapa.values()];
}

function formatarData(iso: string): string {
  return new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

function formatarDataCurta(iso: string): string {
  return new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
}

/** Linha de UM item dentro do detalhe expandido. */
function LinhaItem({ item, podeCancelar, onCancelado }: { item: EpiEntregaItem; podeCancelar: boolean; onCancelado: () => void }) {
  const [modalAberto, setModalAberto] = useState(false);

  async function confirmarCancelamento(motivo: string) {
    await cancelarItem(item.id, motivo);
    notify.success("Item cancelado");
    onCancelado();
  }

  return (
    <div className={cn("flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 py-2 first:border-t-0", item.cancelada_em && "opacity-50")}>
      <div className="min-w-0">
        <p className={cn("text-sm text-slate-700", item.cancelada_em && "line-through")}>
          {item.quantidade}× {item.tipo_nome}
          {item.ca_no_momento && <span className="text-slate-400"> · CA {item.ca_no_momento}</span>}
        </p>
        <p className="text-xs text-slate-500">
          {MOTIVOS_ENTREGA.find((m) => m.valor === item.motivo)?.label}
          {item.cancelada_em && ` · cancelado: ${item.cancelada_motivo}`}
        </p>
      </div>
      {podeCancelar && !item.cancelada_em && (
        <button
          type="button"
          onClick={() => setModalAberto(true)}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2 py-1 text-[11px] font-medium text-red-700 hover:border-red-300"
        >
          <X size={11} /> Cancelar
        </button>
      )}
      <CancelarItemEpiModal open={modalAberto} onClose={() => setModalAberto(false)} onConfirm={confirmarCancelamento} />
    </div>
  );
}

/** Chips resumindo os itens — usado na linha fechada (tabela e cartão), sem precisar expandir pra ver o que o colaborador tem em mãos hoje. */
function ChipsItens({ itens }: { itens: EpiEntregaItem[] }) {
  if (itens.length === 0) return <span className="text-xs text-slate-400">—</span>;
  return (
    <div className="flex flex-wrap gap-1">
      {itens.map((i) => (
        <span
          key={i.id}
          className={cn(
            "inline-flex items-center rounded-full border px-2 py-0.5 text-[11px]",
            i.cancelada_em ? "border-slate-200 bg-slate-50 text-slate-400 line-through" : "border-slate-200 bg-slate-50 text-slate-600"
          )}
        >
          {i.quantidade}× {i.tipo_nome}
        </span>
      ))}
    </div>
  );
}

/** Uma entrega — dados já vêm completos na listagem, então abrir não precisa buscar
 * nada; só recarrega essa entrega específica depois de cancelar um item. */
function useEntregaExpansivel(entregaOriginal: EpiEntrega) {
  const [detalhe, setDetalhe] = useState(entregaOriginal);
  const [carregando, setCarregando] = useState(false);

  async function recarregar() {
    setCarregando(true);
    try {
      setDetalhe(await getEntrega(entregaOriginal.id));
    } catch (e) {
      notify.error(e instanceof Error ? e.message : "Erro ao carregar entrega");
    } finally {
      setCarregando(false);
    }
  }

  return { detalhe, carregando, recarregar };
}

/** Uma ficha dentro do histórico já expandido do colaborador — sempre visível
 * (o colaborador já está expandido, não precisa de mais um clique). */
function FichaNoGrupo({ entrega, podeCancelar }: { entrega: EpiEntrega; podeCancelar: boolean }) {
  const { detalhe, carregando, recarregar } = useEntregaExpansivel(entrega);
  const [baixando, setBaixando] = useState(false);

  async function baixarPdf() {
    setBaixando(true);
    try {
      const pdf = await gerarPdfFichaEpi(detalhe);
      baixarArquivo(pdf, `ficha-epi-${detalhe.colaborador_nome.toLowerCase().replace(/\s+/g, "-")}-${detalhe.id}.pdf`);
    } catch (e) {
      notify.error(e instanceof Error ? e.message : "Erro ao gerar PDF");
    } finally {
      setBaixando(false);
    }
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-medium text-slate-400">{formatarData(entrega.criado_em)} · entregue por {entrega.entregue_por_nome}</p>
        <button
          type="button"
          onClick={baixarPdf}
          disabled={baixando}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-500 hover:border-blue-300 hover:text-blue-600 disabled:opacity-50"
        >
          {baixando ? <Loader2 size={11} className="animate-spin" /> : <Download size={11} />}
          Ficha (PDF)
        </button>
      </div>

      {carregando ? (
        <div className="flex items-center justify-center gap-2 py-4 text-slate-400">
          <Loader2 size={13} className="animate-spin" />
          <span className="text-xs">Atualizando...</span>
        </div>
      ) : (
        <>
          {detalhe.itens.map((i) => (
            <LinhaItem key={i.id} item={i} podeCancelar={podeCancelar} onCancelado={recarregar} />
          ))}
          <p className="mt-2 text-xs text-slate-400">{detalhe.treinamento_realizado ? "Treinamento registrado" : "Sem treinamento registrado"}</p>
        </>
      )}
    </div>
  );
}

/** Conteúdo expandido de um colaborador: todas as fichas dele, mais recente primeiro. */
function DetalheGrupo({ grupo, podeCancelar }: { grupo: GrupoColaborador; podeCancelar: boolean }) {
  const navigate = useNavigate();
  return (
    <div className="space-y-2">
      {grupo.entregas.map((entrega) => (
        <FichaNoGrupo key={entrega.id} entrega={entrega} podeCancelar={podeCancelar} />
      ))}
      <button
        type="button"
        onClick={() => navigate(`/epi/colaboradores/${grupo.colaboradorId}`)}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:text-blue-700"
      >
        <ExternalLink size={12} /> Ver perfil completo e exportar tudo
      </button>
    </div>
  );
}

function LinhaGrupo({ grupo, aberta, onToggle, podeCancelar }: { grupo: GrupoColaborador; aberta: boolean; onToggle: () => void; podeCancelar: boolean }) {
  const atuais = useMemo(() => itensAtuais(grupo.entregas), [grupo.entregas]);

  return (
    <>
      <tr onClick={onToggle} className={cn("cursor-pointer border-t border-slate-100 hover:bg-slate-50/80", aberta && "bg-slate-50")}>
        <td className="py-3 pl-4 pr-3">
          <div className="flex items-center gap-2.5">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <HardHat size={14} />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-slate-800">{grupo.nome}</p>
              {grupo.matricula && <p className="text-xs text-slate-400">Matrícula {grupo.matricula}</p>}
            </div>
          </div>
        </td>
        <td className="max-w-xs py-3 pr-3">
          <ChipsItens itens={atuais} />
        </td>
        <td className="whitespace-nowrap py-3 pr-3 text-sm text-slate-500">{formatarData(grupo.entregas[0].criado_em)}</td>
        <td className="whitespace-nowrap py-3 pr-4 text-sm text-slate-500">
          {grupo.entregas.length} {grupo.entregas.length === 1 ? "ficha" : "fichas"}
        </td>
        <td className="w-8 py-3 pr-4">
          <ChevronDown size={16} className={cn("shrink-0 text-slate-400 transition-transform", aberta && "rotate-180")} />
        </td>
      </tr>
      {aberta && (
        <tr className="border-t border-slate-100 bg-slate-50/60">
          <td colSpan={5} className="px-4 py-3">
            <DetalheGrupo grupo={grupo} podeCancelar={podeCancelar} />
          </td>
        </tr>
      )}
    </>
  );
}

function CardMobile({ grupo, aberta, onToggle, podeCancelar }: { grupo: GrupoColaborador; aberta: boolean; onToggle: () => void; podeCancelar: boolean }) {
  const atuais = useMemo(() => itensAtuais(grupo.entregas), [grupo.entregas]);

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <button type="button" onClick={onToggle} className="flex w-full items-start justify-between gap-3 p-3.5 text-left">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
            <HardHat size={16} />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-slate-800">{grupo.nome}</p>
            <p className="truncate text-xs text-slate-500">
              {formatarDataCurta(grupo.entregas[0].criado_em)} · {grupo.entregas.length} {grupo.entregas.length === 1 ? "ficha" : "fichas"}
            </p>
            <div className="mt-1.5">
              <ChipsItens itens={atuais} />
            </div>
          </div>
        </div>
        <ChevronDown size={16} className={cn("mt-1.5 shrink-0 text-slate-400 transition-transform", aberta && "rotate-180")} />
      </button>

      {aberta && (
        <div className="border-t border-slate-100 px-3.5 pb-3.5 pt-3">
          <DetalheGrupo grupo={grupo} podeCancelar={podeCancelar} />
        </div>
      )}
    </div>
  );
}

export default function EpiHistorico() {
  const { pode } = usePermissoes();
  const podeEntregar = pode("epi.registrar_entrega");
  const podeCancelar = pode("epi.cancelar_entrega");

  const [entregas, setEntregas] = useState<EpiEntrega[]>([]);
  const [busca, setBusca] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [novaEntregaAberta, setNovaEntregaAberta] = useState(false);
  // acordeão: só um colaborador aberto por vez, pra lista não crescer sem parar
  const [abertoId, setAbertoId] = useState<number | null>(null);

  async function carregar() {
    setCarregando(true);
    try {
      setEntregas(await getEntregas());
    } catch (e) {
      notify.error(e instanceof Error ? e.message : "Erro ao carregar entregas");
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregar();
  }, []);

  const entregasFiltradas = useMemo(() => {
    const alvo = busca.trim().toLowerCase();
    if (!alvo) return entregas;
    return entregas.filter(
      (e) => e.colaborador_nome.toLowerCase().includes(alvo) || (e.colaborador_matricula ?? "").toLowerCase().includes(alvo)
    );
  }, [entregas, busca]);

  // a listagem já vem mais recente primeiro, então o primeiro encontro de
  // cada colaborador já define a ordem certa do grupo (quem recebeu algo
  // por último aparece primeiro)
  const grupos = useMemo(() => agruparPorColaborador(entregasFiltradas), [entregasFiltradas]);

  function alternar(colaboradorId: number) {
    setAbertoId((atual) => (atual === colaboradorId ? null : colaboradorId));
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-slate-500">Entregas de EPI já registradas, por colaborador — mais recentes primeiro.</p>
        {podeEntregar && (
          <button
            type="button"
            onClick={() => setNovaEntregaAberta(true)}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 px-3.5 py-2 text-xs font-medium text-white shadow-sm sm:w-auto"
          >
            <Plus size={14} /> Nova entrega
          </button>
        )}
      </div>

      <div className="relative">
        <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar por colaborador ou matrícula"
          className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-700 outline-none focus:border-blue-400"
        />
      </div>

      {carregando ? (
        <div className="flex items-center justify-center gap-2 py-16 text-slate-400">
          <Loader2 size={16} className="animate-spin" />
          <span className="text-sm">Carregando...</span>
        </div>
      ) : entregas.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white py-16 text-slate-400">
          <HardHat size={26} />
          <p className="text-sm">Nenhuma entrega registrada ainda.</p>
        </div>
      ) : grupos.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white py-16 text-slate-400">
          <Search size={26} />
          <p className="text-sm">Nenhuma entrega encontrada.</p>
        </div>
      ) : (
        <>
          {/* Desktop/tablet: uma linha por colaborador, expande pra ver todas as fichas dele */}
          <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm md:block">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <th className="py-2.5 pl-4 pr-3 font-semibold">Colaborador</th>
                  <th className="py-2.5 pr-3 font-semibold">Itens em mãos</th>
                  <th className="py-2.5 pr-3 font-semibold">Última entrega</th>
                  <th className="py-2.5 pr-3 font-semibold">Fichas</th>
                  <th className="w-8 py-2.5 pr-4" />
                </tr>
              </thead>
              <tbody>
                {grupos.map((g) => (
                  <LinhaGrupo
                    key={g.colaboradorId}
                    grupo={g}
                    aberta={abertoId === g.colaboradorId}
                    onToggle={() => alternar(g.colaboradorId)}
                    podeCancelar={podeCancelar}
                  />
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile: cartões (tabela não cabe bem em tela pequena) */}
          <div className="space-y-2.5 md:hidden">
            {grupos.map((g) => (
              <CardMobile
                key={g.colaboradorId}
                grupo={g}
                aberta={abertoId === g.colaboradorId}
                onToggle={() => alternar(g.colaboradorId)}
                podeCancelar={podeCancelar}
              />
            ))}
          </div>
        </>
      )}

      <EntregaEpiModal open={novaEntregaAberta} onClose={() => setNovaEntregaAberta(false)} onRegistrada={carregar} />
    </div>
  );
}
