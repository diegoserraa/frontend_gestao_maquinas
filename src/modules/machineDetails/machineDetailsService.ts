import { apiGet } from "@/lib/apiClient";
import type { MateriaisGestor } from "@/modules/dashboardGestor/DashboardGestorTypes";

export type MateriaisResumoMaquina = Omit<MateriaisGestor, "porMaquina">;

export interface IndicadoresPorMaquina {
  osAbertas: number;
  mttrSegundos: number | null;
  mtbfSegundos: number | null;
  tempoAtendimentoSegundos: number | null;
  // soma das pausas de todas as O.S. da máquina e quantas estão pausadas agora
  tempoPausadoSegundos: number;
  osPausadas: number;
}

export async function getIndicadoresPorMaquina(
  maquinaId: number
): Promise<IndicadoresPorMaquina> {
  return apiGet<IndicadoresPorMaquina>(`/ordens-servico/maquina/${maquinaId}/indicadores`);
}

export async function getMateriaisResumoPorMaquina(
  maquinaId: number,
  dataInicio?: string,
  dataFim?: string
): Promise<MateriaisResumoMaquina> {
  const params = new URLSearchParams();
  if (dataInicio) params.set("dataInicio", dataInicio);
  if (dataFim) params.set("dataFim", dataFim);
  const query = params.toString();
  return apiGet<MateriaisResumoMaquina>(`/ordens-servico/maquina/${maquinaId}/materiais-resumo${query ? `?${query}` : ""}`);
}
