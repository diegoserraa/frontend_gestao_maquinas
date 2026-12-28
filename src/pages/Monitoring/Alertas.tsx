import { useState } from "react";

import { useOpcoesFiltroRelatorio } from "../../hooks/useOpcoesFiltroRelatorio";
import { useRelatorio } from "../../hooks/useRelatorio";

import { PainelRelatorio } from "../../modules/relatorios/PainelRelatorio";
import { RelatorioAlertasTable } from "../../modules/relatorios/RelatorioAlertasTable";

import { FILTROS_VAZIOS } from "../../modules/relatorios/types";
import type { FiltrosRelatorio as FiltrosRelatorioType, AlertaMonitoramentoItem } from "../../modules/relatorios/types";

const NOME_ARQUIVO_PADRAO_ALERTAS = "alertas-de-monitoramento";

/** Relatório de alertas (temperatura, vibração, sinal) — aba "Alertas" dentro de /monitoring. */
export function MonitoringAlertas() {
  const { setores, maquinas } = useOpcoesFiltroRelatorio();
  const [filtrosAlertas, setFiltrosAlertas] = useState<FiltrosRelatorioType>(FILTROS_VAZIOS);

  const relatorioAlertas = useRelatorio<AlertaMonitoramentoItem>(
    "/alertas/preview",
    "/alertas",
    `${NOME_ARQUIVO_PADRAO_ALERTAS}.xlsx`
  );

  return (
    <div className="space-y-5 md:space-y-6 overflow-x-hidden">
      <div>
        <h1 className="text-xl md:text-2xl font-semibold text-slate-800">Alertas de Monitoramento</h1>
        <p className="text-xs md:text-sm text-slate-500">Temperatura, vibração e sinal no período</p>
      </div>

      <PainelRelatorio
        filtros={filtrosAlertas}
        onFiltrosChange={setFiltrosAlertas}
        setores={setores}
        maquinas={maquinas}
        dados={relatorioAlertas.dados}
        loading={relatorioAlertas.loading}
        erro={relatorioAlertas.erro}
        buscou={relatorioAlertas.buscou}
        exportando={relatorioAlertas.exportando}
        onVisualizar={() => relatorioAlertas.visualizar(filtrosAlertas)}
        onExportar={(nomeArquivo) => relatorioAlertas.exportar(filtrosAlertas, nomeArquivo)}
        renderTabela={(dados) => <RelatorioAlertasTable dados={dados} loading={relatorioAlertas.loading} />}
        nomeArquivoPadrao={NOME_ARQUIVO_PADRAO_ALERTAS}
      />
    </div>
  );
}

export default MonitoringAlertas;
