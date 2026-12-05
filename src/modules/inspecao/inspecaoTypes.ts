export type RespostaInspecao = "ok" | "nao_ok" | "nao_se_aplica";

export type InspecaoModeloItem = {
  id?: number;
  ordem: number;
  pergunta: string;
  /** Exige foto quando ESSE item for respondido NÃO OK. */
  foto_obrigatoria: boolean;
};

export type InspecaoModelo = {
  id: number;
  nome: string;
  ativo: boolean;
  /** Abre O.S. CORRETIVA automaticamente pra qualquer item desse checklist
   * respondido NÃO OK (política por modelo, não por pergunta). */
  abrir_os_automatico: boolean;
  itens: InspecaoModeloItem[];
};

export type NovoInspecaoModelo = {
  nome: string;
  ativo?: boolean;
  abrir_os_automatico?: boolean;
  itens: { ordem: number; pergunta: string; foto_obrigatoria?: boolean }[];
};

export type InspecaoResposta = {
  id: number;
  inspecao_id: number;
  pergunta: string;
  resposta: RespostaInspecao;
  observacao: string | null;
  ordem_servico_id: number | null;
  /** status atual da O.S. vinculada (ABERTA/ATRIBUIDA/EM_ANDAMENTO/PAUSADA/FINALIZADA/CANCELADA) */
  os_status?: string | null;
  /** "o que foi feito" — só preenchido quando a O.S. vinculada já foi finalizada */
  os_resolucao?: string | null;
  os_data_resolucao?: string | null;
  /** foto(s) anexada(s) a esse item (normalmente 0 ou 1) */
  anexos?: { id: number; nome_arquivo: string; url_arquivo: string }[];
};

export type Inspecao = {
  id: number;
  maquina_id: number;
  maquina_nome: string;
  empresa_nome?: string | null;
  setor_nome?: string | null;
  modelo_id: number | null;
  modelo_nome: string;
  tecnico_id: number;
  tecnico_nome?: string | null;
  criado_em: string;
  total_reprovados?: number;
  respostas?: InspecaoResposta[];
};

export type NovaInspecaoResposta = {
  pergunta: string;
  resposta: RespostaInspecao;
  observacao?: string;
  /** só usado localmente no formulário, nunca enviado ao backend */
  foto?: File;
};

export type NovaInspecao = {
  maquina_id: number;
  modelo_id: number;
  respostas: { pergunta: string; resposta: RespostaInspecao; observacao?: string }[];
};

/** Consultado antes de abrir "Nova inspeção". pendencia != null BLOQUEIA
 * (item reprovado anterior ainda sem O.S. resolvida); ja_feita_no_mes_em só
 * avisa, nunca bloqueia. */
export type StatusNovaInspecao = {
  pendencia: { resposta_id: number; pergunta: string; ordem_servico_id: number; os_status: string } | null;
  ja_feita_no_mes_em: string | null;
};
