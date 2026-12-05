import { NavLink, Outlet } from "react-router-dom";
import { ClipboardCheck, ClipboardList, FileBarChart, HardHat, Users, UsersRound } from "lucide-react";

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
    { to: "/epi/grupos", label: "Grupos", icon: UsersRound, end: false, mostrar: pode("epi.gerenciar_cadastro") },
    { to: "/epi/conformidade", label: "Conformidade", icon: ClipboardCheck, end: false, mostrar: pode("epi.ver") },
    { to: "/epi/relatorio", label: "Relatório", icon: FileBarChart, end: false, mostrar: pode("epi.ver") },
  ];

  return (
    <div className="space-y-4">
      {/* flex-wrap (nunca scroll horizontal) — mesmo padrão do InspecaoLayout.
          Rolar escondia abas sem nenhuma pista óbvia de que tinha mais coisa
          pro lado; quebrar linha deixa tudo sempre visível, só usa mais
          altura em telas estreitas. */}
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
