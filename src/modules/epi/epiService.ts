import { apiGet, apiPatch, apiPost, apiPut, apiUpload } from "@/lib/apiClient";
import type {
  Colaborador,
  ColaboradorImportacaoItem,
  ConformidadeColaborador,
  EpiCaHistorico,
  EpiEntrega,
  EpiEstoqueMovimento,
  EpiGrupo,
  EpiRelatorio,
  EpiTipo,
  NovaEpiEntrega,
  NovoColaborador,
  NovoEpiGrupo,
  NovoEpiTipo,
  ResultadoImportacao,
  TipoMovimentoEstoque,
} from "./epiTypes";

// ---------- Colaboradores ----------

export async function getColaboradores(): Promise<Colaborador[]> {
  try {
    return await apiGet<Colaborador[]>("/epi/colaboradores");
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao carregar colaboradores");
  }
}

export async function createColaborador(dados: NovoColaborador): Promise<Colaborador> {
  try {
    return await apiPost<Colaborador>("/epi/colaboradores", dados);
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao cadastrar colaborador");
  }
}

export async function updateColaborador(id: number, dados: NovoColaborador): Promise<Colaborador> {
  try {
    return await apiPut<Colaborador>(`/epi/colaboradores/${id}`, dados);
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao atualizar colaborador");
  }
}

export async function importarColaboradores(itens: ColaboradorImportacaoItem[]): Promise<ResultadoImportacao> {
  try {
    return await apiPost<ResultadoImportacao>("/epi/colaboradores/importar", { itens });
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao importar colaboradores");
  }
}

export async function getColaborador(id: number): Promise<Colaborador> {
  try {
    return await apiGet<Colaborador>(`/epi/colaboradores/${id}`);
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao carregar colaborador");
  }
}

export async function alternarStatusColaborador(id: number, ativo: boolean): Promise<Colaborador> {
  try {
    return await apiPatch<Colaborador>(`/epi/colaboradores/${id}/status`, { ativo });
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao atualizar status do colaborador");
  }
}

export async function atualizarFotoColaborador(id: number, file: File): Promise<Colaborador> {
  const formData = new FormData();
  formData.append("foto", file);
  try {
    return await apiUpload<Colaborador>(`/epi/colaboradores/${id}/foto`, formData, "PATCH");
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao atualizar foto do colaborador");
  }
}

// ---------- Catálogo de EPI ----------

export async function getTipos(): Promise<EpiTipo[]> {
  try {
    return await apiGet<EpiTipo[]>("/epi/tipos");
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao carregar tipos de EPI");
  }
}

export async function createTipo(dados: NovoEpiTipo): Promise<EpiTipo> {
  try {
    return await apiPost<EpiTipo>("/epi/tipos", dados);
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao cadastrar tipo de EPI");
  }
}

export async function updateTipo(id: number, dados: NovoEpiTipo): Promise<EpiTipo> {
  try {
    return await apiPut<EpiTipo>(`/epi/tipos/${id}`, dados);
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao atualizar tipo de EPI");
  }
}

export async function alternarStatusTipo(id: number, ativo: boolean): Promise<EpiTipo> {
  try {
    return await apiPatch<EpiTipo>(`/epi/tipos/${id}/status`, { ativo });
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao atualizar status do tipo de EPI");
  }
}

export async function movimentarEstoque(
  tipoId: number,
  tipo_movimento: TipoMovimentoEstoque,
  quantidade: number,
  motivo?: string,
  // só fazem sentido numa "entrada" (lote novo chegando com CA diferente) —
  // o backend ignora esses campos se vierem numa "saida"
  novo_ca?: string,
  nova_validade_ca?: string,
  // dá saída do que sobrava do CA anterior na mesma hora da troca (em vez de
  // deixar o saldo combinado com o lote novo pra sempre) — só faz sentido
  // junto com novo_ca/nova_validade_ca
  encerrar_lote_anterior?: boolean,
  motivo_encerramento?: string
): Promise<EpiTipo> {
  try {
    return await apiPatch<EpiTipo>(`/epi/tipos/${tipoId}/estoque`, {
      tipo_movimento,
      quantidade,
      motivo,
      novo_ca,
      nova_validade_ca,
      encerrar_lote_anterior,
      motivo_encerramento,
    });
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao movimentar estoque");
  }
}

export async function getMovimentosEstoque(tipoId: number): Promise<EpiEstoqueMovimento[]> {
  try {
    return await apiGet<EpiEstoqueMovimento[]>(`/epi/tipos/${tipoId}/movimentos`);
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao carregar histórico de estoque");
  }
}

/** Histórico de trocas de CA desse tipo — foto do instante da troca, não um
 * saldo de lote ao vivo (ver EpiCaHistorico). */
export async function getCaHistorico(tipoId: number): Promise<EpiCaHistorico[]> {
  try {
    return await apiGet<EpiCaHistorico[]>(`/epi/tipos/${tipoId}/ca-historico`);
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao carregar histórico de CA");
  }
}

// ---------- Entregas ----------

export async function getEntregas(
  filtro: { colaboradorId?: number; tipoId?: number; de?: string; ate?: string } = {}
): Promise<EpiEntrega[]> {
  const consulta = new URLSearchParams();
  if (filtro.colaboradorId) consulta.set("colaborador_id", String(filtro.colaboradorId));
  if (filtro.tipoId) consulta.set("tipo_id", String(filtro.tipoId));
  if (filtro.de) consulta.set("de", filtro.de);
  if (filtro.ate) consulta.set("ate", filtro.ate);
  const texto = consulta.toString();
  try {
    return await apiGet<EpiEntrega[]>(`/epi/entregas${texto ? `?${texto}` : ""}`);
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao carregar entregas");
  }
}

export async function getEntrega(id: number): Promise<EpiEntrega> {
  try {
    return await apiGet<EpiEntrega>(`/epi/entregas/${id}`);
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao carregar entrega");
  }
}

/** Última ficha do colaborador com pelo menos um item ainda válido — usada
 * pelo chip "repetir última entrega". `null` quando não existe nenhuma. */
export async function getUltimaEntregaDoColaborador(colaboradorId: number): Promise<EpiEntrega | null> {
  try {
    return await apiGet<EpiEntrega | null>(`/epi/entregas/ultima/${colaboradorId}`);
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao carregar última entrega");
  }
}

export async function createEntrega(dados: NovaEpiEntrega): Promise<EpiEntrega> {
  try {
    return await apiPost<EpiEntrega>("/epi/entregas", dados);
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao registrar entrega");
  }
}

export async function cancelarItem(itemId: number, motivo: string) {
  try {
    return await apiPost(`/epi/entrega-itens/${itemId}/cancelar`, { motivo });
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao cancelar item");
  }
}

// ---------- GHE (Grupo Homogêneo de Exposição) ----------

export async function getGrupos(): Promise<EpiGrupo[]> {
  try {
    return await apiGet<EpiGrupo[]>("/epi/grupos");
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao carregar grupos");
  }
}

export async function createGrupo(dados: NovoEpiGrupo): Promise<EpiGrupo> {
  try {
    return await apiPost<EpiGrupo>("/epi/grupos", dados);
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao cadastrar grupo");
  }
}

export async function updateGrupo(id: number, dados: NovoEpiGrupo): Promise<EpiGrupo> {
  try {
    return await apiPut<EpiGrupo>(`/epi/grupos/${id}`, dados);
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao atualizar grupo");
  }
}

export async function alternarStatusGrupo(id: number, ativo: boolean): Promise<EpiGrupo> {
  try {
    return await apiPatch<EpiGrupo>(`/epi/grupos/${id}/status`, { ativo });
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao atualizar status do grupo");
  }
}

/** Relatório de conformidade: o que o GHE de cada colaborador exige × o que
 * ele realmente tem em mãos. Sem `colaboradorId`, traz todo mundo. */
export async function getConformidade(colaboradorId?: number): Promise<ConformidadeColaborador[]> {
  try {
    return await apiGet<ConformidadeColaborador[]>(
      `/epi/conformidade${colaboradorId ? `?colaboradorId=${colaboradorId}` : ""}`
    );
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao carregar conformidade");
  }
}

/** Relatório de alto nível (dashboard) do módulo. */
export async function getRelatorio(): Promise<EpiRelatorio> {
  try {
    return await apiGet<EpiRelatorio>("/epi/relatorio");
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao carregar relatório");
  }
}
