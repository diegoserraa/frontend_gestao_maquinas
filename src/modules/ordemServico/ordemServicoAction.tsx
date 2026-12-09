import { Eye, ClipboardList, HardHat } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import PwaScanner from "@/components/pwa/PwaScanner";

import { notify } from "@/lib/notify";
import {
  atribuirTecnicoOS,
  atribuirExternoOS,
  iniciarAtendimentoOS,
  pausarOS,
  retomarOS,
  finalizarOS,
  cancelarOS,
} from "./ordemServicoService";

import type { OrdemServico } from "../machineDetails/machineDetailsTypes";
import type { Tecnico } from "./ordemServicoType";
import { usePermissoes } from "@/modules/permissoes/usePermissoes";
import { acoesDaOS } from "./regrasAcoesOS";
import { getConfiguracoes } from "@/modules/configuracoes/configuracaoService";
import { extrairIdDaMaquina } from "@/modules/machine/qrMaquina";

import { FinalizarOrdemServicoModal } from "../../components/modals/ordemServico/FinalizarOrdemServico";
import { CancelarOrdemServicoModal } from "../../components/modals/ordemServico/CancelarOrdemServico";
import { PausarOrdemServicoModal } from "../../components/modals/ordemServico/PausarOrdemServico";

type Props = {
  mode?: "table" | "panel" | "mobile";
  ordem?: OrdemServico;
  /** mantido por compatibilidade: as regras agora vêm das permissões do usuário */
  userRole?: "ADMIN" | "GESTOR" | "TECNICO" | "OPERADOR";
  userId?: number;
  tecnicos?: Tecnico[];
  machineId?: number;
  onCreateOS?: (machineId: number) => void;
  onViewOS?: () => void;
  onRefresh?: (nextStatus?: string) => void; // 👈 agora aceita o hint do próximo status
  onView?: (os: OrdemServico) => void;

};

export function OrdemServicoActions({
  mode = "table",
  ordem,
  userId = 0,
  tecnicos = [],
  machineId,
  onCreateOS,
  onViewOS,
  onRefresh,
  onView,

}: Props) {
  const [openFinalizar, setOpenFinalizar] = useState(false);
  const [osSelecionada, setOsSelecionada] = useState<OrdemServico | null>(null);
  const [definindoExterno, setDefinindoExterno] = useState(false);
  const [openCancelar, setOpenCancelar] = useState(false);
  const [openPausar, setOpenPausar] = useState(false);
  const [tecnicoSelecionado, setTecnicoSelecionado] = useState("");
  const [exigirQrIniciar, setExigirQrIniciar] = useState(false);
  const [exigirFotoFinalizar, setExigirFotoFinalizar] = useState(false);
  const [osParaIniciar, setOsParaIniciar] = useState<OrdemServico | null>(null);

  useEffect(() => {
    getConfiguracoes()
      .then((config) => {
        setExigirQrIniciar(config["os.exigir_qr_iniciar"] === "true");
        setExigirFotoFinalizar(config["os.exigir_foto_finalizar"] === "true");
      })
      .catch(() => undefined);
  }, []);

  async function confirmarIniciar(ordemAlvo: OrdemServico, maquinaConfirmadaId?: number) {
    try {
      await iniciarAtendimentoOS(ordemAlvo.id, maquinaConfirmadaId);
      onRefresh?.("EM_ANDAMENTO");
    } catch (err) {
      notify.error(err instanceof Error ? err.message : "Erro ao iniciar atendimento");
    }
  }

  function handleIniciarClick(ordemAlvo: OrdemServico) {
    if (exigirQrIniciar) {
      setOsParaIniciar(ordemAlvo);
      return;
    }
    confirmarIniciar(ordemAlvo);
  }

  function handleScanIniciar(valorEscaneado: string) {
    const ordemAlvo = osParaIniciar;
    setOsParaIniciar(null);
    if (!ordemAlvo) return;

    const maquinaId = extrairIdDaMaquina(valorEscaneado);
    if (maquinaId !== ordemAlvo.maquina_id) {
      notify.error("Esse QR é de outra máquina — escaneie o QR da máquina certa pra iniciar o atendimento");
      return;
    }
    confirmarIniciar(ordemAlvo, maquinaId);
  }


  const { pode, podeQualquer, role } = usePermissoes();
  const podeCriarOS = pode("os.criar");
  const podeVerOS = podeQualquer("os.ver", "os.ver_proprias");

  /* =========================
     PAINEL DA MÁQUINA
  ========================= */
  if (mode === "panel") {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
        {podeCriarOS && (
            <button
              onClick={() => machineId && onCreateOS?.(machineId)}
              className="
                group flex items-center gap-3 rounded-xl
                border border-blue-100 bg-blue-50
                px-4 py-3 w-full
                transition-all duration-150
                hover:shadow-sm hover:-translate-y-px
                active:scale-[0.98]
              "
            >
              <div className="h-8 w-8 rounded-lg flex items-center justify-center bg-blue-100 text-blue-600">
                <ClipboardList size={15} />
              </div>
              <span className="text-[12px] font-semibold text-blue-700">
                Abrir OS
              </span>
            </button>
        )}

        {podeVerOS && (
            <button
              onClick={onViewOS}
              className="
                group flex items-center gap-3 rounded-xl
                border border-slate-200 bg-slate-50
                px-4 py-3 w-full
                transition-all duration-150
                hover:shadow-sm hover:-translate-y-px
                active:scale-[0.98]
              "
            >
              <div className="h-8 w-8 rounded-lg flex items-center justify-center bg-slate-100 text-slate-600">
                <Eye size={15} />
              </div>
              <span className="text-[12px] font-semibold text-slate-700">
                Ver última OS
              </span>
            </button>
        )}
      </div>
    );
  }

  /* =========================
     AÇÕES DA TABELA / MOBILE
  ========================= */

  if (!ordem) return null;

  const isExterno = ordem.execucao_externa === true;
 

  // quais botões mostrar: permissões do usuário + estado da O.S. (ver regrasAcoesOS.ts)
  const {
    assumir: podeAssumir,
    iniciar: podeIniciar,
    pausar: podePausar,
    retomar: podeRetomar,
    finalizar: podeFinalizar,
    atribuir: podeAtribuir,
    definirExterno: podeDefinirExterno,
    cancelar: podeCancelar,
  } = acoesDaOS(ordem, userId, pode, role);

    async function handleCancelar(motivo: string) {
  if (!osSelecionada) return;

  // sem try/catch aqui de propósito: o modal (CancelarOrdemServicoModal) é
  // quem envolve esta chamada no try/catch dele e mostra o erro — engolir
  // aqui faria o modal achar que deu certo e fechar sozinho mesmo falhando
  await cancelarOS(osSelecionada.id, motivo);

  setOpenCancelar(false);
  setOsSelecionada(null);

  onRefresh?.("CANCELADA");
}
  async function handleDefinirExterno(e: React.MouseEvent) {
    e.stopPropagation();
    if (!ordem) return;

    try {
      setDefinindoExterno(true);
      // o parceiro já está executando: o servidor coloca a O.S. direto em andamento
      // (o gestor não "inicia" atendimento; ele define o executor externo e, no fim, finaliza)
      await atribuirExternoOS(ordem.id);
      onRefresh?.("EM_ANDAMENTO");
    } catch (err) {
      notify.error(err instanceof Error ? err.message : "Erro ao definir técnico externo");
    } finally {
      setDefinindoExterno(false);
    }
  }

  async function handleAtribuirTecnico(valor: string) {
    if (!ordem) return;
    const tecnicoId = Number(valor);
    if (!tecnicoId) return;
    try {
      await atribuirTecnicoOS(ordem.id, tecnicoId);
      onRefresh?.();
    } catch (err) {
      notify.error(err instanceof Error ? err.message : "Erro ao atribuir técnico");
    } finally {
      setTecnicoSelecionado(""); // volta pro placeholder — é uma ação de disparo único, não um campo de formulário
    }
  }

  async function handlePausar(motivo: string) {
    if (!osSelecionada) return;
    await pausarOS(osSelecionada.id, motivo);
    setOsSelecionada(null);
    onRefresh?.("PAUSADA");
  }

  async function handleRetomar(e: React.MouseEvent) {
    e.stopPropagation();
    if (!ordem) return;

    try {
      await retomarOS(ordem.id);
      onRefresh?.("EM_ANDAMENTO");
    } catch (err) {
      notify.error(err instanceof Error ? err.message : "Erro ao retomar atendimento");
    }
  }

  async function handleFinalizar(
    resolucao: string,
    valorGasto: number,
    parceiro?: { id_parceiro: number; valor_parceiro: number } | null
  ) {
    if (!osSelecionada) return;
    await finalizarOS(osSelecionada.id, resolucao, valorGasto, parceiro);
    setOpenFinalizar(false);
    setOsSelecionada(null);
    onRefresh?.("FINALIZADA"); // 👈
  }

  /* =========================
     MODO MOBILE
  ========================= */
  if (mode === "mobile") {
    return (
      <>
        <div className="flex flex-col gap-2 w-full">
          {isExterno && (
            <div className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-violet-50 border border-violet-100">
              <HardHat size={13} className="text-violet-500 shrink-0" />
              <span className="text-[11px] font-medium text-violet-700">
                Execução por técnico externo
              </span>
            </div>
          )}

          {podeAssumir && (
            <button
              onClick={async (e) => {
                e.stopPropagation();
                try {
                  await atribuirTecnicoOS(ordem.id, userId);
                  onRefresh?.("ATRIBUIDA"); // 👈
                } catch (err) {
                  notify.error(err instanceof Error ? err.message : "Erro ao assumir atendimento");
                }
              }}
              className="w-full h-10 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
            >
              Assumir atendimento
            </button>
          )}

          {podeIniciar && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                handleIniciarClick(ordem);
              }}
              className="w-full h-10 rounded-lg bg-amber-500 text-white text-sm font-medium hover:bg-amber-600"
            >
              Iniciar atendimento
            </button>
          )}

          {podePausar && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                setOsSelecionada(ordem);
                setOpenPausar(true);
              }}
              className="w-full h-10 rounded-lg bg-orange-500 text-white text-sm font-medium hover:bg-orange-600"
            >
              Pausar atendimento
            </button>
          )}

          {podeRetomar && (
            <button
              onClick={handleRetomar}
              className="w-full h-10 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
            >
              Retomar atendimento
            </button>
          )}

          {podeFinalizar && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                setOsSelecionada(ordem);
                setOpenFinalizar(true);
              }}
              className="w-full h-10 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700"
            >
              Finalizar atendimento
            </button>
          )}

          {podeDefinirExterno && (
            <button
              onClick={handleDefinirExterno}
              disabled={definindoExterno}
              className="w-full h-10 rounded-lg border border-violet-200 bg-violet-50 text-violet-700 text-sm font-medium hover:bg-violet-100 disabled:opacity-50"
            >
              {definindoExterno ? "Definindo..." : "Definir técnico externo"}
            </button>
          )}

          {podeAtribuir && (
            <div onClick={(e) => e.stopPropagation()}>
              <Select value={tecnicoSelecionado} onValueChange={handleAtribuirTecnico}>
                <SelectTrigger className="w-full h-10 rounded-lg text-sm">
                  <SelectValue placeholder="Atribuir técnico" />
                </SelectTrigger>
                <SelectContent>
                  {tecnicos.map((tecnico) => (
                    <SelectItem key={tecnico.id} value={String(tecnico.id)}>
                      {tecnico.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

  {podeCancelar && (
  <button
    onClick={(e) => {
      e.stopPropagation();
      setOsSelecionada(ordem);
      setOpenCancelar(true);
    }}
    className="w-full h-10 rounded-lg bg-red-600 text-white text-sm font-medium hover:bg-red-700"
  >
    Cancelar OS
  </button>
)}

          <button
            onClick={(e) => {
              e.stopPropagation();
              onView?.(ordem);
            }}
            className="w-full h-10 rounded-lg border border-slate-200 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50"
          >
            Ver detalhes
          </button>
        </div>

       {/* MODAL FINALIZAR */}
{osSelecionada && (
  <FinalizarOrdemServicoModal
    open={openFinalizar}
    onClose={() => {
      setOpenFinalizar(false);
      setOsSelecionada(null);
    }}
    osId={osSelecionada.id}
    isExterno={osSelecionada.execucao_externa === true}
    veioDeInspecao={osSelecionada.veio_de_inspecao === true}
    exigirFoto={exigirFotoFinalizar}
    onConfirm={handleFinalizar}
  />
)}

{/* MODAL PAUSAR */}
<PausarOrdemServicoModal
  open={openPausar}
  onClose={() => {
    setOpenPausar(false);
    setOsSelecionada(null);
  }}
  onConfirm={handlePausar}
/>

{/* MODAL CANCELAR */}
{osSelecionada && (
  <CancelarOrdemServicoModal
  open={openCancelar}
  onClose={() => {
    setOpenCancelar(false);
    setOsSelecionada(null);
  }}
  onConfirm={handleCancelar}
/>
)}
      </>
    );
  }

  /* =========================
     MODO TABLE (padrão)
  ========================= */
  return (
    <>
      <div className="flex items-center">
        <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1 flex-wrap">
          {isExterno && (
            <span className="flex items-center gap-1 px-2 py-1 rounded text-[10px] font-medium bg-violet-50 text-violet-700 border border-violet-100">
              <HardHat size={11} />
              Externo
            </span>
          )}

          {podeAssumir && (
            <button
              onClick={async (e) => {
                e.stopPropagation();
                try {
                  await atribuirTecnicoOS(ordem.id, userId);
                  onRefresh?.("ATRIBUIDA"); // 👈
                } catch (err) {
                  notify.error(err instanceof Error ? err.message : "Erro ao assumir atendimento");
                }
              }}
              className="rounded px-2 py-1 text-[11px] font-medium text-blue-700 hover:bg-blue-100"
            >
              Assumir
            </button>
          )}

          {podeIniciar && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                handleIniciarClick(ordem);
              }}
              className="rounded px-2 py-1 text-[11px] font-medium text-amber-700 hover:bg-amber-100"
            >
              Iniciar
            </button>
          )}

          {podePausar && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                setOsSelecionada(ordem);
                setOpenPausar(true);
              }}
              className="rounded px-2 py-1 text-[11px] font-medium text-orange-700 hover:bg-orange-100"
            >
              Pausar
            </button>
          )}

          {podeRetomar && (
            <button
              onClick={handleRetomar}
              className="rounded px-2 py-1 text-[11px] font-medium text-blue-700 hover:bg-blue-100"
            >
              Retomar
            </button>
          )}

          {podeFinalizar && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                setOsSelecionada(ordem);
                setOpenFinalizar(true);
              }}
              className="rounded px-2 py-1 text-[11px] font-medium text-emerald-700 hover:bg-emerald-100"
            >
              Finalizar
            </button>
          )}

          {podeDefinirExterno && (
            <button
              onClick={handleDefinirExterno}
              disabled={definindoExterno}
              className="rounded px-2 py-1 text-[11px] font-medium text-violet-700 hover:bg-violet-100 disabled:opacity-50"
            >
              {definindoExterno ? "Definindo..." : "Técnico externo"}
            </button>
          )}

          {podeAtribuir && (
            <div onClick={(e) => e.stopPropagation()}>
              <Select value={tecnicoSelecionado} onValueChange={handleAtribuirTecnico}>
                <SelectTrigger className="h-8 w-fit rounded-md px-2 text-xs [&_svg]:size-3.5">
                  <SelectValue placeholder="Atribuir" />
                </SelectTrigger>
                <SelectContent>
                  {tecnicos.map((tecnico) => (
                    <SelectItem key={tecnico.id} value={String(tecnico.id)}>
                      {tecnico.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

    {podeCancelar && (
  <button
    onClick={(e) => {
      e.stopPropagation();
      setOsSelecionada(ordem);
      setOpenCancelar(true);
    }}
    className="rounded px-2 py-1 text-[11px] font-medium text-red-600 hover:bg-red-100"
  >
    Cancelar
  </button>
)}
          <button
            onClick={(e) => {
              e.stopPropagation();
              onView?.(ordem);
            }}
            className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 text-slate-500 hover:bg-slate-100"
          >
            <Eye size={14} />
          </button>
        </div>
      </div>

      {/* MODAL FINALIZAR */}
      {/* MODAL FINALIZAR */}
{osSelecionada && (
  <FinalizarOrdemServicoModal
    open={openFinalizar}
    onClose={() => {
      setOpenFinalizar(false);
      setOsSelecionada(null);
    }}
    osId={osSelecionada.id}
    isExterno={osSelecionada.execucao_externa === true}
    veioDeInspecao={osSelecionada.veio_de_inspecao === true}
    exigirFoto={exigirFotoFinalizar}
    onConfirm={handleFinalizar}
  />
)}

{/* MODAL PAUSAR */}
<PausarOrdemServicoModal
  open={openPausar}
  onClose={() => {
    setOpenPausar(false);
    setOsSelecionada(null);
  }}
  onConfirm={handlePausar}
/>

{/* MODAL CANCELAR */}
<CancelarOrdemServicoModal
  open={openCancelar}
  onClose={() => {
    setOpenCancelar(false);
    setOsSelecionada(null);
  }}
  onConfirm={handleCancelar}
/>

{/* "exigir QR pra iniciar" ligado nas Configurações */}
{osParaIniciar &&
  createPortal(
    <PwaScanner
      titulo="Escanear máquina"
      subtitulo="Aponte para o QR da máquina pra iniciar o atendimento"
      onScan={handleScanIniciar}
      onClose={() => setOsParaIniciar(null)}
    />,
    document.body
  )}
    </>
  );
}
