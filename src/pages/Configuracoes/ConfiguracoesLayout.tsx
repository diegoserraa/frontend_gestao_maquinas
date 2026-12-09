import { NavLink, Outlet } from "react-router-dom";
import { Activity, Wrench } from "lucide-react";

import { cn } from "@/lib/utils";
import { usePermissoes } from "@/modules/permissoes/usePermissoes";

/**
 * Módulo "Configurações" — uma aba por módulo já vendido (Manutenção e
 * Monitoramento agora; Inspeção/EPI entram aqui nas próximas etapas, só
 * acrescentando linhas em `abas`, sem mexer em mais nada). Mesmo padrão de
 * EpiLayout.tsx/InspecaoLayout.tsx.
 */
export default function ConfiguracoesLayout() {
  const { pode } = usePermissoes();

  const abas = [
    { to: "/configuracoes/manutencao", label: "Manutenção", icon: Wrench, end: true, mostrar: pode("configuracoes.ver") },
    { to: "/configuracoes/monitoramento", label: "Monitoramento", icon: Activity, end: true, mostrar: pode("configuracoes.ver") },
  ];

  return (
    <div className="space-y-4">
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
