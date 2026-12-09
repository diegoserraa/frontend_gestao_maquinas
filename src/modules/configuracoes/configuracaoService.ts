import { apiGet, apiPut } from "@/lib/apiClient";
import type { ConfiguracoesEmpresa } from "./configuracaoTypes";

export async function getConfiguracoes(): Promise<ConfiguracoesEmpresa> {
  try {
    return await apiGet<ConfiguracoesEmpresa>("/configuracoes");
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao carregar configurações");
  }
}

export async function salvarConfiguracao(chave: string, valor: string): Promise<void> {
  try {
    await apiPut<void>(`/configuracoes/${chave}`, { valor });
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao salvar configuração");
  }
}
