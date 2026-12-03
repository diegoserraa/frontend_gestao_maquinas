import { NavLink, Outlet } from "react-router-dom";
import { ClipboardList, HardHat, Users } from "lucide-react";

import { cn } from "@/lib/utils";
import { usePermissoes } from "@/modules/permissoes/usePermissoes";

/**
 * Barra do módulo de EPI — mesmo espírito do Monitoramento/Inspeção: pensada
 * pra poder "viver sozinha" (cliente que só quer o controle de entrega de
 * EPI, sem o resto da gestão de manutenção).
 */
export default function EpiLayout() {
  const { pode } = usePermissoes();

  const abas = [
    { to: "/epi", label: "Histórico", icon: ClipboardList, end: true, mostrar: true },
    { to: "/epi/colaboradores", label: "Colaboradores", icon: Users, end: false, mostrar: pode("epi.gerenciar_cadastro") },
    { to: "/epi/catalogo", label: "Catálogo", icon: HardHat, end: false, mostrar: pode("epi.gerenciar_cadastro") },
  ];

  return (
    <div className="space-y-4">
      <nav className="grid grid-flow-col auto-cols-fr items-center gap-1.5 border-b border-slate-200 pb-2 sm:flex sm:flex-wrap">
        {abas
          .filter((a) => a.mostrar)
          .map((aba) => (
            <NavLink
              key={aba.to}
              to={aba.to}
              end={aba.end}
              className={({ isActive }) =>
                cn(
                  "flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2 py-2 text-sm font-medium transition-colors sm:inline-flex sm:px-3",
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
