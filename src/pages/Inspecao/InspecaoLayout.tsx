import { NavLink, Outlet } from "react-router-dom";
import { ClipboardList, FileBarChart, ListChecks, PlugZap } from "lucide-react";

import { cn } from "@/lib/utils";
import { usePermissoes } from "@/modules/permissoes/usePermissoes";

/**
 * Barra do módulo de Inspeção — mesmo espírito do Monitoramento: pensada
 * pra poder "viver sozinha" (cliente que só quer o checklist de segurança,
 * sem o resto da gestão).
 */
export default function InspecaoLayout() {
  const { pode } = usePermissoes();

  const abas = [
    { to: "/inspecao", label: "Histórico", icon: ClipboardList, end: true, mostrar: true },
    {
      to: "/inspecao/modelos",
      label: "Modelos",
      icon: ListChecks,
      end: false,
      mostrar: pode("inspecao.configurar_modelos"),
    },
    {
      to: "/inspecao/maquinas",
      label: "Máquinas",
      icon: PlugZap,
      end: false,
      mostrar: pode("inspecao.configurar_modelos"),
    },
    {
      to: "/inspecao/relatorio",
      label: "Relatório",
      icon: FileBarChart,
      end: false,
      mostrar: pode("relatorios.ver"),
    },
  ];

  return (
    <div className="space-y-4">
      {/* grid de 2 colunas no mobile — ícone em cima, rótulo embaixo (podendo
          quebrar em 2 linhas de texto), mesmo padrão de EpiLayout.tsx: alinha
          certinho em vez do flex-wrap antigo (2ª linha desencontrada da 1ª).
          No desktop já cabe tudo numa linha só. */}
      <nav className="grid grid-cols-2 gap-1.5 border-b border-slate-200 pb-2 sm:flex sm:flex-wrap sm:items-center">
        {abas
          .filter((a) => a.mostrar)
          .map((aba) => (
            <NavLink
              key={aba.to}
              to={aba.to}
              end={aba.end}
              className={({ isActive }) =>
                cn(
                  "flex flex-col items-center justify-center gap-1 rounded-xl px-1.5 py-2 text-center text-[11px] font-medium leading-tight transition-colors",
                  "sm:flex-row sm:gap-1.5 sm:px-3 sm:py-2 sm:text-left sm:text-sm",
                  isActive
                    ? "bg-blue-600 text-white shadow-sm"
                    : "text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                )
              }
            >
              <aba.icon size={16} className="shrink-0" />
              <span>{aba.label}</span>
            </NavLink>
          ))}
      </nav>

      <Outlet />
    </div>
  );
}
