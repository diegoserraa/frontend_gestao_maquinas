import { useEffect, useState } from "react";
import { AlarmClock, Camera, Clock, Image as ImageIcon, ListOrdered, Loader2 } from "lucide-react";

import { cn } from "@/lib/utils";
import { notify } from "@/lib/notify";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { usePermissoes } from "@/modules/permissoes/usePermissoes";
import { getConfiguracoes, salvarConfiguracao } from "@/modules/configuracoes/configuracaoService";
import type { ConfiguracoesEmpresa } from "@/modules/configuracoes/configuracaoTypes";
import { CardConfiguracao, CardGrupoConfiguracao, LinhaConfiguracao, CampoNumero } from "./componentes";

const PRIORIDADES = [
  { valor: "BAIXA", label: "Baixa" },
  { valor: "MEDIA", label: "Média" },
  { valor: "ALTA", label: "Alta" },
  { valor: "CRITICA", label: "Crítica" },
];

// "19" sozinho não diz nada pra quem não é técnico — mostrar como horário
// (19:00) é muito mais claro que um número de hora avulso.
const HORAS_DIA = Array.from({ length: 24 }, (_, h) => ({
  valor: String(h),
  label: `${String(h).padStart(2, "0")}:00`,
}));

const OPCOES_INTERVALO_SLA = [
  { valor: "5", label: "A cada 5 minutos" },
  { valor: "10", label: "A cada 10 minutos" },
  { valor: "15", label: "A cada 15 minutos" },
  { valor: "30", label: "A cada 30 minutos" },
  { valor: "60", label: "De hora em hora" },
  { valor: "120", label: "A cada 2 horas" },
  { valor: "240", label: "A cada 4 horas" },
  { valor: "720", label: "A cada 12 horas" },
  { valor: "1440", label: "1 vez por dia" },
];

// mesmas cores já usadas nos badges de prioridade em outras telas (ordens de serviço)
const PONTO_PRIORIDADE: Record<string, string> = { BAIXA: "bg-slate-400", MEDIA: "bg-blue-500", ALTA: "bg-amber-500", CRITICA: "bg-red-500" };
const CHIP_PRIORIDADE: Record<string, string> = {
  BAIXA: "bg-slate-50 text-slate-600 border-slate-200",
  MEDIA: "bg-blue-50 text-blue-600 border-blue-100",
  ALTA: "bg-amber-50 text-amber-600 border-amber-100",
  CRITICA: "bg-red-50 text-red-600 border-red-100",
};

/** Um dropdown por posição, lado a lado da 1ª pra 4ª — escolher um nível numa
 * posição só desloca o resto, sem precisar arrastar nem clicar em setas. */
function CampoOrdemPrioridade({
  valor,
  disabled,
  ocupado,
  onSalvar,
}: {
  valor: string;
  disabled: boolean;
  ocupado: boolean;
  onSalvar: (valor: string) => void;
}) {
  const ordem = valor.split(",");

  function escolher(posicao: number, nivel: string) {
    const nova = ordem.filter((p) => p !== nivel);
    nova.splice(posicao, 0, nivel);
    onSalvar(nova.join(","));
  }

  return (
    <div className={cn(ocupado && "opacity-60")}>
      <div className="mb-1 flex items-center justify-between text-[11px] text-slate-400">
        <span>Atende primeiro</span>
        <span>Atende por último</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {ordem.map((p, i) => (
          <div key={i} className="flex flex-col items-center gap-1">
            <span className="text-xs text-slate-400">{i + 1}º</span>
            <Select value={p} onValueChange={(v) => escolher(i, v)} disabled={disabled || ocupado}>
              <SelectTrigger className={cn("h-9 w-28", CHIP_PRIORIDADE[p] ?? "bg-white")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PRIORIDADES.map((nivel) => (
                  <SelectItem key={nivel.valor} value={nivel.valor}>
                    <span className="flex items-center gap-2">
                      <span className={cn("size-2 rounded-full", PONTO_PRIORIDADE[nivel.valor])} />
                      {nivel.label}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function ConfiguracoesManutencao() {
  const { pode } = usePermissoes();
  const podeEditar = pode("configuracoes.editar");

  const [config, setConfig] = useState<ConfiguracoesEmpresa | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState<string | null>(null);

  async function carregar() {
    setCarregando(true);
    try {
      setConfig(await getConfiguracoes());
    } catch (e) {
      notify.error(e instanceof Error ? e.message : "Erro ao carregar configurações");
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    carregar();
  }, []);

  async function salvar(chave: string, valor: string) {
    setSalvando(chave);
    // otimista: já reflete na tela, desfaz se der erro
    const anterior = config;
    setConfig((c) => (c ? { ...c, [chave]: valor } : c));
    try {
      await salvarConfiguracao(chave, valor);
      notify.success("Configuração salva");
    } catch (e) {
      setConfig(anterior);
      notify.error(e instanceof Error ? e.message : "Erro ao salvar configuração");
    } finally {
      setSalvando(null);
    }
  }

  if (carregando || !config) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-slate-400">
        <Loader2 size={16} className="animate-spin" />
        <span className="text-sm">Carregando...</span>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-xs text-slate-500">Ajustes de comportamento de Ordens de Serviço e Máquinas.</p>

      <CardConfiguracao
        icone={Camera}
        titulo="Exigir leitura do QR pra iniciar o atendimento"
        descricao="O técnico só consegue iniciar o atendimento de uma O.S. escaneando o QR da máquina na hora, provando que está perto dela."
      >
        <Switch
          checked={config["os.exigir_qr_iniciar"] === "true"}
          onCheckedChange={(v) => salvar("os.exigir_qr_iniciar", String(v))}
          label="Exigir leitura do QR pra iniciar o atendimento"
          disabled={!podeEditar || salvando === "os.exigir_qr_iniciar"}
        />
      </CardConfiguracao>

      <CardConfiguracao
        icone={ImageIcon}
        titulo="Exigir foto ao finalizar qualquer O.S."
        descricao="Hoje isso já é obrigatório pra O.S. que veio de uma inspeção reprovada — essa opção estende a mesma exigência pra toda O.S."
      >
        <Switch
          checked={config["os.exigir_foto_finalizar"] === "true"}
          onCheckedChange={(v) => salvar("os.exigir_foto_finalizar", String(v))}
          label="Exigir foto ao finalizar qualquer O.S."
          disabled={!podeEditar || salvando === "os.exigir_foto_finalizar"}
        />
      </CardConfiguracao>

      <CardGrupoConfiguracao
        icone={ListOrdered}
        titulo="Prioridade e carga de trabalho do técnico"
        descricao="Como a prioridade de uma O.S. é sugerida, e o que ela trava na hora do técnico assumir."
      >
        <LinhaConfiguracao
          titulo="Prioridade padrão sugerida em nova O.S."
          descricao="Só pré-seleciona esse valor no formulário de abertura — não bloqueia nada."
        >
          <Select
            value={config["os.prioridade_padrao"]}
            onValueChange={(v) => salvar("os.prioridade_padrao", v)}
            disabled={!podeEditar}
          >
            <SelectTrigger className={cn("h-9 w-36 bg-white", salvando === "os.prioridade_padrao" && "opacity-60")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PRIORIDADES.map((p) => (
                <SelectItem key={p.valor} value={p.valor}>
                  <span className="flex items-center gap-2">
                    <span className={cn("size-2 rounded-full", PONTO_PRIORIDADE[p.valor])} />
                    {p.label}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </LinhaConfiguracao>

        <LinhaConfiguracao
          titulo="Limite de O.S. simultâneas por técnico"
          descricao="Quantas O.S. (em qualquer etapa, menos finalizada/cancelada) um técnico pode ter ao mesmo tempo antes de não conseguir assumir outra."
        >
          <CampoNumero
            valor={config["os.limite_os_por_tecnico"]}
            min={1}
            max={100}
            disabled={!podeEditar}
            ocupado={salvando === "os.limite_os_por_tecnico"}
            onSalvar={(v) => salvar("os.limite_os_por_tecnico", v)}
            className="w-24"
          />
        </LinhaConfiguracao>

        <div className="py-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-sm font-medium text-slate-700">Exigir ordem de prioridade ao assumir O.S.</p>
              <p className="text-xs text-slate-500">
                O técnico só consegue assumir a O.S. aberta de maior prioridade — se tentar pegar uma fora de ordem, é
                bloqueado e orientado a falar com o gestor.
              </p>
            </div>
            <div className="shrink-0 sm:pl-3">
              <Switch
                checked={config["os.exigir_ordem_prioridade"] === "true"}
                onCheckedChange={(v) => salvar("os.exigir_ordem_prioridade", String(v))}
                label="Exigir ordem de prioridade ao assumir O.S."
                disabled={!podeEditar || salvando === "os.exigir_ordem_prioridade"}
              />
            </div>
          </div>

          {config["os.exigir_ordem_prioridade"] === "true" && (
            <div className="mt-3">
              <p className="mb-1.5 text-xs text-slate-500">Ordem de atendimento (1º = atende primeiro):</p>
              <CampoOrdemPrioridade
                valor={config["os.ordem_prioridade"]}
                disabled={!podeEditar}
                ocupado={salvando === "os.ordem_prioridade"}
                onSalvar={(v) => salvar("os.ordem_prioridade", v)}
              />
            </div>
          )}
        </div>
      </CardGrupoConfiguracao>

      <CardGrupoConfiguracao
        icone={AlarmClock}
        titulo="Prazos e automações"
        descricao="Prazo máximo pra iniciar cada nível de prioridade (SLA) e os horários dos processos automáticos do sistema."
      >
        <LinhaConfiguracao
          titulo="Prazo pra iniciar o atendimento, por prioridade (SLA)"
          descricao="Se a O.S. não for iniciada dentro do prazo, o gestor é avisado automaticamente."
        >
          <div className="flex flex-wrap gap-2">
            {PRIORIDADES.map((p) => (
              <div key={p.valor} className="flex flex-col items-center gap-1">
                <span className="flex items-center gap-1 text-xs text-slate-500">
                  <span className={cn("size-2 rounded-full", PONTO_PRIORIDADE[p.valor])} />
                  {p.label}
                </span>
                <div className="flex items-center gap-1">
                  <CampoNumero
                    valor={config[`os.sla_horas_${p.valor.toLowerCase()}`]}
                    min={1}
                    max={999}
                    disabled={!podeEditar}
                    ocupado={salvando === `os.sla_horas_${p.valor.toLowerCase()}`}
                    onSalvar={(v) => salvar(`os.sla_horas_${p.valor.toLowerCase()}`, v)}
                    className={cn("w-16", CHIP_PRIORIDADE[p.valor])}
                  />
                  <span className="text-xs text-slate-400">h</span>
                </div>
              </div>
            ))}
          </div>
        </LinhaConfiguracao>

        <LinhaConfiguracao
          titulo="Intervalo de verificação do SLA"
          descricao="De quanto em quanto tempo o sistema confere se alguma O.S. estourou o prazo."
        >
          <Select
            value={config["os.sla_intervalo_verificacao_minutos"]}
            onValueChange={(v) => salvar("os.sla_intervalo_verificacao_minutos", v)}
            disabled={!podeEditar}
          >
            <SelectTrigger
              className={cn(
                "h-9 w-44 bg-white",
                salvando === "os.sla_intervalo_verificacao_minutos" && "opacity-60"
              )}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {OPCOES_INTERVALO_SLA.map((o) => (
                <SelectItem key={o.valor} value={o.valor}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </LinhaConfiguracao>

        <LinhaConfiguracao
          titulo="Horário de geração das preventivas"
          descricao="Horário do dia (Brasília) em que o sistema gera automaticamente as O.S. preventivas vencidas."
        >
          <Select
            value={config["os.preventiva_hora_execucao"]}
            onValueChange={(v) => salvar("os.preventiva_hora_execucao", v)}
            disabled={!podeEditar}
          >
            <SelectTrigger
              className={cn("h-9 w-28 bg-white", salvando === "os.preventiva_hora_execucao" && "opacity-60")}
            >
              <div className="flex items-center gap-2">
                <Clock size={14} className="text-slate-400" />
                <SelectValue />
              </div>
            </SelectTrigger>
            <SelectContent className="max-h-64">
              {HORAS_DIA.map((h) => (
                <SelectItem key={h.valor} value={h.valor}>
                  {h.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </LinhaConfiguracao>
      </CardGrupoConfiguracao>
    </div>
  );
}
