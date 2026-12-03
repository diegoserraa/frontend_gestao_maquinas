export type Colaborador = {
  id: number;
  nome: string;
  matricula: string | null;
  cargo: string | null;
  setor: string | null;
  data_admissao: string | null;
  ativo: boolean;
  foto_url: string | null;
};

export type NovoColaborador = {
  nome: string;
  matricula?: string;
  cargo?: string;
  setor?: string;
  data_admissao?: string;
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
};

export type NovoEpiTipo = {
  nome: string;
  ca?: string;
  validade_ca?: string;
  vida_util_dias?: number;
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

export type EpiCracha = {
  id: number;
  nome: string;
  matricula: string | null;
  cargo: string | null;
  setor: string | null;
  foto_url: string | null;
  url: string;
  /** imagem PNG em data URL */
  qr: string;
};

export type CrachasResposta = {
  base_url: string;
  endereco_de_teste: boolean;
  itens: EpiCracha[];
};
