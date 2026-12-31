import { apiGet, apiPost, apiPatch } from "@/lib/apiClient";
import type { PausaOS } from "./pausaOSLogica";
import type { Tecnico, OrdemServico } from "./ordemServicoType";
import type {
  Machine,
  OrdemServico as OrdemServicoDaMaquina,
} from "../machineDetails/machineDetailsTypes";

/* =========================
   MACHINE
========================= */

export async function getMachineById(id: number): Promise<Machine> {
  return apiGet<Machine>(`/maquinas/${id}`);
}

/* =========================
   ORDENS DE SERVIÇO
========================= */

/** Todas as O.S. que o usuário pode ver (o servidor já aplica o escopo: todas ou só as próprias). */
export type OrdemServicoDaLista = {
  id: number;
  status: string;
  tipo_manutencao: string;
  prioridade: string;
  data_abertura: string;
  descricao?: string;
};

export async function listarOrdensServico(): Promise<OrdemServicoDaLista[]> {
  return apiGet<OrdemServicoDaLista[]>("/ordens-servico");
}

export async function getOrdensByMachineId(id: number): Promise<OrdemServicoDaMaquina[]> {
  try {
    return await apiGet<OrdemServicoDaMaquina[]>(`/maquinas/${id}/os`);
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao buscar ordens de serviço");
  }
}

/* =========================
   CREATE ORDEM DE SERVIÇO
========================= */

export type OrdemServicoFormData = {
  maquina_id: number;
  descricao: string;
  status: "ABERTA";
  tipo_manutencao: "CORRETIVA" | "PREVENTIVA" | "PREDITIVA";
  prioridade: "BAIXA" | "MEDIA" | "ALTA" | "CRITICA";
  id_tecnico?: number | null;
  resolucao?: string;
};

/* =========================
   CREATE ORDEM DE SERVIÇO
========================= */

export async function createOrdemServico(data: {
  id_solicitante?: number;
  maquina_id: number;
  descricao: string;
  status: "ABERTA";
  tipo_manutencao: "CORRETIVA" | "PREVENTIVA" | "PREDITIVA";
  prioridade: "BAIXA" | "MEDIA" | "ALTA" | "CRITICA";
  id_tecnico?: number | null;
  resolucao?: string;
  maquina_parada?: boolean;
  motivo_parada?: string;
}): Promise<{ id: number }> {
  try {
    return await apiPost<{ id: number }>("/ordens-servico", data);
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao criar ordem de serviço");
  }
}

/* =========================
   ATRIBUIR TÉCNICO
   Quem atribuiu é identificado pelo backend a partir do token.
========================= */
export async function atribuirTecnicoOS(osId: number, id_tecnico: number): Promise<OrdemServico> {
  try {
    return await apiPatch<OrdemServico>(`/ordens-servico/${osId}/atribuir`, { id_tecnico });
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao atribuir técnico");
  }
}

/* =========================
   MARCAR COMO EXECUÇÃO EXTERNA (parceiro)
   Não há técnico: a O.S. é marcada com execucao_externa no backend.
========================= */
export async function atribuirExternoOS(osId: number): Promise<OrdemServico> {
  try {
    return await apiPatch<OrdemServico>(`/ordens-servico/${osId}/atribuir`, { externo: true });
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao definir técnico externo");
  }
}

/* =========================
   INICIAR ATENDIMENTO
========================= */
export async function iniciarAtendimentoOS(osId: number, maquinaConfirmadaId?: number): Promise<OrdemServico> {
  try {
    return await apiPatch<OrdemServico>(`/ordens-servico/${osId}/iniciar`, {
      maquina_confirmada_id: maquinaConfirmadaId,
    });
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao iniciar atendimento");
  }
}

/* =========================
   PAUSAR / RETOMAR
   O motivo da pausa é obrigatório; o tempo parado não conta como tempo de reparo.
========================= */
export async function pausarOS(osId: number, motivo: string): Promise<OrdemServico> {
  try {
    return await apiPatch<OrdemServico>(`/ordens-servico/${osId}/pausar`, { motivo });
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao pausar OS");
  }
}

export async function retomarOS(osId: number): Promise<OrdemServico> {
  try {
    return await apiPatch<OrdemServico>(`/ordens-servico/${osId}/retomar`);
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao retomar OS");
  }
}

// histórico de pausas (linha do tempo)
export async function listarPausasOS(osId: number): Promise<PausaOS[]> {
  try {
    return await apiGet<PausaOS[]>(`/ordens-servico/${osId}/pausas`);
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao buscar o histórico de pausas");
  }
}

/* =========================
   FINALIZAR OS
   Quando a OS é de técnico externo, envia id_parceiro e valor_parceiro
   junto com resolução e valor_gasto.
========================= */
export async function finalizarOS(
  osId: number,
  resolucao: string,
  valorGasto?: number,
  parceiro?: { id_parceiro: number; valor_parceiro: number } | null
): Promise<OrdemServico> {
  try {
    return await apiPatch<OrdemServico>(`/ordens-servico/${osId}/finalizar`, {
      resolucao,
      valor_gasto: valorGasto ?? null,
      ...(parceiro
        ? {
            id_parceiro: parceiro.id_parceiro,
            valor_parceiro: parceiro.valor_parceiro,
          }
        : {}),
    });
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao finalizar OS");
  }
}

/* =========================
   CANCELAR OS
========================= */
export async function cancelarOS(osId: number, motivo_cancelamento: string): Promise<OrdemServico> {
  try {
    return await apiPatch<OrdemServico>(`/ordens-servico/${osId}/cancelar`, { motivo_cancelamento });
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao cancelar OS");
  }
}

export async function listarTecnicos(): Promise<Tecnico[]> {
  try {
    return await apiGet<Tecnico[]>("/usuarios/tecnicos");
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao buscar técnicos");
  }
}

export async function getOrdemServicoById(id: number): Promise<OrdemServico> {
  try {
    return await apiGet<OrdemServico>(`/ordens-servico/${id}`);
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao buscar ordem de serviço");
  }
}

/* =========================
   SUGESTÃO DE DIAGNÓSTICO POR IA
   Sob demanda — cada chamada gera custo de API, nunca disparar sozinho.
========================= */
export type OrigemSugestao = "historico" | "web" | "materiais" | "geral";

export type ItemSugestao = {
  texto: string;
  origem: OrigemSugestao;
};

export type SugestaoIA = {
  causas_provaveis: ItemSugestao[];
  passos_recomendados: ItemSugestao[];
  pecas_possiveis: string[];
  observacao_seguranca: string | null;
  fontes: { titulo: string; url: string }[];
  materiais_recorrentes: { descricao: string; vezes: number }[];
};

export async function gerarSugestaoIA(osId: number): Promise<SugestaoIA> {
  try {
    return await apiPost<SugestaoIA>(`/ordens-servico/${osId}/sugestao-ia`);
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao gerar sugestão por IA");
  }
}
