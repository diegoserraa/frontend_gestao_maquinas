import { apiGet, apiPatch } from "@/lib/apiClient";
import type { ContatoSite } from "./contatoSiteTypes";

/** Painel do administrador. O servidor só responde a quem é o dono do sistema. */

export const listarContatosSite = (): Promise<ContatoSite[]> => apiGet<ContatoSite[]>("/admin/contatos-site");

export const marcarContatoSiteComoLido = (id: number, lido: boolean): Promise<ContatoSite> =>
  apiPatch<ContatoSite>(`/admin/contatos-site/${id}/lido`, { lido });
