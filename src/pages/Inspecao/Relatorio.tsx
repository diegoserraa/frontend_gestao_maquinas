import { useState } from "react";

import { useOpcoesFiltroRelatorio } from "@/hooks/useOpcoesFiltroRelatorio";
import { useRelatorio } from "@/hooks/useRelatorio";
import { PainelRelatorio } from "@/modules/relatorios/PainelRelatorio";
import { RelatorioInspecoesTable } from "@/modules/relatorios/RelatorioInspecoesTable";
import { FILTROS_VAZIOS } from "@/modules/relatorios/types";
import type { FiltrosRelatorio, InspecaoRelatorioItem } from "@/modules/relatorios/types";

const NOME_ARQUIVO_PADRAO = "inspecoes-de-seguranca";

/** Relatório de Inspeções, dentro do próprio módulo (em vez da aba genérica
 * de Relatórios do resto do sistema) — faz mais sentido aqui porque é o
 * único relatório que faz sentido pra quem usa só o módulo de Inspeção
 * isolado (mesmo espírito do "/monitoring/relatorios" do Monitoramento:
 * cada módulo que pode "viver sozinho" carrega o próprio relatório). */
export default function InspecaoRelatorio() {
  const { setores, maquinas } = useOpcoesFiltroRelatorio();
  const [filtros, setFiltros] = useState<FiltrosRelatorio>(FILTROS_VAZIOS);

  const relatorio = useRelatorio<InspecaoRelatorioItem>(
    "/inspecoes/preview",
    "/inspecoes",
    `${NOME_ARQUIVO_PADRAO}.xlsx`
  );

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Relatório</h1>
        <p className="text-sm text-slate-500">
          Inspeções realizadas no período, com contagem de itens OK, reprovados e N/A — exporte em
          Excel pra auditoria ou prestação de contas.
        </p>
      </div>

      <PainelRelatorio
        filtros={filtros}
        onFiltrosChange={setFiltros}
        setores={setores}
        maquinas={maquinas}
        dados={relatorio.dados}
        loading={relatorio.loading}
        erro={relatorio.erro}
        buscou={relatorio.buscou}
        exportando={relatorio.exportando}
        onVisualizar={() => relatorio.visualizar(filtros)}
        onExportar={(nomeArquivo) => relatorio.exportar(filtros, nomeArquivo)}
        renderTabela={(dados) => <RelatorioInspecoesTable dados={dados} loading={relatorio.loading} />}
        nomeArquivoPadrao={NOME_ARQUIVO_PADRAO}
      />
    </div>
  );
}
