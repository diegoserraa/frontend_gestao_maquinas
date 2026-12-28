import { NavLink, Outlet } from "react-router-dom";
import { BellRing, Gauge, FileBarChart, PlugZap, Settings } from "lucide-react";

import { cn } from "@/lib/utils";
import { usePermissoes } from "@/modules/permissoes/usePermissoes";

/**
 * Barra do módulo de Monitoramento — pensada pra ele poder "viver sozinho"
 * (empresa que já tem outro sistema e só quer plugar os sensores aqui).
 * Mesmo padrão responsivo de InspecaoLayout/EpiLayout/ManutencaoLayout.
 */
export default function MonitoringLayout() {
  const { pode } = usePermissoes();

  const abas = [
    { to: "/monitoring", label: "Visão geral", icon: Gauge, end: true, mostrar: true },
    { to: "/monitoring/relatorios", label: "Relatórios", icon: FileBarChart, end: false, mostrar: true },
    { to: "/monitoring/alertas", label: "Alertas", icon: BellRing, end: false, mostrar: pode("relatorios.ver") },
    {
      to: "/monitoring/maquinas",
      label: "Adicionar máquinas",
      icon: PlugZap,
      end: false,
      mostrar: pode("monitoramento.configurar_limites"),
    },
    { to: "/monitoring/configuracoes", label: "Configurações", icon: Settings, end: false, mostrar: pode("configuracoes.ver") },
  ];

  return (
    <div className="space-y-4">
      {/* mesmo padrão responsivo de InspecaoLayout/EpiLayout: grid no
          mobile (ícone em cima, rótulo embaixo), flex numa linha no desktop */}
      <nav className="grid grid-cols-3 gap-1.5 border-b border-slate-200 pb-2 sm:flex sm:flex-wrap sm:items-center">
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
