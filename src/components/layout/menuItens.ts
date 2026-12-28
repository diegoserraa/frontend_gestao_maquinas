import {
  Activity,
  BadgeDollarSign,
  Building2,
  ClipboardCheck,
  Factory,
  HardHat,
  LayoutDashboard,
  Mail,
  Settings,
  Users,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { usePermissoes } from "@/modules/permissoes/usePermissoes";

type ItemMenu = {
  label: string;
  path: string;
  icon: LucideIcon;
  /** aparece se o usuário tiver QUALQUER uma destas; sem lista = todos veem */
  qualquer?: string[];
  /** só o dono do sistema (administrador) */
  soAdmin?: boolean;
  /**
   * módulo opcional que a empresa precisa ter contratado — "maquinas.ver" é
   * transversal (Monitoramento e Inspeção também precisam ler máquinas), então
   * sozinho ele não basta pra decidir se a tela de gestão de máquinas (que é
   * o módulo Manutenção) deve aparecer.
   */
  modulo?: string;
  /** aparece se a empresa tiver QUALQUER um destes módulos — pra telas que misturam conteúdo de mais de um módulo (ex.: Relatórios) */
  moduloQualquer?: string[];
};

/**
 * Menu do sistema — um item por MÓDULO (não por tela): Manutenção, Monitoramento,
 * Inspeção e EPI são os 4 módulos vendáveis à parte, cada um com tudo que é
 * dele (máquinas/parceiros/relatório/configurações, no caso de Manutenção)
 * debaixo da própria aba interna — ver ManutencaoLayout/MonitoringLayout/
 * InspecaoLayout/EpiLayout. Setores e Usuários continuam fora: são
 * infraestrutura compartilhada entre módulos, não exclusivos de um só.
 */
export const ITENS_MENU: ItemMenu[] = [
  { label: "Dashboard", path: "/", icon: LayoutDashboard },
  { label: "Manutenção", path: "/machines", icon: Wrench, qualquer: ["maquinas.ver"], modulo: "os" },
  { label: "Monitoramento", path: "/monitoring", icon: Activity, qualquer: ["monitoramento.ver"] },
  { label: "Inspeção", path: "/inspecao", icon: ClipboardCheck, qualquer: ["inspecao.ver"] },
  { label: "EPI", path: "/epi", icon: HardHat, qualquer: ["epi.ver"] },
  { label: "Setores", path: "/sector", icon: Building2, qualquer: ["setores.ver"] },
  { label: "Usuários", path: "/user", icon: Users, qualquer: ["usuarios.ver"] },
  // cross-módulo (hoje só a preferência de dashboard) — config específica de
  // cada módulo (Manutenção, Monitoramento) mora dentro do próprio módulo
  { label: "Configurações", path: "/configuracoes", icon: Settings, qualquer: ["configuracoes.ver"] },
  { label: "Empresas", path: "/admin/empresas", icon: Factory, soAdmin: true },
  { label: "Planos", path: "/admin/planos", icon: BadgeDollarSign, soAdmin: true },
  { label: "Contatos do site", path: "/admin/contatos-site", icon: Mail, soAdmin: true },
];

/** Só os itens que o usuário logado pode acessar. */
export function useItensDoMenu(): ItemMenu[] {
  const { podeQualquer, temModulo, role } = usePermissoes();

  // o dono do sistema não opera uma empresa: só o dashboard das empresas e a lista de empresas
  if (role === "ADMIN") return ITENS_MENU.filter((item) => item.soAdmin || item.path === "/");

  return ITENS_MENU.filter((item) => {
    if (item.soAdmin) return false;
    if (item.modulo && !temModulo(item.modulo)) return false;
    if (item.moduloQualquer && !item.moduloQualquer.some(temModulo)) return false;
    return !item.qualquer || podeQualquer(...item.qualquer);
  });
}
