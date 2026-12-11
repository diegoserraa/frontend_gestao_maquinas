import type { ModuloOpcional, Plano } from "./empresasTypes";

/**
 * Mesmo modelo de precificação da proposta comercial real (PDF "Planos e Investimento")
 * e do `calculadora-precos.html` (ferramenta de venda, fora do app) — só pra sugerir um
 * valor mensal direto na hora de cadastrar/editar a empresa. O gestor do sistema pode
 * sempre sobrescrever o campo "Valor mensal" manualmente depois.
 *
 * Todo módulo (base e avulso) segue o MESMO formato: faixa nomeada com preço FECHADO pra
 * quem está dentro da faixa (não é "inclui N, paga por extra" — é por faixa mesmo, igual a
 * proposta real). Monitoramento e Inspeção continuam "sob consulta" de verdade (depende do
 * equipamento/sensor) — têm faixa nomeada só pra organizar a conversa, não preço fechado;
 * o número que aparece é uma ESTIMATIVA INTERNA de negociação, nunca pro cliente ver.
 */

export type FaixaModulo = {
  nome: string;
  min: number;
  /** null = "ou mais" (sem teto) */
  max: number | null;
  /** null = sob consulta (sem preço fechado) */
  preco: number | null;
  destaque?: boolean;
};

export const FAIXAS_PLANO: { plano: Plano; licencasMin: number; licencasMax: number; preco: number; destaque?: boolean }[] = [
  { plano: "STARTER", licencasMin: 1, licencasMax: 2, preco: 499 },
  { plano: "EQUIPE", licencasMin: 3, licencasMax: 5, preco: 790 },
  { plano: "PROFISSIONAL", licencasMin: 6, licencasMax: 15, preco: 1490, destaque: true },
  { plano: "CORPORATIVO", licencasMin: 16, licencasMax: 30, preco: 2890 },
];

export const precoDoPlano = (plano: Plano): number => FAIXAS_PLANO.find((f) => f.plano === plano)?.preco ?? 0;

// EPI: preço fechado por faixa — usa o dado de mercado (concorrente cobra ~R$5/colaborador
// numa empresa de 110 pessoas, R$550/mês): a faixa "Crescimento" (61 a 120) cobre esse
// cenário a R$499, abaixo do concorrente, e ainda com margem boa (custo marginal ~zero).
export const FAIXAS_EPI: FaixaModulo[] = [
  { nome: "Starter", min: 1, max: 30, preco: 299 },
  { nome: "Essencial", min: 31, max: 60, preco: 399 },
  { nome: "Crescimento", min: 61, max: 120, preco: 499, destaque: true },
  { nome: "Avançado", min: 121, max: 250, preco: 699 },
  { nome: "Corporativo", min: 251, max: 500, preco: 999 },
];

// Monitoramento/Inspeção: sempre "sob consulta" pro cliente — faixa só organiza a conversa;
// o preco aqui é null de propósito, a estimativa interna vem de ESTIMATIVA_POR_FAIXA abaixo
export const FAIXAS_MONITORAMENTO: FaixaModulo[] = [
  { nome: "Inicial", min: 1, max: 5, preco: null },
  { nome: "Padrão", min: 6, max: 15, preco: null, destaque: true },
  { nome: "Avançado", min: 16, max: 30, preco: null },
  { nome: "Corporativo", min: 31, max: null, preco: null },
];

export const FAIXAS_INSPECAO: FaixaModulo[] = [
  { nome: "Inicial", min: 1, max: 10, preco: null },
  { nome: "Padrão", min: 11, max: 30, preco: null, destaque: true },
  { nome: "Corporativo", min: 31, max: null, preco: null },
];

const ESTIMATIVA_MONITORAMENTO_POR_MAQUINA = 100;
const ESTIMATIVA_MIN_MONITORAMENTO = 300;
const ESTIMATIVA_INSPECAO_POR_MAQUINA = 20;
const ESTIMATIVA_MIN_INSPECAO = 250;

/** Estimativa interna (não é preço fechado) pra Monitoramento/Inspeção — norte de negociação. */
export const estimativaMonitoramento = (maquinas: number): number =>
  Math.max(ESTIMATIVA_MIN_MONITORAMENTO, Math.max(1, maquinas) * ESTIMATIVA_MONITORAMENTO_POR_MAQUINA);

export const estimativaInspecao = (maquinas: number): number =>
  Math.max(ESTIMATIVA_MIN_INSPECAO, Math.max(1, maquinas) * ESTIMATIVA_INSPECAO_POR_MAQUINA);

export function encontrarFaixa(faixas: readonly FaixaModulo[], qtd: number): FaixaModulo {
  return faixas.find((f) => qtd >= f.min && (f.max === null || qtd <= f.max)) ?? faixas[faixas.length - 1];
}

export function rotuloFaixa(f: FaixaModulo): string {
  return f.max !== null ? `${f.min} a ${f.max}` : `${f.min}+`;
}

export type EntradaSimulacao = {
  plano: Plano | "";
  modulos: ModuloOpcional[];
  maquinasMonitoradas: number;
  maquinasInspecionadas: number;
  colaboradores: number;
};

export type LinhaSimulacao = { label: string; valor: number; soConsulta?: boolean };

export type ResultadoSimulacao = {
  linhas: LinhaSimulacao[];
  desconto: LinhaSimulacao | null;
  total: number;
  /** preço do plano escolhido (ou Starter, se nenhum) — base da implantação (1 mensalidade) */
  precoPlano: number;
};

export function simularValorMensal(entrada: EntradaSimulacao): ResultadoSimulacao {
  const planoUsado = entrada.plano || "STARTER";
  const precoPlano = precoDoPlano(planoUsado);
  const tem = (m: ModuloOpcional) => entrada.modulos.includes(m);

  const linhas: LinhaSimulacao[] = [{ label: `Plano ${rotuloPlano(planoUsado)}`, valor: precoPlano }];

  if (tem("monitoramento")) {
    const maquinas = Math.max(1, entrada.maquinasMonitoradas);
    const faixa = encontrarFaixa(FAIXAS_MONITORAMENTO, maquinas);
    linhas.push({
      label: `Monitoramento — ${faixa.nome} (${maquinas} máq., estimativa)`,
      valor: estimativaMonitoramento(maquinas),
      soConsulta: true,
    });
  }

  if (tem("inspecao")) {
    const maquinas = Math.max(1, entrada.maquinasInspecionadas);
    const faixa = encontrarFaixa(FAIXAS_INSPECAO, maquinas);
    linhas.push({
      label: `Inspeção — ${faixa.nome} (${maquinas} máq., estimativa)`,
      valor: estimativaInspecao(maquinas),
      soConsulta: true,
    });
  }

  if (tem("epi")) {
    const colaboradores = Math.max(1, entrada.colaboradores);
    const faixa = encontrarFaixa(FAIXAS_EPI, colaboradores);
    linhas.push({ label: `EPI — ${faixa.nome} (${colaboradores} colab.)`, valor: faixa.preco ?? 0 });
  }

  // desconto de pacote só entre os módulos com preço FECHADO (EPI) — estimativas sob consulta não entram na conta
  const modulosFechados = linhas.slice(1).filter((l) => !l.soConsulta);
  const somaFechados = modulosFechados.reduce((s, l) => s + l.valor, 0);
  const valorDesconto = modulosFechados.length >= 2 ? somaFechados * 0.1 : 0;

  const desconto = valorDesconto > 0 ? { label: "Desconto de pacote (10%)", valor: -valorDesconto } : null;

  const total = linhas.reduce((s, l) => s + l.valor, 0) - valorDesconto;

  return { linhas, desconto, total: Math.round(total * 100) / 100, precoPlano };
}

export function rotuloPlano(plano: Plano): string {
  switch (plano) {
    case "STARTER": return "Starter";
    case "EQUIPE": return "Equipe";
    case "PROFISSIONAL": return "Profissional";
    case "CORPORATIVO": return "Corporativo";
  }
}

/** Implantação = 1 mensalidade do plano contratado — com o "fechando nesta visita" (50% off). */
export function calcularImplantacao(precoPlano: number, fechandoNestaVisita: boolean): number {
  return fechandoNestaVisita ? Math.round(precoPlano * 0.5 * 100) / 100 : precoPlano;
}

/**
 * Consolida a seleção feita diretamente nos cards da página de referência (um clique = uma
 * faixa escolhida, sem precisar digitar quantidade) — mesma regra de desconto de pacote do
 * `simularValorMensal`, só que a entrada já vem como a faixa escolhida, não uma quantidade.
 */
export function consolidarSelecao(entrada: {
  plano: Plano;
  monitoramento: FaixaModulo | null;
  inspecao: FaixaModulo | null;
  epi: FaixaModulo | null;
}): ResultadoSimulacao {
  const precoPlano = precoDoPlano(entrada.plano);
  const linhas: LinhaSimulacao[] = [{ label: `Plano ${rotuloPlano(entrada.plano)}`, valor: precoPlano }];

  if (entrada.monitoramento) {
    const f = entrada.monitoramento;
    linhas.push({
      label: `Monitoramento — ${f.nome} (${rotuloFaixa(f)} máq., estimativa)`,
      valor: estimativaMonitoramento(f.max ?? f.min),
      soConsulta: true,
    });
  }

  if (entrada.inspecao) {
    const f = entrada.inspecao;
    linhas.push({
      label: `Inspeção — ${f.nome} (${rotuloFaixa(f)} máq., estimativa)`,
      valor: estimativaInspecao(f.max ?? f.min),
      soConsulta: true,
    });
  }

  if (entrada.epi) {
    const f = entrada.epi;
    linhas.push({ label: `EPI — ${f.nome} (${rotuloFaixa(f)} colab.)`, valor: f.preco ?? 0 });
  }

  const qtdAvulsos = [entrada.monitoramento, entrada.inspecao, entrada.epi].filter(Boolean).length;
  const modulosFechados = linhas.slice(1).filter((l) => !l.soConsulta);
  const somaFechados = modulosFechados.reduce((s, l) => s + l.valor, 0);
  const valorDesconto = qtdAvulsos >= 2 && somaFechados > 0 ? somaFechados * 0.1 : 0;

  const desconto = valorDesconto > 0 ? { label: "Desconto de pacote (10%)", valor: -valorDesconto } : null;
  const total = linhas.reduce((s, l) => s + l.valor, 0) - valorDesconto;

  return { linhas, desconto, total: Math.round(total * 100) / 100, precoPlano };
}
