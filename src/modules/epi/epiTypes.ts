export type Colaborador = {
  id: number;
  nome: string;
  matricula: string | null;
  cargo: string | null;
  setor: string | null;
  data_admissao: string | null;
  ativo: boolean;
  foto_url: string | null;
  /** GHE (Grupo Homogêneo de Exposição) — define quais EPIs são obrigatórios pra esse colaborador */
  grupo_id: number | null;
  grupo_nome: string | null;
};

export type NovoColaborador = {
  nome: string;
  matricula?: string;
  cargo?: string;
  setor?: string;
  data_admissao?: string;
  grupo_id?: number | null;
};

export type ColaboradorImportacaoItem = {
  nome: string;
  matricula?: string;
  cargo?: string;
  setor?: string;
  data_admissao?: string;
};

export type ResultadoImportacao = {
  criados: number;
  /** matrícula já existia em alguém ativo — pulado de propósito, nunca atualiza */
  jaExistentes: number;
  ignorados: number;
};

export type EpiTipo = {
  id: number;
  nome: string;
  ca: string | null;
  validade_ca: string | null;
  vida_util_dias: number | null;
  ativo: boolean;
  /** quantidade em mãos no almoxarifado */
  estoque_atual: number;
  /** teto mínimo opcional — abaixo disso vira alerta no Relatório */
  estoque_minimo: number | null;
};

export type NovoEpiTipo = {
  nome: string;
  ca?: string;
  validade_ca?: string;
  vida_util_dias?: number;
  estoque_minimo?: number;
};

export type TipoMovimentoEstoque = "entrada" | "saida";

export type EpiEstoqueMovimento = {
  id: number;
  tipo_movimento: TipoMovimentoEstoque;
  quantidade: number;
  motivo: string | null;
  entrega_item_id: number | null;
  criado_por_nome: string | null;
  criado_em: string;
};

/** Foto automática do instante em que o CA de um tipo é trocado — não é
 * lote, não acompanha estoque ao vivo depois, só registra quanto sobrava
 * do CA anterior na hora da troca. */
export type EpiCaHistorico = {
  id: number;
  tipo_nome: string;
  ca_anterior: string | null;
  validade_ca_anterior: string | null;
  ca_novo: string | null;
  validade_ca_novo: string | null;
  estoque_no_momento: number;
  trocado_por_nome: string | null;
  criado_em: string;
};

export type MotivoEntregaEpi = "entrega_inicial" | "troca_desgaste" | "perda" | "reposicao" | "outro";

export const MOTIVOS_ENTREGA: { valor: MotivoEntregaEpi; label: string }[] = [
  { valor: "entrega_inicial", label: "Entrega inicial" },
  { valor: "troca_desgaste", label: "Troca por desgaste" },
  { valor: "perda", label: "Perda" },
  { valor: "reposicao", label: "Reposição" },
  { valor: "outro", label: "Outro" },
];

export type EpiEntregaItem = {
  id: number;
  entrega_id: number;
  tipo_id: number | null;
  tipo_nome: string;
  ca_no_momento: string | null;
  quantidade: number;
  motivo: MotivoEntregaEpi;
  proxima_troca_em: string | null;
  cancelada_em: string | null;
  cancelada_motivo: string | null;
};

export type EpiEntrega = {
  id: number;
  colaborador_id: number;
  colaborador_nome: string;
  colaborador_matricula: string | null;
  termo_texto: string;
  assinatura_url: string;
  /** foto tirada na hora da entrega, ao lado da assinatura */
  foto_identidade_url: string;
  treinamento_realizado: boolean;
  entregue_por: number;
  entregue_por_nome: string;
  criado_em: string;
  itens: EpiEntregaItem[];
  fotos?: { id: number; nome_arquivo: string; url_arquivo: string }[];
};

export type ItemNovaEntrega = {
  tipo_id: number;
  quantidade: number;
  motivo: MotivoEntregaEpi;
};

export type NovaEpiEntrega = {
  colaborador_id: number;
  treinamento_realizado?: boolean;
  assinatura: string;
  foto_identidade: string;
  itens: ItemNovaEntrega[];
};

/** GHE (Grupo Homogêneo de Exposição) — NR-9/PGR: colaboradores com atividade
 * parecida e mesmo risco, com uma lista fixa de EPIs obrigatórios. */
export type EpiGrupo = {
  id: number;
  nome: string;
  descricao: string | null;
  ativo: boolean;
  tipo_ids: number[];
  tipos_nomes: string[];
};

export type NovoEpiGrupo = {
  nome: string;
  descricao?: string;
  tipo_ids: number[];
};

export type StatusConformidade = "ok" | "vencido" | "faltando";

export type ItemConformidade = {
  tipo_id: number;
  tipo_nome: string;
  status: StatusConformidade;
};

export type ConformidadeColaborador = {
  colaborador_id: number;
  colaborador_nome: string;
  matricula: string | null;
  foto_url: string | null;
  grupo_id: number;
  grupo_nome: string;
  itens: ItemConformidade[];
  completo: boolean;
};

/** Relatório de alto nível (dashboard) do módulo — tendência e risco
 * próximo, diferente da Conformidade (retrato do agora) e do sino
 * (só o que já venceu). */
export type EpiRelatorio = {
  conformidade: {
    totalAvaliados: number;
    completos: number;
    percentual: number;
    porGrupo: { grupo_id: number; grupo_nome: string; total: number; completos: number; percentual: number }[];
  };
  vencendoEm30Dias: {
    colaborador_id: number;
    colaborador_nome: string;
    matricula: string | null;
    tipo_id: number;
    tipo_nome: string;
    proxima_troca_em: string;
    dias_restantes: number;
  }[];
  caVencidoOuVencendo: {
    tipo_id: number;
    tipo_nome: string;
    ca: string | null;
    validade_ca: string;
    status: "vencido" | "vencendo";
  }[];
  colaboradoresSemGrupo: number;
  entregasPorMes: { mes: string; total: number }[];
  itensCancelados: {
    total: number;
    recentes: { colaborador_nome: string; tipo_nome: string; cancelada_em: string; cancelada_motivo: string | null }[];
  };
  estoqueBaixo: { tipo_id: number; tipo_nome: string; estoque_atual: number; estoque_minimo: number }[];
};
