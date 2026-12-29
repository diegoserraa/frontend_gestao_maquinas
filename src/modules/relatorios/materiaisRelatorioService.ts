import { apiGet } from "@/lib/apiClient";

import type { MateriaisGestor } from "../dashboardGestor/DashboardGestorTypes";

export async function getRelatorioMateriais(
  dataInicio?: string,
  dataFim?: string,
  setorId?: string,
  maquinaId?: string
): Promise<MateriaisGestor> {
  const params = new URLSearchParams();
  if (dataInicio) params.set("dataInicio", dataInicio);
  if (dataFim) params.set("dataFim", dataFim);
  if (setorId) params.set("setorId", setorId);
  if (maquinaId) params.set("maquinaId", maquinaId);
  const query = params.toString();
  return apiGet<MateriaisGestor>(`/relatorios/materiais/preview${query ? `?${query}` : ""}`);
}
