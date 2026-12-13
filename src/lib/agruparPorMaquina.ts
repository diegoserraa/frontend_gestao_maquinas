export type GrupoPorMaquina<T> = {
  maquina_id: number;
  maquina_nome: string;
  itens: T[];
};

/** Agrupa qualquer lista já ordenada (mais recente primeiro) por máquina,
 * preservando a ordem original tanto entre grupos (pelo item mais recente de
 * cada um) quanto dentro de cada grupo — usado no Histórico e no Relatório
 * de Inspeção, que têm o mesmo problema: a mesma máquina aparecendo várias
 * vezes seguidas numa lista cronológica só. */
export function agruparPorMaquina<T extends { maquina_id: number; maquina_nome: string }>(
  itens: T[]
): GrupoPorMaquina<T>[] {
  const porId = new Map<number, GrupoPorMaquina<T>>();
  for (const item of itens) {
    let grupo = porId.get(item.maquina_id);
    if (!grupo) {
      grupo = { maquina_id: item.maquina_id, maquina_nome: item.maquina_nome, itens: [] };
      porId.set(item.maquina_id, grupo);
    }
    grupo.itens.push(item);
  }
  return [...porId.values()];
}
