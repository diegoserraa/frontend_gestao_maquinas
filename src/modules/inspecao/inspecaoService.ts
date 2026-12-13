import { apiDelete, apiGet, apiPost, apiPut } from "@/lib/apiClient";
import type { Inspecao, InspecaoModelo, NovaInspecao, NovoInspecaoModelo, StatusNovaInspecao } from "./inspecaoTypes";

export async function getModelos(): Promise<InspecaoModelo[]> {
  try {
    return await apiGet<InspecaoModelo[]>("/inspecao/modelos");
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao carregar modelos de checklist");
  }
}

export async function getModeloById(id: number): Promise<InspecaoModelo> {
  try {
    return await apiGet<InspecaoModelo>(`/inspecao/modelos/${id}`);
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao carregar modelo de checklist");
  }
}

export async function createModelo(dados: NovoInspecaoModelo): Promise<InspecaoModelo> {
  try {
    return await apiPost<InspecaoModelo>("/inspecao/modelos", dados);
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao criar modelo de checklist");
  }
}

export async function updateModelo(id: number, dados: NovoInspecaoModelo): Promise<InspecaoModelo> {
  try {
    return await apiPut<InspecaoModelo>(`/inspecao/modelos/${id}`, dados);
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao atualizar modelo de checklist");
  }
}

export async function deleteModelo(id: number): Promise<void> {
  try {
    await apiDelete(`/inspecao/modelos/${id}`);
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao excluir modelo de checklist");
  }
}

export async function getInspecoes(filtro: { maquinaId?: number; de?: string; ate?: string } = {}): Promise<Inspecao[]> {
  const consulta = new URLSearchParams();
  if (filtro.maquinaId) consulta.set("maquina_id", String(filtro.maquinaId));
  if (filtro.de) consulta.set("de", filtro.de);
  if (filtro.ate) consulta.set("ate", filtro.ate);
  const texto = consulta.toString();
  try {
    return await apiGet<Inspecao[]>(`/inspecao${texto ? `?${texto}` : ""}`);
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao carregar inspeções");
  }
}

export async function getInspecao(id: number): Promise<Inspecao> {
  try {
    return await apiGet<Inspecao>(`/inspecao/${id}`);
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao carregar inspeção");
  }
}

export async function createInspecao(dados: NovaInspecao): Promise<Inspecao> {
  try {
    return await apiPost<Inspecao>("/inspecao", dados);
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao registrar inspeção");
  }
}

export async function abrirOsDaResposta(respostaId: number): Promise<{ resposta_id: number; ordem_servico_id: number }> {
  try {
    return await apiPost(`/inspecao/respostas/${respostaId}/abrir-os`);
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao abrir O.S.");
  }
}

/** Consultado antes de abrir o formulário de nova inspeção: se tiver
 * pendência (item reprovado com O.S. ainda aberta), bloqueia; se já foi
 * feita uma inspeção sem reprovados esse mês, só avisa. */
export async function getStatusNovaInspecao(maquinaId: number): Promise<StatusNovaInspecao> {
  try {
    return await apiGet<StatusNovaInspecao>(`/inspecao/maquina/${maquinaId}/status`);
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao consultar status da inspeção");
  }
}
