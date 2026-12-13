import type { EstoqueEpiRelatorioItem } from "./types";

export type GrupoEstoqueEpi = {
  tipoId: number;
  tipoNome: string;
  itens: EstoqueEpiRelatorioItem[];
  /** primeiro saldo não nulo do grupo — a lista já vem ordenada por data
   * DESC, então isso é o saldo depois do evento mais recente do tipo. */
  saldoAtual: number | string | null;
};

/** Agrupa a timeline global (vem ordenada por data DESC) por tipo de EPI,
 * sem perder a ordenação — cada grupo mantém a ordem relativa (mais recente
 * primeiro) dos próprios eventos, e os grupos ficam na ordem de quem teve o
 * evento mais recente. Usado tanto na tabela em tela quanto no PDF: sem
 * isso, eventos de tipos diferentes ficam intercalados numa lista só e o
 * saldo corrido parece "pular" sem sentido pra quem está lendo. */
export function agruparEstoqueEpiPorTipo(dados: EstoqueEpiRelatorioItem[]): GrupoEstoqueEpi[] {
  const ordem: number[] = [];
  const grupos = new Map<number, { tipoId: number; tipoNome: string; itens: EstoqueEpiRelatorioItem[] }>();

  for (const item of dados) {
    let grupo = grupos.get(item.tipo_id);
    if (!grupo) {
      grupo = { tipoId: item.tipo_id, tipoNome: item.tipo_nome, itens: [] };
      grupos.set(item.tipo_id, grupo);
      ordem.push(item.tipo_id);
    }
    grupo.itens.push(item);
  }

  return ordem.map((tipoId) => {
    const grupo = grupos.get(tipoId)!;
    const saldoAtual = grupo.itens.find((i) => i.saldo_apos !== null && i.saldo_apos !== undefined)?.saldo_apos ?? null;
    return { ...grupo, saldoAtual };
  });
}
