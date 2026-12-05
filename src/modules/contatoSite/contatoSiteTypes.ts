export type OrigemContatoSite = "zdm" | "mymaq";
export type IntentContatoSite = "demo" | "orcamento";

export type ContatoSite = {
  id: number;
  origem: OrigemContatoSite;
  intent: IntentContatoSite | null;
  nome: string;
  empresa: string | null;
  email: string;
  mensagem: string;
  lido: boolean;
  criado_em: string;
};
