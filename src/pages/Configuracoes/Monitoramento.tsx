import { useEffect, useState } from "react";
import { AlertTriangle, Loader2, TimerReset } from "lucide-react";

import { cn } from "@/lib/utils";
import { notify } from "@/lib/notify";
import { Switch } from "@/components/ui/switch";
import { usePermissoes } from "@/modules/permissoes/usePermissoes";
import { getConfiguracoes, salvarConfiguracao } from "@/modules/configuracoes/configuracaoService";
import type { ConfiguracoesEmpresa } from "@/modules/configuracoes/configuracaoTypes";
import { CardGrupoConfiguracao, LinhaConfiguracao, CampoNumero } from "./componentes";

export default function ConfiguracoesMonitoramento() {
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

  const autoFinalizarAtivo = config["monitoramento.auto_finalizar_ativo"] === "true";

  return (
    <div className="space-y-3">
      <p className="text-xs text-slate-500">Ajustes de comportamento dos alertas de sensor.</p>

      <CardGrupoConfiguracao
        icone={TimerReset}
        titulo="Resolver alerta sozinho quando o sensor normalizar"
        descricao="Se a leitura voltar ao normal e ficar assim por tempo suficiente, encerra o alerta sem precisar de um técnico."
      >
        <div className="py-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-sm font-medium text-slate-700">Resolver alerta sozinho quando o sensor normalizar</p>
              <p className="text-xs text-slate-500">
                Vale também pra O.S. gerada automaticamente pelo alerta — mas só se ainda ninguém tiver começado a
                atender. Se um técnico já estiver em andamento, nada é tocado.
              </p>
            </div>
            <div className="shrink-0 sm:pl-3">
              <Switch
                checked={autoFinalizarAtivo}
                onCheckedChange={(v) => salvar("monitoramento.auto_finalizar_ativo", String(v))}
                label="Resolver alerta sozinho quando o sensor normalizar"
                disabled={!podeEditar || salvando === "monitoramento.auto_finalizar_ativo"}
              />
            </div>
          </div>

          {autoFinalizarAtivo && (
            <div className="mt-3">
              <LinhaConfiguracao
                titulo="Minutos de normalidade pra confirmar"
                descricao="Quanto tempo a leitura precisa ficar normal antes do sistema considerar resolvido de verdade."
              >
                <div className="flex items-center gap-1">
                  <CampoNumero
                    valor={config["monitoramento.auto_finalizar_minutos"]}
                    min={1}
                    max={1440}
                    disabled={!podeEditar}
                    ocupado={salvando === "monitoramento.auto_finalizar_minutos"}
                    onSalvar={(v) => salvar("monitoramento.auto_finalizar_minutos", v)}
                    className="w-20"
                  />
                  <span className="text-xs text-slate-400">min</span>
                </div>
              </LinhaConfiguracao>
            </div>
          )}
        </div>
      </CardGrupoConfiguracao>

      {autoFinalizarAtivo && (
        <CardGrupoConfiguracao
          icone={AlertTriangle}
          titulo="Intermitência"
          descricao="Quando um alerta que normaliza e piora de novo repetidas vezes deixa de fechar sozinho, pra alguém investigar a causa raiz."
        >
          <LinhaConfiguracao
            titulo="Limite de resoluções automáticas antes de travar"
            descricao="Se a mesma métrica resolver sozinha mais vezes que isso dentro da janela ao lado, o sistema para de fechar sozinho e avisa o gestor."
          >
            <div className="flex items-center gap-1">
              <CampoNumero
                valor={config["monitoramento.intermitencia_limite_ocorrencias"]}
                min={1}
                max={50}
                disabled={!podeEditar}
                ocupado={salvando === "monitoramento.intermitencia_limite_ocorrencias"}
                onSalvar={(v) => salvar("monitoramento.intermitencia_limite_ocorrencias", v)}
                className="w-16"
              />
              <span className="text-xs text-slate-400">vezes</span>
            </div>
          </LinhaConfiguracao>

          <LinhaConfiguracao
            titulo="Janela de tempo considerada"
            descricao="Período usado pra contar quantas vezes a mesma métrica resolveu sozinha."
          >
            <div className="flex items-center gap-1">
              <CampoNumero
                valor={config["monitoramento.intermitencia_janela_horas"]}
                min={1}
                max={720}
                disabled={!podeEditar}
                ocupado={salvando === "monitoramento.intermitencia_janela_horas"}
                onSalvar={(v) => salvar("monitoramento.intermitencia_janela_horas", v)}
                className={cn("w-16")}
              />
              <span className="text-xs text-slate-400">horas</span>
            </div>
          </LinhaConfiguracao>
        </CardGrupoConfiguracao>
      )}
    </div>
  );
}
