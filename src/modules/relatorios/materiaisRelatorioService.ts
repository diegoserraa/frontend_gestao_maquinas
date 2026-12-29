import { apiGet } from "@/lib/apiClient";

export type MateriaisResumo = {
  total_gasto: string;
  total_itens: string;
  total_os: string;
};

export type MateriaisPorCategoria = {
  categoria: string;
  total_gasto: string;
  total_itens: string;
};

export type MateriaisPorMaquina = {
  maquina_id: number;
  maquina_nome: string;
  total_gasto: string;
  total_itens: string;
};

export type MateriaisEvolucaoMensal = {
  mes: string; // "YYYY-MM"
  total_gasto: string;
};

export type RelatorioMateriais = {
  resumo: MateriaisResumo;
  porCategoria: MateriaisPorCategoria[];
  porMaquina: MateriaisPorMaquina[];
  evolucaoMensal: MateriaisEvolucaoMensal[];
};

export async function getRelatorioMateriais(dataInicio?: string, dataFim?: string): Promise<RelatorioMateriais> {
  const params = new URLSearchParams();
  if (dataInicio) params.set("dataInicio", dataInicio);
  if (dataFim) params.set("dataFim", dataFim);
  const query = params.toString();
  return apiGet<RelatorioMateriais>(`/relatorios/materiais/preview${query ? `?${query}` : ""}`);
}
