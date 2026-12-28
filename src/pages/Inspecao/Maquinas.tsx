import { useEffect, useMemo, useState } from "react";
import { Search, ClipboardCheck, Loader2, Building2, AlertTriangle, Plus, QrCode } from "lucide-react";

import { cn } from "@/lib/utils";
import { notify } from "@/lib/notify";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { usePermissoes } from "@/modules/permissoes/usePermissoes";
import { getMachines, toggleInspecao } from "@/modules/machine/machineService";
import type { Machine } from "@/modules/machine/machineTypes";
import { VinculoExternoModal } from "@/modules/machine/VinculoExternoModal";
import { ExportarQrModal } from "@/modules/machine/ExportarQrModal";
import { getModelos } from "@/modules/inspecao/inspecaoService";
import type { InspecaoModelo } from "@/modules/inspecao/inspecaoTypes";
import { getMaintenanceStatus } from "@/lib/helperMachine";

type Rascunho = { modeloId: string; intervaloDias: string };

function LinhaMaquina({
  m,
  modelos,
  podeEditar,
  alterando,
  onAplicar,
  onExportar,
}: {
  m: Machine;
  modelos: InspecaoModelo[];
  podeEditar: boolean;
  alterando: boolean;
  onAplicar: (ativo: boolean, modeloId: string, intervaloDias: string) => void;
  onExportar: () => void;
}) {
  const [rascunho, setRascunho] = useState<Rascunho>({
    modeloId: m.inspecao_modelo_id ? String(m.inspecao_modelo_id) : "",
    intervaloDias: m.inspecao_intervalo_dias ? String(m.inspecao_intervalo_dias) : "",
  });

  const ativa = !!m.inspecao_ativo;
  const status = ativa ? getMaintenanceStatus(m.proxima_inspecao_em) : null;
  // acontece quando o modelo que essa máquina usava foi excluído — a
  // Inspeção continua ligada, mas fica sem checklist nenhum pra preencher
  const semModelo = ativa && !m.inspecao_modelo_id;

  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-xl border bg-white p-3.5 shadow-sm sm:flex-row sm:items-center sm:justify-between",
        semModelo ? "border-amber-300 bg-amber-50/40" : "border-slate-200"
      )}
    >
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
          <ClipboardCheck size={16} />
        </span>
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 truncate text-sm font-medium text-slate-800">
            {m.nome}
            {m.vinculo_externo && (
              <span
                title={
                  [m.sistema_origem, m.referencia_externa].filter(Boolean).join(" · ") ||
                  "Máquina do cliente — gerenciada no sistema dele"
                }
                className="inline-flex shrink-0 items-center gap-1 rounded-full bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-600"
              >
                <Building2 size={10} /> Cliente
              </span>
            )}
            {semModelo && (
              <span
                title="O modelo que essa máquina usava foi excluído — escolha outro"
                className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700"
              >
                <AlertTriangle size={11} /> sem modelo
              </span>
            )}
          </p>
          <p className="truncate text-xs text-slate-500">{m.setor?.nome ?? "Sem setor"}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
        <Select
          value={rascunho.modeloId}
          onValueChange={(v) => {
            setRascunho((r) => ({ ...r, modeloId: v }));
            if (ativa) onAplicar(true, v, rascunho.intervaloDias);
          }}
          disabled={!podeEditar}
        >
          <SelectTrigger className="h-9 w-full text-xs sm:w-40">
            <SelectValue placeholder="Modelo" />
          </SelectTrigger>
          <SelectContent>
            {modelos.map((mo) => (
              <SelectItem key={mo.id} value={String(mo.id)}>
                {mo.nome}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Input
          value={rascunho.intervaloDias}
          onChange={(e) => setRascunho((r) => ({ ...r, intervaloDias: e.target.value.replace(/\D/g, "") }))}
          onBlur={() => ativa && onAplicar(true, rascunho.modeloId, rascunho.intervaloDias)}
          disabled={!podeEditar}
          placeholder="a cada ___ dias"
          className="h-9 w-full text-xs sm:w-32"
        />

        {status && (
          <span className={cn("shrink-0 rounded-full px-2 py-1 text-[10px] font-semibold", status.className)}>
            {status.label}
          </span>
        )}

        <button
          type="button"
          onClick={onExportar}
          title="Gerar etiqueta com QR Code pra colar na máquina"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 shadow-sm transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
        >
          <QrCode size={13} /> QR Code
        </button>

        <div className="flex shrink-0 items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5">
          {alterando ? (
            <Loader2 size={15} className="animate-spin text-slate-400" />
          ) : (
            <Switch
              checked={ativa}
              onCheckedChange={(v) => onAplicar(v, rascunho.modeloId, rascunho.intervaloDias)}
              disabled={!podeEditar}
              label={`Ativar inspeção de ${m.nome}`}
            />
          )}
        </div>
      </div>
    </div>
  );
}

/** Ativa/desativa o módulo "Inspeção" por máquina + escolhe qual modelo de
 * checklist ela usa e a periodicidade opcional (lembrete automático). Sem
 * nenhuma máquina cadastrada (empresa que só contratou Inspeção, sem
 * Manutenção), oferece "Vincular máquina do cliente" — mesmo cadastro
 * enxuto que já existe pro Monitoramento (ver VinculoExternoModal). */
export default function InspecaoMaquinas() {
  const { pode } = usePermissoes();
  const podeEditar = pode("inspecao.configurar_modelos");

  const [maquinas, setMaquinas] = useState<Machine[]>([]);
  const [modelos, setModelos] = useState<InspecaoModelo[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [busca, setBusca] = useState("");
  const [alterando, setAlterando] = useState<number | null>(null);
  const [vinculoAberto, setVinculoAberto] = useState(false);
  const [exportando, setExportando] = useState<Machine | null>(null);

  async function carregar() {
    setCarregando(true);
    try {
      const [m, mo] = await Promise.all([getMachines(), getModelos()]);
      setMaquinas(m);
      setModelos(mo);
    } catch {
      notify.error("Erro ao carregar máquinas/modelos");
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregar();
  }, []);

  const filtradas = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    if (!termo) return maquinas;
    return maquinas.filter(
      (m) => m.nome.toLowerCase().includes(termo) || (m.setor?.nome ?? "").toLowerCase().includes(termo)
    );
  }, [maquinas, busca]);

  async function aplicar(m: Machine, ativo: boolean, modeloId: string, intervaloDias: string) {
    if (ativo && !modeloId) {
      notify.error("Escolha um modelo de checklist primeiro");
      return;
    }
    setAlterando(m.id);
    try {
      const atualizada = await toggleInspecao(
        m.id,
        ativo,
        modeloId ? Number(modeloId) : undefined,
        intervaloDias ? Number(intervaloDias) : undefined
      );
      setMaquinas((prev) => prev.map((x) => (x.id === m.id ? atualizada : x)));
      notify.success(ativo ? `"${m.nome}" agora usa Inspeção` : `"${m.nome}" saiu da Inspeção`);
    } catch (e) {
      notify.error(e instanceof Error ? e.message : "Erro ao atualizar inspeção dessa máquina");
    } finally {
      setAlterando(null);
    }
  }

  const totalAtivas = maquinas.filter((m) => m.inspecao_ativo).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Máquinas</h1>
          <p className="text-sm text-slate-500">
            Liga a Inspeção numa máquina já cadastrada, escolhe o modelo de checklist e, se quiser,
            a periodicidade pra receber um aviso automático quando vencer.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {/* só faz sentido quando a empresa ainda não tem NENHUMA máquina
              cadastrada (cliente 100% externo, só Inspeção contratada) —
              tendo cadastro, é só usar "Nova máquina" em Máquinas e ativar a
              Inspeção dela aqui embaixo, sem duplicar o fluxo */}
          {podeEditar && !carregando && maquinas.length === 0 && modelos.length > 0 && (
            <button
              type="button"
              onClick={() => setVinculoAberto(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 shadow-sm transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
            >
              <Plus size={14} /> Vincular máquina do cliente
            </button>
          )}
          <span className="inline-flex w-fit items-center gap-2 rounded-lg bg-blue-50 px-3 py-1.5 text-blue-700">
            <ClipboardCheck size={15} />
            <span className="text-base font-bold tabular-nums">{totalAtivas}</span>
            <span className="text-xs text-blue-600/70">/ {maquinas.length} com inspeção</span>
          </span>
        </div>
      </div>

      <div className="relative w-full sm:max-w-sm">
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar máquina ou setor..."
          className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-700 outline-none transition-colors placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        />
      </div>

      {modelos.length === 0 && !carregando && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-700">
          Nenhum modelo de checklist criado ainda — crie um na aba "Modelos" antes de ativar a
          Inspeção numa máquina.
        </p>
      )}

      {carregando ? (
        <div className="flex items-center justify-center gap-2 py-16 text-slate-400">
          <Loader2 size={16} className="animate-spin" />
          <span className="text-sm">Carregando...</span>
        </div>
      ) : maquinas.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-slate-300 bg-white py-16 text-slate-400">
          <Building2 size={26} />
          <div className="text-center">
            <p className="text-sm text-slate-500">Nenhuma máquina cadastrada ainda.</p>
            <p className="text-xs text-slate-400">
              Se o cliente gerencia o parque dele em outro sistema, vincule a máquina direto aqui.
            </p>
          </div>
          {podeEditar && modelos.length > 0 && (
            <button
              type="button"
              onClick={() => setVinculoAberto(true)}
              className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 px-3.5 py-2 text-xs font-medium text-white shadow-sm"
            >
              <Plus size={14} /> Vincular máquina do cliente
            </button>
          )}
        </div>
      ) : filtradas.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-white py-16 text-slate-400">
          <Building2 size={26} />
          <p className="text-sm">Nenhuma máquina encontrada.</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtradas.map((m) => (
            <LinhaMaquina
              key={m.id}
              m={m}
              modelos={modelos}
              podeEditar={podeEditar}
              alterando={alterando === m.id}
              onAplicar={(ativo, modeloId, intervaloDias) => aplicar(m, ativo, modeloId, intervaloDias)}
              onExportar={() => setExportando(m)}
            />
          ))}
        </div>
      )}

      <ExportarQrModal
        open={exportando !== null}
        onClose={() => setExportando(null)}
        setores={[]}
        maquinas={maquinas}
        maquina={exportando}
      />

      <VinculoExternoModal
        open={vinculoAberto}
        onClose={() => setVinculoAberto(false)}
        modulo="inspecao"
        modelos={modelos}
        onCriado={(maquina) => setMaquinas((prev) => [maquina, ...prev])}
      />
    </div>
  );
}
