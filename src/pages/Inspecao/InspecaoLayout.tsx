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
      <nav className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 pb-2">
        {abas
          .filter((a) => a.mostrar)
          .map((aba) => (
            <NavLink
              key={aba.to}
              to={aba.to}
              end={aba.end}
              className={({ isActive }) =>
                cn(
                  "inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-blue-600 text-white shadow-sm"
                    : "text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                )
              }
            >
              <aba.icon size={15} />
              {aba.label}
            </NavLink>
          ))}
      </nav>

      <Outlet />
    </div>
  );
}
