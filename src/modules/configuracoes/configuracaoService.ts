import { apiGet, apiPut } from "@/lib/apiClient";
import type { ConfiguracoesEmpresa } from "./configuracaoTypes";

export async function getConfiguracoes(): Promise<ConfiguracoesEmpresa> {
  try {
    return await apiGet<ConfiguracoesEmpresa>("/configuracoes");
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao carregar configurações");
  }
}

export type RegrasOrdemServico = {
  exigirQrIniciar: boolean;
  exigirFotoFinalizar: boolean;
  prioridadePadrao: string;
};

/** Rota mais aberta que /configuracoes — qualquer papel que age em O.S.
 * (inclusive técnico/operador) pode consultar, sem precisar de
 * "configuracoes.ver" (ver ConfiguracaoController.regrasOrdemServico). */
export async function getRegrasOrdemServico(): Promise<RegrasOrdemServico> {
  try {
    return await apiGet<RegrasOrdemServico>("/configuracoes/os-regras");
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao carregar regras da ordem de serviço");
  }
}

export async function salvarConfiguracao(chave: string, valor: string): Promise<void> {
  try {
    await apiPut<void>(`/configuracoes/${chave}`, { valor });
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao salvar configuração");
  }
}
