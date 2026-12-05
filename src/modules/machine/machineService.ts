import { apiGet, apiUpload, apiDelete, apiPatch, apiPost } from "@/lib/apiClient";
import type { EtiquetasResposta, Machine, NovoVinculoExterno, PareamentoGerado, Setor } from "./machineTypes";

export async function getMachines(): Promise<Machine[]> {
  return apiGet<Machine[]>("/maquinas");
}

export async function getSectors(): Promise<Setor[]> {
  return apiGet<Setor[]>("/setores");
}

function montarFormData(payload: any): FormData {
  const formData = new FormData();

  formData.append("nome", payload.nome);
  formData.append("modelo", payload.modelo);
  formData.append("fabricante", payload.fabricante);
  formData.append("ano", String(payload.ano));
  formData.append("status", payload.status);
  formData.append("setor_id", String(payload.setor_id));
  formData.append("intervalo_manutencao_dias", String(payload.intervalo_manutencao_dias));
  formData.append("ultima_manutencao", payload.ultima_manutencao);

  if (payload.imagem) {
    formData.append("imagem", payload.imagem);
  }

  return formData;
}

export async function createMachine(payload: any): Promise<Machine> {
  try {
    return await apiUpload<Machine>("/maquinas", montarFormData(payload), "POST");
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao criar máquina");
  }
}

export async function updateMachine(id: number, payload: any): Promise<Machine> {
  try {
    return await apiUpload<Machine>(`/maquinas/${id}`, montarFormData(payload), "PUT");
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao atualizar máquina");
  }
}

export async function deleteMachine(id: number) {
  return apiDelete(`/maquinas/${id}`);
}

export async function toggleMachineStatus(id: number): Promise<Machine> {
  try {
    return await apiPatch<Machine>(`/maquinas/${id}/status`);
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao alterar status da máquina");
  }
}

/** Ativa/desativa a máquina no módulo de Monitoramento (não cria cadastro novo). */
export async function toggleMonitoramento(id: number, ativo: boolean): Promise<Machine> {
  try {
    return await apiPatch<Machine>(`/maquinas/${id}/monitoramento`, { ativo });
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao atualizar monitoramento da máquina");
  }
}

/** Ativa/desativa a máquina no módulo de Inspeção + escolhe o modelo de
 * checklist e a periodicidade opcional (reaviso automático). */
export async function toggleInspecao(
  id: number,
  ativo: boolean,
  modeloId?: number,
  intervaloDias?: number
): Promise<Machine> {
  try {
    return await apiPatch<Machine>(`/maquinas/${id}/inspecao`, {
      ativo,
      modelo_id: modeloId,
      intervalo_dias: intervaloDias,
    });
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao atualizar inspeção da máquina");
  }
}

/** "Vincular máquina do cliente" — cadastro enxuto pra quem gerencia o
 * próprio parque em outro sistema e só quer plugar o sensor aqui. Já nasce
 * com o monitoramento ativado (é pra isso que ela existe). */
export async function criarVinculoExterno(dados: NovoVinculoExterno): Promise<Machine> {
  try {
    return await apiPost<Machine>("/maquinas/vinculo-externo", dados);
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao vincular máquina do cliente");
  }
}

/** Gera um PIN de 6 dígitos (válido 10min) pra vincular um ESP32 a esta máquina. */
export async function gerarPareamento(id: number): Promise<PareamentoGerado> {
  try {
    return await apiPost<PareamentoGerado>(`/maquinas/${id}/pareamento`);
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao gerar código de pareamento");
  }
}

/** Etiquetas com QR Code para imprimir: uma seleção de máquinas e/ou um setor (sem filtro = todas). */
export async function buscarEtiquetas(filtro: { ids?: number[]; setorId?: number } = {}): Promise<EtiquetasResposta> {
  const consulta = new URLSearchParams();

  if (filtro.ids?.length) consulta.set("ids", filtro.ids.join(","));
  if (filtro.setorId) consulta.set("setor_id", String(filtro.setorId));

  const texto = consulta.toString();
  return apiGet<EtiquetasResposta>(`/maquinas/etiquetas${texto ? `?${texto}` : ""}`);
}
