import { apiGet, apiPost, apiDelete, apiUpload } from "@/lib/apiClient";

export type OsMaterial = {
  id: number;
  ordem_servico_id: number;
  descricao: string;
  quantidade: number;
  valor_unitario: number;
  valor_total: number;
  categoria: string | null;
  origem: "manual" | "ia";
  criado_em: string;
};

export type RascunhoReciboItem = {
  descricao: string;
  quantidade: number;
  valor_unitario: number;
  categoria?: string | null;
};

export type RascunhoRecibo = {
  loja: string | null;
  itens: RascunhoReciboItem[];
};

export async function listarMateriais(osId: number): Promise<OsMaterial[]> {
  return apiGet<OsMaterial[]>(`/ordens-servico/${osId}/materiais`);
}

export async function extrairRecibo(osId: number, foto: File): Promise<RascunhoRecibo> {
  const formData = new FormData();
  formData.append("foto", foto);
  return apiUpload<RascunhoRecibo>(`/ordens-servico/${osId}/materiais/extrair-recibo`, formData);
}

export async function confirmarMateriais(
  osId: number,
  itens: RascunhoReciboItem[],
  origem: "manual" | "ia"
): Promise<{ itens: OsMaterial[]; valor_gasto_atualizado: number }> {
  return apiPost(`/ordens-servico/${osId}/materiais`, { itens, origem });
}

export async function excluirMaterial(osId: number, materialId: number): Promise<{ valor_gasto_atualizado: number }> {
  return apiDelete(`/ordens-servico/${osId}/materiais/${materialId}`);
}
