import type { EpiEntrega, EpiEntregaItem } from "./epiTypes";

/**
 * Pra cada tipo de EPI, só o item da entrega mais recente (não cancelada)
 * representa o que o colaborador tem em mãos AGORA — uma troca nova
 * "aposenta" o item antigo daquele tipo. Sem isso, um item que ficou vencido
 * continuaria contando como vencido pra sempre, mesmo depois de já ter sido
 * reposto por uma entrega nova (bug real encontrado em teste: registrar uma
 * troca não diminuía a contagem de vencidos).
 */
export function itensAtuais(entregas: EpiEntrega[]): EpiEntregaItem[] {
  const porChave = new Map<string, { item: EpiEntregaItem; criadoEm: number }>();

  for (const entrega of entregas) {
    const quando = new Date(entrega.criado_em).getTime();
    for (const item of entrega.itens) {
      if (item.cancelada_em) continue;
      // tipo apagado (tipo_id null): não dá pra agrupar com segurança, cada
      // item vira seu próprio grupo (sempre "atual")
      const chave = item.tipo_id != null ? `tipo-${item.tipo_id}` : `item-${item.id}`;
      const existente = porChave.get(chave);
      if (!existente || quando > existente.criadoEm) {
        porChave.set(chave, { item, criadoEm: quando });
      }
    }
  }

  return [...porChave.values()].map((v) => v.item);
}

export function itemVencido(item: EpiEntregaItem): boolean {
  return !!item.proxima_troca_em && new Date(item.proxima_troca_em).getTime() < Date.now();
}

/** Soma a QUANTIDADE física dos itens, não a contagem de registros — "2
 * luvas + 2 capacetes" tem que somar 4, não 2 (um por tipo). */
export function somarQuantidade(itens: EpiEntregaItem[]): number {
  return itens.reduce((soma, item) => soma + item.quantidade, 0);
}
