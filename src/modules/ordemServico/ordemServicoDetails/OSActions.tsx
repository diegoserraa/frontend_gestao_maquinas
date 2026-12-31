import { useEffect, useState } from "react";
import {
  CheckCircle2,
  PlayCircle,
  ClipboardCheck,
  Ban,
  HardHat,
  UserPlus,
  Bell,
  Loader2,
  PauseCircle,
  Play,
} from "lucide-react";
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
} from "@/modules/ordemServico/ordemServicoService";
import type { OrdemServico, Tecnico } from "@/modules/ordemServico/ordemServicoType";
import { getRegrasOrdemServico } from "@/modules/configuracoes/configuracaoService";
import { extrairIdDaMaquina } from "@/modules/machine/qrMaquina";

import { usePermissoes } from "@/modules/permissoes/usePermissoes";
import { acoesDaOS } from "@/modules/ordemServico/regrasAcoesOS";
import { FinalizarOrdemServicoModal } from "@/components/modals/ordemServico/FinalizarOrdemServico";
import { CancelarOrdemServicoModal } from "@/components/modals/ordemServico/CancelarOrdemServico";
import { PausarOrdemServicoModal } from "@/components/modals/ordemServico/PausarOrdemServico";
import { OrdemServicoTimeline } from "@/modules/ordemServico/ordemDeServicoTimeline";
import { OSSugestaoIA } from "@/modules/ordemServico/ordemServicoDetails/OSSugestaoIA";

type Props = {
  os: OrdemServico;
  userRole: "ADMIN" | "GESTOR" | "TECNICO" | "OPERADOR";
  userId: number;
  tecnicos: Tecnico[];
  onRefresh: (nextStatus?: string) => void;
};

const BUTTON_COLORS = {
  slate: "border border-slate-200 bg-white hover:bg-slate-50 text-slate-700",
  blue: "bg-blue-600 hover:bg-blue-700 text-white",
  amber: "bg-amber-500 hover:bg-amber-600 text-white",
  orange: "bg-orange-500 hover:bg-orange-600 text-white",
  emerald: "bg-emerald-600 hover:bg-emerald-700 text-white",
  red: "bg-red-600 hover:bg-red-700 text-white",
  violet: "border border-violet-200 bg-violet-50 hover:bg-violet-100 text-violet-700",
} as const;

function ActionButton({
  color,
  icon,
  loading,
  onClick,
  children,
}: {
  color: keyof typeof BUTTON_COLORS;
  icon: React.ReactNode;
  loading?: boolean;
  onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={loading}
      className={`
        h-11 flex-1 min-w-[150px] rounded-xl flex items-center justify-center gap-1.5
        text-sm font-semibold whitespace-nowrap transition-all
        disabled:opacity-60 disabled:cursor-not-allowed
        active:scale-[0.98]
        ${BUTTON_COLORS[color]}
      `}
    >
      {loading ? <Loader2 size={15} className="animate-spin" /> : icon}
      {children}
    </button>
  );
}

export function OSActions({ os, userRole, userId, tecnicos, onRefresh }: Props) {
  const { pode } = usePermissoes();
  const [assumindo, setAssumindo] = useState(false);
  const [iniciando, setIniciando] = useState(false);
  const [retomando, setRetomando] = useState(false);
  const [openPausar, setOpenPausar] = useState(false);
  const [definindoExterno, setDefinindoExterno] = useState(false);
  const [atribuindo, setAtribuindo] = useState(false);
  const [tecnicoSelecionado, setTecnicoSelecionado] = useState("");

  const [openFinalizar, setOpenFinalizar] = useState(false);
  const [openCancelar, setOpenCancelar] = useState(false);


  const [timelineAberta, setTimelineAberta] = useState(false);
  const [exigirQrIniciar, setExigirQrIniciar] = useState(false);
  const [exigirFotoFinalizar, setExigirFotoFinalizar] = useState(false);
  const [scannerIniciarAberto, setScannerIniciarAberto] = useState(false);

  useEffect(() => {
    getRegrasOrdemServico()
      .then((regras) => {
        setExigirQrIniciar(regras.exigirQrIniciar);
        setExigirFotoFinalizar(regras.exigirFotoFinalizar);
      })
      .catch(() => undefined);
  }, []);

  // ── mesmas regras de sempre, copiadas 1:1 do OrdemServicoActions ──

  const isExterno = os.execucao_externa === true;
  const statusUpper = String(os.status ?? "").toUpperCase();
  const osAindaAberta = statusUpper !== "FINALIZADA" && statusUpper !== "CANCELADA";

 const tecnicoAtual = tecnicos.find(
  (t) => Number(t.id) === Number(os.id_tecnico)
);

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
  } = acoesDaOS(os, userId, pode, userRole);

  const semNenhumaAcao =
    !podeAssumir && !podeIniciar && !podePausar && !podeRetomar && !podeFinalizar && !podeCancelar && !podeAtribuir && !podeDefinirExterno;

  // ── handlers — mesma sequência de chamadas do componente original ──
  async function handleAssumir(e: React.MouseEvent) {
    e.stopPropagation();
    setAssumindo(true);
    try {
      await atribuirTecnicoOS(os.id, userId);
      onRefresh("ATRIBUIDA");
    } catch (err) {
      notify.error(err instanceof Error ? err.message : "Erro ao assumir atendimento");
    } finally {
      setAssumindo(false);
    }
  }

  async function handleIniciar(e: React.MouseEvent) {
    e.stopPropagation();
    // empresa exige provar que o técnico está perto da máquina: abre o
    // scanner em vez de chamar a API direto — quem valida de verdade
    // (bateu com a máquina da O.S.?) é o backend, isso aqui só evita uma
    // chamada que já se sabe que vai falhar
    if (exigirQrIniciar) {
      setScannerIniciarAberto(true);
      return;
    }
    await confirmarIniciar();
  }

  async function confirmarIniciar(maquinaConfirmadaId?: number) {
    setIniciando(true);
    try {
      await iniciarAtendimentoOS(os.id, maquinaConfirmadaId);
      onRefresh("EM_ANDAMENTO");
    } catch (err) {
      notify.error(err instanceof Error ? err.message : "Erro ao iniciar atendimento");
    } finally {
      setIniciando(false);
    }
  }

  function handleScanIniciar(valorEscaneado: string) {
    setScannerIniciarAberto(false);
    const maquinaId = extrairIdDaMaquina(valorEscaneado);
    if (maquinaId !== os.maquina_id) {
      notify.error("Esse QR é de outra máquina — escaneie o QR da máquina certa pra iniciar o atendimento");
      return;
    }
    confirmarIniciar(maquinaId);
  }

  async function handlePausar(motivo: string) {
    await pausarOS(os.id, motivo);
    onRefresh("PAUSADA");
  }

  async function handleRetomar(e: React.MouseEvent) {
    e.stopPropagation();
    setRetomando(true);
    try {
      await retomarOS(os.id);
      onRefresh("EM_ANDAMENTO");
    } catch (err) {
      notify.error(err instanceof Error ? err.message : "Erro ao retomar atendimento");
    } finally {
      setRetomando(false);
    }
  }

  async function handleFinalizar(
    resolucao: string,
    valorGasto: number,
    parceiro?: { id_parceiro: number; valor_parceiro: number } | null
  ) {
    await finalizarOS(os.id, resolucao, valorGasto, parceiro);
    setOpenFinalizar(false);
    onRefresh("FINALIZADA");
  }

  async function handleDefinirExterno(e: React.MouseEvent) {
    e.stopPropagation();
    setDefinindoExterno(true);
    try {
      // o parceiro já está executando: o servidor coloca a O.S. em andamento (o gestor não "inicia" atendimento)
      await atribuirExternoOS(os.id);
      onRefresh("EM_ANDAMENTO");
    } catch (err) {
      notify.error(err instanceof Error ? err.message : "Erro ao definir técnico externo");
    } finally {
      setDefinindoExterno(false);
    }
  }

  async function handleAtribuirTecnico(valor: string) {
    const tecnicoId = Number(valor);
    if (!tecnicoId) return;

    setAtribuindo(true);
    try {
      await atribuirTecnicoOS(os.id, tecnicoId);
      onRefresh();
    } catch (err) {
      notify.error(err instanceof Error ? err.message : "Erro ao atribuir técnico");
    } finally {
      setAtribuindo(false);
      setTecnicoSelecionado(""); // volta pro placeholder — é uma ação de disparo único, não um campo de formulário
    }
  }

async function handleConfirmarCancelamento(motivo: string) {
  try {
    await cancelarOS(os.id, motivo);
    setOpenCancelar(false);
    onRefresh("CANCELADA");
  } catch (err) {
    console.error("[OSActions] Erro ao cancelar OS:", err);
    throw err;
  }
}

  function handleAbrirTimeline(e: React.MouseEvent<HTMLButtonElement>) {
    e.preventDefault();
    e.stopPropagation();
    setTimelineAberta(true);
  }

  function handleFecharTimeline() {
    setTimelineAberta(false);
  }

  return (
    <div className="bg-white p-5 sm:p-6">
      <h2 className="text-xs font-semibold text-slate-400 uppercase tracking-wide">
        Ações
      </h2>

      {isExterno && (
        <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-violet-50 border border-violet-100">
          <HardHat size={15} className="text-violet-500 shrink-0" />
          <span className="text-xs font-medium text-violet-700">
            Execução por técnico externo
          </span>
        </div>
      )}

      {semNenhumaAcao && (
        <p className="text-sm text-slate-400">
          Nenhuma ação disponível para o seu perfil neste momento.
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={handleAbrirTimeline}
          className="
            h-11 flex-1 min-w-[150px] rounded-xl flex items-center justify-center gap-1.5
            text-sm font-semibold whitespace-nowrap transition-all active:scale-[0.98]
            border border-slate-200 bg-white hover:bg-slate-50 text-slate-700
          "
        >
          <Bell size={16} />
          Acompanhar OS
        </button>

        {osAindaAberta && <OSSugestaoIA osId={os.id} />}

        {podeAssumir && (
          <ActionButton color="blue" icon={<CheckCircle2 size={16} />} loading={assumindo} onClick={handleAssumir}>
            Assumir atendimento
          </ActionButton>
        )}

        {podeIniciar && (
          <ActionButton color="amber" icon={<PlayCircle size={16} />} loading={iniciando} onClick={handleIniciar}>
            Iniciar atendimento
          </ActionButton>
        )}

        {podePausar && (
          <ActionButton color="orange" icon={<PauseCircle size={16} />} onClick={(e) => { e.stopPropagation(); setOpenPausar(true); }}>
            Pausar atendimento
          </ActionButton>
        )}

        {podeRetomar && (
          <ActionButton color="blue" icon={<Play size={16} />} loading={retomando} onClick={handleRetomar}>
            Retomar atendimento
          </ActionButton>
        )}

        {podeDefinirExterno && (
          <ActionButton color="violet" icon={<HardHat size={16} />} loading={definindoExterno} onClick={handleDefinirExterno}>
            Definir técnico externo
          </ActionButton>
        )}

        {podeAtribuir && (
          <div className="relative flex-1 min-w-[150px]">
            <Select value={tecnicoSelecionado} onValueChange={handleAtribuirTecnico} disabled={atribuindo}>
              <SelectTrigger className="h-11 pl-9 font-semibold text-slate-700">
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
            <div className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-blue-600">
              {atribuindo ? <Loader2 size={16} className="animate-spin" /> : <UserPlus size={16} />}
            </div>
          </div>
        )}

        {podeFinalizar && (
          <ActionButton
            color="emerald"
            icon={<ClipboardCheck size={16} />}
            onClick={(e) => {
              e.stopPropagation();
              setOpenFinalizar(true);
            }}
          >
            Finalizar atendimento
          </ActionButton>
        )}

        {podeCancelar && (
          <ActionButton
            color="red"
            icon={<Ban size={16} />}
            onClick={(e) => {
              e.stopPropagation();
              setOpenCancelar(true);
            }}
          >
            Cancelar OS
          </ActionButton>
        )}
      </div>

      <PausarOrdemServicoModal
        open={openPausar}
        onClose={() => setOpenPausar(false)}
        onConfirm={handlePausar}
      />

      {/* MODAL FINALIZAR — já existente, reaproveitado sem alteração */}
      <FinalizarOrdemServicoModal
        open={openFinalizar}
        onClose={() => setOpenFinalizar(false)}
        osId={os.id}
        isExterno={isExterno}
        veioDeInspecao={os.veio_de_inspecao === true}
        exigirFoto={exigirFotoFinalizar}
        onConfirm={handleFinalizar}
      />

      {/* MODAL TIMELINE — "Acompanhar OS". z-index bem alto de propósito,
          pra nunca ficar escondido atrás de outro elemento com z-index
          alto no resto do app (header fixo, sidebar, etc). */}
      {timelineAberta &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 p-4"
            onClick={handleFecharTimeline}
          >
            <div
              className="w-full max-w-lg max-h-[90vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <OrdemServicoTimeline
                os={os}
                tecnicoNome={tecnicoAtual?.nome}
                onClose={handleFecharTimeline}
              />
            </div>
          </div>,
          document.body
        )}

      {/* MODAL CANCELAR — substitui o window.prompt por um formulário de verdade */}
      {openCancelar && (
<CancelarOrdemServicoModal
  open={openCancelar}
  onClose={() => setOpenCancelar(false)}
  onConfirm={handleConfirmarCancelamento}
/>
      )}

      {/* "exigir QR pra iniciar" ligado nas Configurações: a tela cheia do
          scanner, não uma chamada direta — a prova de proximidade é o
          próprio ato de escanear agora, não um scan de minutos atrás */}
      {scannerIniciarAberto &&
        createPortal(
          <PwaScanner
            titulo="Escanear máquina"
            subtitulo="Aponte para o QR da máquina pra iniciar o atendimento"
            onScan={handleScanIniciar}
            onClose={() => setScannerIniciarAberto(false)}
          />,
          document.body
        )}
    </div>
  );
}
