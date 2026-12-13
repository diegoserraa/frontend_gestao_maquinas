import { useEffect, useState } from "react";

import { useOpcoesFiltroRelatorio } from "@/hooks/useOpcoesFiltroRelatorio";
import { useRelatorio } from "@/hooks/useRelatorio";
import { PainelRelatorio } from "@/modules/relatorios/PainelRelatorio";
import { RelatorioInspecoesTable } from "@/modules/relatorios/RelatorioInspecoesTable";
import { FILTROS_VAZIOS } from "@/modules/relatorios/types";
import type { FiltrosRelatorio, InspecaoRelatorioItem } from "@/modules/relatorios/types";

const NOME_ARQUIVO_PADRAO = "inspecoes-de-seguranca";

function paraISODate(d: Date): string {
  // sem toISOString() de propósito: ela usa UTC e pode voltar um dia (fuso
  // negativo) — aqui é só uma data de filtro, usa o calendário local mesmo
  const ano = d.getFullYear();
  const mes = String(d.getMonth() + 1).padStart(2, "0");
  const dia = String(d.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
}

/** Últimos 30 dias — pra "ver sempre que possível as últimas inspeções" já
 * abrir mostrando algo de verdade, sem precisar escolher filtro e clicar
 * em "Visualizar" toda vez. */
function filtrosUltimos30Dias(): FiltrosRelatorio {
  const hoje = new Date();
  const trintaDiasAtras = new Date(hoje);
  trintaDiasAtras.setDate(trintaDiasAtras.getDate() - 30);
  return { ...FILTROS_VAZIOS, dataInicial: paraISODate(trintaDiasAtras), dataFinal: paraISODate(hoje) };
}

/** Relatório de Inspeções, dentro do próprio módulo (em vez da aba genérica
 * de Relatórios do resto do sistema) — faz mais sentido aqui porque é o
 * único relatório que faz sentido pra quem usa só o módulo de Inspeção
 * isolado (mesmo espírito do "/monitoring/relatorios" do Monitoramento:
 * cada módulo que pode "viver sozinho" carrega o próprio relatório). */
export default function InspecaoRelatorio() {
  const { setores, maquinas } = useOpcoesFiltroRelatorio();
  const [filtros, setFiltros] = useState<FiltrosRelatorio>(filtrosUltimos30Dias);

  const relatorio = useRelatorio<InspecaoRelatorioItem>(
    "/inspecoes/preview",
    "/inspecoes",
    `${NOME_ARQUIVO_PADRAO}.xlsx`
  );

  useEffect(() => {
    relatorio.visualizar(filtros);
    // só na abertura da tela — depois disso quem decide quando buscar de
    // novo é o próprio botão "Visualizar" do painel
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Relatório</h1>
        <p className="text-sm text-slate-500">
          Inspeções realizadas no período, com contagem de itens OK, reprovados e N/A — exporte em
          Excel pra auditoria ou prestação de contas. Já mostra os últimos 30 dias; ajuste o filtro
          pra ver outro período.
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
