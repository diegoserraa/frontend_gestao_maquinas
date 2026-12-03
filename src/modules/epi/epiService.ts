import { apiGet, apiPatch, apiPost, apiPut, apiUpload } from "@/lib/apiClient";
import type {
  Colaborador,
  ColaboradorImportacaoItem,
  CrachasResposta,
  EpiEntrega,
  EpiTipo,
  NovaEpiEntrega,
  NovoColaborador,
  NovoEpiTipo,
  ResultadoImportacao,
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

export async function gerarCrachas(filtro: { ids?: number[]; setor?: string } = {}): Promise<CrachasResposta> {
  const consulta = new URLSearchParams();
  if (filtro.ids?.length) consulta.set("ids", filtro.ids.join(","));
  if (filtro.setor) consulta.set("setor", filtro.setor);
  const texto = consulta.toString();
  try {
    return await apiGet<CrachasResposta>(`/epi/colaboradores/crachas${texto ? `?${texto}` : ""}`);
  } catch (e) {
    throw new Error(e instanceof Error ? e.message : "Erro ao gerar crachás");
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
