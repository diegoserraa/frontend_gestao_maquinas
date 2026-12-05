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
      {/* grid de 3 colunas x 2 linhas no mobile — nunca scroll horizontal
          (escondia abas sem nenhuma pista óbvia de que tinha mais coisa pro
          lado), e nunca flex-wrap puro também (cada pill só tão larga quanto
          o texto deixa a 2ª linha desalinhada embaixo da 1ª). Ícone em cima e
          rótulo embaixo, podendo quebrar em 2 linhas de texto, pra nenhum
          nome ("Colaboradores", "Conformidade") precisar truncar só pra
          caber nas 3 colunas. No desktop já cabe tudo numa linha só. */}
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
