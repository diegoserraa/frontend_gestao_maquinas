import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";

import { cn } from "@/lib/utils";
import { notify } from "@/lib/notify";
import { usePermissoes } from "@/modules/permissoes/usePermissoes";
import { getDashboardWidgets } from "@/modules/conta/contaService";
import { CATALOGO_WIDGETS_DASHBOARD, ordenarPorCatalogo, type ModuloDashboard } from "./dashboardWidgetsCatalogo";

import { DashboardGestorDesktop } from "./DashBoardGestorDesktop";
import { DashboardGestorMobile } from "./DashboardGestorMobile";
import { WidgetMonitoramento } from "./widgets/WidgetMonitoramento";
import { WidgetInspecao } from "./widgets/WidgetInspecao";
import { WidgetEpi } from "./widgets/WidgetEpi";

import type { FiltroPeriodo } from "./DashboardGestorTypes";

type Props = {
  periodo: FiltroPeriodo;
  onPeriodoChange: (p: FiltroPeriodo) => void;
  isMobile: boolean;
};

/**
 * Dashboard do gestor, composto pelos módulos que ELE ESCOLHEU ver (em
 * Configurações → Dashboard), dentre os que a empresa contratou — e que ele
 * tem permissão de acessar (ver temModulo). Quando há mais de um módulo
 * selecionado, uma aba no topo deixa alternar entre eles em vez de empilhar
 * tudo — cada um já é uma seção cheia (tabelas, gráfico, dados reais), não
 * cabe lado a lado nem faz sentido rolar por todos de uma vez.
 */
export function DashboardGestorComposto({ periodo, onPeriodoChange, isMobile }: Props) {
  const { temModulo } = usePermissoes();
  const [modulos, setModulos] = useState<ModuloDashboard[] | null>(null);
  const [abaAtiva, setAbaAtiva] = useState<ModuloDashboard | null>(null);

  useEffect(() => {
    let ativo = true;

    getDashboardWidgets()
      .then((salvos) => {
        if (!ativo) return;
        const ordenados = ordenarPorCatalogo(salvos);
        setModulos(ordenados);
        setAbaAtiva(ordenados[0] ?? null);
      })
      .catch((e) => {
        notify.error(e instanceof Error ? e.message : "Erro ao carregar as preferências do dashboard");
        // mesmo sem conseguir buscar a preferência, mostra algo em vez de tela em branco:
        // todos os módulos contratados, igual ao padrão do servidor
        if (ativo) {
          const ordenados = ordenarPorCatalogo((["os", "monitoramento", "inspecao", "epi"] as const).filter(temModulo));
          setModulos(ordenados);
          setAbaAtiva(ordenados[0] ?? null);
        }
      });

    return () => {
      ativo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só busca uma vez ao montar
  }, []);

  if (modulos === null) {
    return (
      <div className="flex items-center justify-center gap-2 py-24 text-sm text-slate-400">
        <Loader2 size={16} className="animate-spin" /> Carregando dashboard...
      </div>
    );
  }

  if (modulos.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 py-24 text-center text-slate-500">
        <p className="text-base font-medium text-slate-700">Nenhum módulo selecionado pro dashboard</p>
        <p className="max-w-sm text-sm">Escolha o que você quer acompanhar aqui em Configurações → Dashboard.</p>
      </div>
    );
  }

  const abas = CATALOGO_WIDGETS_DASHBOARD.filter((w) => modulos.includes(w.modulo));

  return (
    <div className="space-y-4 md:space-y-5">
      {abas.length > 1 && (
        <nav className="grid grid-cols-2 gap-1.5 border-b border-slate-200 pb-2 sm:flex sm:flex-wrap sm:items-center sm:gap-2">
          {abas.map((aba) => (
            <button
              key={aba.modulo}
              type="button"
              onClick={() => setAbaAtiva(aba.modulo)}
              className={cn(
                "flex flex-col items-center justify-center gap-1 rounded-xl px-1.5 py-2 text-center text-[11px] font-medium leading-tight transition-colors",
                "sm:flex-row sm:gap-1.5 sm:px-3 sm:py-2 sm:text-left sm:text-sm",
                abaAtiva === aba.modulo
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-slate-500 hover:bg-slate-100 hover:text-slate-700"
              )}
            >
              <aba.icon size={16} className="shrink-0" />
              <span>{aba.titulo}</span>
            </button>
          ))}
        </nav>
      )}

      {abaAtiva === "os" &&
        (isMobile ? (
          <DashboardGestorMobile periodo={periodo} onPeriodoChange={onPeriodoChange} />
        ) : (
          <DashboardGestorDesktop periodo={periodo} onPeriodoChange={onPeriodoChange} />
        ))}
      {abaAtiva === "monitoramento" && <WidgetMonitoramento />}
      {abaAtiva === "inspecao" && <WidgetInspecao />}
      {abaAtiva === "epi" && <WidgetEpi />}
    </div>
  );
}

export default DashboardGestorComposto;
