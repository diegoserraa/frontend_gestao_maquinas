import { apiGet } from "@/lib/apiClient";

import type { MateriaisGestor } from "../dashboardGestor/DashboardGestorTypes";

const API_URL = import.meta.env.VITE_API_URL;

function montarQuery(dataInicio?: string, dataFim?: string, setorId?: string, maquinaId?: string): string {
  const params = new URLSearchParams();
  if (dataInicio) params.set("dataInicio", dataInicio);
  if (dataFim) params.set("dataFim", dataFim);
  if (setorId) params.set("setorId", setorId);
  if (maquinaId) params.set("maquinaId", maquinaId);
  const query = params.toString();
  return query ? `?${query}` : "";
}

export async function getRelatorioMateriais(
  dataInicio?: string,
  dataFim?: string,
  setorId?: string,
  maquinaId?: string
): Promise<MateriaisGestor> {
  return apiGet<MateriaisGestor>(`/relatorios/materiais/preview${montarQuery(dataInicio, dataFim, setorId, maquinaId)}`);
}

function sanitizarNomeArquivo(nome: string, fallback: string): string {
  const limpo = nome.trim().replace(/[\\/:*?"<>|]/g, "").replace(/\s+/g, " ");
  if (!limpo) return fallback;
  return limpo.toLowerCase().endsWith(".xlsx") ? limpo : `${limpo}.xlsx`;
}

function extrairNomeArquivo(headers: Headers, fallback: string): string {
  const disposition = headers.get("Content-Disposition") || headers.get("content-disposition");
  if (!disposition) return fallback;
  const match = disposition.match(/filename="?([^";]+)"?/i);
  return match?.[1] ?? fallback;
}

export async function exportarRelatorioMateriais(
  dataInicio?: string,
  dataFim?: string,
  setorId?: string,
  maquinaId?: string,
  nomeArquivoPersonalizado?: string
): Promise<void> {
  const url = `${API_URL.replace(/\/$/, "")}/relatorios/materiais/export${montarQuery(dataInicio, dataFim, setorId, maquinaId)}`;

  const response = await fetch(url, {
    headers: { Accept: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" },
  });

  if (!response.ok) {
    throw new Error(`Falha ao exportar relatório (${response.status})`);
  }

  const blob = await response.blob();
  const fallback = "materiais-utilizados.xlsx";
  const nomeArquivo = nomeArquivoPersonalizado
    ? sanitizarNomeArquivo(nomeArquivoPersonalizado, fallback)
    : extrairNomeArquivo(response.headers, fallback);

  const blobUrl = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = blobUrl;
  link.download = nomeArquivo;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(blobUrl);
}
