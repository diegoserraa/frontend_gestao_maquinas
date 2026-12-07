import type { EstoqueEpiRelatorioItem } from "./types";
import { agruparEstoqueEpiPorTipo, type GrupoEstoqueEpi } from "./agruparEstoqueEpi";
import logoWordmarkUrl from "@/assets/brand/mymaq-wordmark.png";

/**
 * PDF do relatório de rastreabilidade de estoque de EPI — mesma técnica e
 * mesma linguagem visual de inspecaoFichaPdf.ts (formulário com bordas,
 * tabela com faixa escura e zebra, logo oficial embutida). Texto/formas
 * desenhados com o próprio jsPDF, nunca html2canvas.
 */

const COR_TEXTO: [number, number, number] = [15, 23, 42]; // slate-900
const COR_APOIO: [number, number, number] = [100, 116, 139]; // slate-500
const COR_BORDA: [number, number, number] = [148, 163, 184]; // slate-400
const COR_FAIXA: [number, number, number] = [30, 41, 59]; // slate-800
const COR_FUNDO_CLARO: [number, number, number] = [248, 250, 252]; // slate-50
const COR_OK: [number, number, number] = [5, 150, 105]; // emerald-600 — entrada
const COR_NAO_OK: [number, number, number] = [220, 38, 38]; // red-600 — saída
const COR_INFO: [number, number, number] = [37, 99, 235]; // blue-600 — troca de CA

const MARGEM = 16;
const LARGURA_UTIL = 210 - MARGEM * 2;
const RODAPE_Y = 289;
const LIMITE_Y = 272;

// sem coluna de "tipo de EPI" — o tipo vira o cabeçalho de cada grupo (ver
// desenharFaixaGrupo), o que sobra bastante espaço pra "o que aconteceu"
const COL_DATA_X = MARGEM;
const COL_DATA_W = 26;
const COL_EVENTO_X = COL_DATA_X + COL_DATA_W;
const COL_EVENTO_W = 24;
const COL_QTD_X = COL_EVENTO_X + COL_EVENTO_W;
const COL_QTD_W = 16;
const COL_SALDO_X = COL_QTD_X + COL_QTD_W;
const COL_SALDO_W = 18;
const COL_DETALHE_X = COL_SALDO_X + COL_SALDO_W;
const COL_DETALHE_W = MARGEM + LARGURA_UTIL - COL_DETALHE_X - 26;
const COL_RESP_X = COL_DETALHE_X + COL_DETALHE_W;

type Doc = import("jspdf").jsPDF;
type Logo = { dataUrl: string; largura: number; altura: number };

const EVENTO_INFO: Record<EstoqueEpiRelatorioItem["evento"], { label: string; cor: [number, number, number] }> = {
  entrada: { label: "Entrada", cor: COR_OK },
  saida: { label: "Saída", cor: COR_NAO_OK },
  troca_ca: { label: "Troca CA", cor: COR_INFO },
};

async function carregarLogo(): Promise<Logo> {
  const res = await fetch(logoWordmarkUrl);
  const blob = await res.blob();
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
  const alturaMm = 7.5;
  const bitmap = await createImageBitmap(blob);
  const larguraMm = alturaMm * (bitmap.width / bitmap.height);
  bitmap.close();
  return { dataUrl, largura: larguraMm, altura: alturaMm };
}

function formatarDataHora(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function cabecalho(doc: Doc, logo: Logo, subtitulo?: string) {
  doc.addImage(logo.dataUrl, "PNG", MARGEM, 10, logo.largura, logo.altura);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...COR_APOIO);
  doc.text(`Impresso em ${formatarDataHora(new Date().toISOString())}`, MARGEM + LARGURA_UTIL, 18, { align: "right" });

  if (subtitulo) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(...COR_TEXTO);
    doc.text(subtitulo, MARGEM, 27);
  }

  doc.setDrawColor(...COR_BORDA);
  doc.setLineWidth(0.3);
  doc.line(MARGEM, subtitulo ? 31 : 23, MARGEM + LARGURA_UTIL, subtitulo ? 31 : 23);
}

function rodape(doc: Doc) {
  const totalPaginas = doc.getNumberOfPages();
  for (let p = 1; p <= totalPaginas; p++) {
    doc.setPage(p);
    doc.setFont("helvetica", "italic");
    doc.setFontSize(7);
    doc.setTextColor(...COR_APOIO);
    doc.text("Relatório gerado automaticamente a partir dos eventos registrados no estoque.", MARGEM, RODAPE_Y);
    doc.setFont("helvetica", "normal");
    doc.text(`Página ${p} de ${totalPaginas}`, MARGEM + LARGURA_UTIL, RODAPE_Y, { align: "right" });
  }
}

type CampoGrade = { label: string; valor: string };

function celula(doc: Doc, x: number, y: number, largura: number, label: string, valor: string) {
  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.8);
  doc.setTextColor(...COR_APOIO);
  doc.text(label.toUpperCase(), x + 3, y + 4.5);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(...COR_TEXTO);
  const linhas = doc.splitTextToSize(valor || "-", largura - 10) as string[];
  doc.text(linhas.slice(0, 2), x + 3, y + 9.5, { lineHeightFactor: 1.2 });
}

function grade(doc: Doc, y: number, linhas: [CampoGrade, CampoGrade][]): number {
  const colLargura = LARGURA_UTIL / 2;
  const alturaLinha = 13;
  const alturaTotal = alturaLinha * linhas.length;

  doc.setFillColor(...COR_FUNDO_CLARO);
  doc.setDrawColor(...COR_BORDA);
  doc.setLineWidth(0.3);
  doc.roundedRect(MARGEM, y, LARGURA_UTIL, alturaTotal, 2.5, 2.5, "FD");
  doc.line(MARGEM + colLargura, y, MARGEM + colLargura, y + alturaTotal);

  linhas.forEach(([a, b], i) => {
    const yLinha = y + i * alturaLinha;
    if (i > 0) doc.line(MARGEM, yLinha, MARGEM + LARGURA_UTIL, yLinha);
    celula(doc, MARGEM, yLinha, colLargura, a.label, a.valor);
    celula(doc, MARGEM + colLargura, yLinha, colLargura, b.label, b.valor);
  });

  return y + alturaTotal;
}

function novaPagina(doc: Doc, logo: Logo, identificacao: string): number {
  doc.addPage();
  cabecalho(doc, logo, identificacao);
  return cabecalhoTabela(doc, 37);
}

function garantirEspaco(doc: Doc, y: number, necessario: number, logo: Logo, identificacao: string): number {
  return y + necessario > LIMITE_Y ? novaPagina(doc, logo, identificacao) : y;
}

function cabecalhoTabela(doc: Doc, y: number): number {
  const altura = 7;
  doc.setFillColor(...COR_FAIXA);
  doc.rect(MARGEM, y, LARGURA_UTIL, altura, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.3);
  doc.setTextColor(255, 255, 255);
  doc.text("DATA", COL_DATA_X + 1.5, y + 4.8);
  doc.text("EVENTO", COL_EVENTO_X + 1.5, y + 4.8);
  doc.text("QTD.", COL_QTD_X + COL_QTD_W - 1.5, y + 4.8, { align: "right" });
  doc.text("SALDO", COL_SALDO_X + COL_SALDO_W - 1.5, y + 4.8, { align: "right" });
  doc.text("O QUE ACONTECEU", COL_DETALHE_X + 1.5, y + 4.8);
  doc.text("RESPONSÁVEL", COL_RESP_X + 1.5, y + 4.8);

  doc.setDrawColor(...COR_BORDA);
  doc.setLineWidth(0.3);
  doc.line(MARGEM, y, MARGEM, y + altura);
  doc.line(MARGEM + LARGURA_UTIL, y, MARGEM + LARGURA_UTIL, y + altura);

  return y + altura;
}

/** Faixa de seção entre um tipo de EPI e outro — equivalente ao cabeçalho de
 * grupo da tabela em tela (RelatorioEstoqueEpiTable). Sem agrupar por tipo,
 * eventos de tipos diferentes ficam intercalados numa lista só por data e o
 * saldo corrido parece "pular" sem sentido pra quem está lendo. */
function desenharFaixaGrupo(doc: Doc, yInicial: number, grupo: GrupoEstoqueEpi, logo: Logo, identificacao: string): number {
  const altura = 8;
  // garante espaço pra faixa + cabeçalho da tabela + pelo menos 1 linha, pra
  // não deixar o nome do tipo "órfão" sozinho no fim da página
  const y = garantirEspaco(doc, yInicial, altura + 7 + 10, logo, identificacao);

  doc.setFillColor(226, 232, 240); // slate-200
  doc.rect(MARGEM, y, LARGURA_UTIL, altura, "F");
  doc.setDrawColor(...COR_BORDA);
  doc.setLineWidth(0.3);
  doc.rect(MARGEM, y, LARGURA_UTIL, altura);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(...COR_TEXTO);
  doc.text(grupo.tipoNome, MARGEM + 2.5, y + 5.5);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.3);
  doc.setTextColor(...COR_APOIO);
  const totalEventos = grupo.itens.length;
  const partes = [`${totalEventos} evento${totalEventos === 1 ? "" : "s"}`];
  if (grupo.saldoAtual !== null && grupo.saldoAtual !== undefined) {
    partes.push(`saldo após o último evento: ${grupo.saldoAtual}`);
  }
  doc.text(partes.join("   ·   "), MARGEM + LARGURA_UTIL - 2.5, y + 5.5, { align: "right" });

  return y + altura;
}

/** A fonte padrão do jsPDF (helvetica, codificação WinAnsi) não tem glifo
 * pra "→"/"—" — sem isso, o texto inteiro da linha sai com espaçamento
 * quebrado (como se cada letra ficasse longe da outra), não só o caractere
 * em si. Troca por equivalentes ASCII só aqui, na hora de desenhar; a tela
 * e o Excel continuam mostrando a seta de verdade normalmente. */
function paraPdf(texto: string): string {
  return texto.replace(/→/g, "->").replace(/—/g, "-");
}

function desenharLinha(doc: Doc, yInicial: number, item: EstoqueEpiRelatorioItem, zebra: boolean, logo: Logo, identificacao: string): number {
  const info = EVENTO_INFO[item.evento];
  const linhasDetalhe = doc.splitTextToSize(paraPdf(item.detalhe || "-"), COL_DETALHE_W - 7) as string[];
  const linhasResp = doc.splitTextToSize(item.responsavel_nome || "-", MARGEM + LARGURA_UTIL - COL_RESP_X - 7) as string[];

  const linhasConteudo = Math.max(linhasDetalhe.length, linhasResp.length, 1);
  const altura = Math.max(linhasConteudo * 4.2 + 4, 10);

  let y = garantirEspaco(doc, yInicial, altura, logo, identificacao);

  if (zebra) {
    doc.setFillColor(...COR_FUNDO_CLARO);
    doc.rect(MARGEM, y, LARGURA_UTIL, altura, "F");
  }

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.8);
  doc.setTextColor(...COR_APOIO);
  doc.text(formatarDataHora(item.data), COL_DATA_X + 1.5, y + 5, { lineHeightFactor: 1.3 });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.3);
  doc.setTextColor(...info.cor);
  doc.text(info.label, COL_EVENTO_X + 1.5, y + 5);

  doc.setFontSize(7.8);
  if (item.quantidade !== null && item.quantidade !== undefined) {
    const sinal = item.evento === "entrada" ? "+" : item.evento === "saida" ? "-" : "";
    doc.text(`${sinal}${item.quantidade}`, COL_QTD_X + COL_QTD_W - 1.5, y + 5, { align: "right" });
  } else {
    doc.setTextColor(...COR_APOIO);
    doc.text("-", COL_QTD_X + COL_QTD_W - 1.5, y + 5, { align: "right" });
  }

  doc.setFont("helvetica", "bold");
  doc.setTextColor(...COR_TEXTO);
  doc.text(item.saldo_apos === null || item.saldo_apos === undefined ? "-" : String(item.saldo_apos), COL_SALDO_X + COL_SALDO_W - 1.5, y + 5, {
    align: "right",
  });

  doc.setFont("helvetica", "normal");
  doc.setTextColor(...COR_APOIO);
  doc.text(linhasDetalhe, COL_DETALHE_X + 1.5, y + 5, { lineHeightFactor: 1.3 });
  doc.text(linhasResp, COL_RESP_X + 1.5, y + 5, { lineHeightFactor: 1.3 });

  const yFim = y + altura;
  doc.setDrawColor(...COR_BORDA);
  doc.setLineWidth(0.2);
  doc.line(MARGEM, yFim, MARGEM + LARGURA_UTIL, yFim);
  [MARGEM, COL_EVENTO_X, COL_QTD_X, COL_SALDO_X, COL_DETALHE_X, COL_RESP_X, MARGEM + LARGURA_UTIL].forEach((x) => doc.line(x, y, x, yFim));

  return yFim;
}

export type DadosPdfEstoqueEpi = {
  empresaNome: string;
  periodoLabel: string;
  tipoFiltradoLabel: string;
  itens: EstoqueEpiRelatorioItem[];
};

/** Monta o PDF do relatório e devolve o arquivo. jsPDF só é carregado quando
 * alguém baixa. Recebe os mesmos dados já carregados pela pré-visualização —
 * não refaz a consulta. */
export async function gerarPdfEstoqueEpi({ empresaNome, periodoLabel, tipoFiltradoLabel, itens }: DadosPdfEstoqueEpi): Promise<Blob> {
  const [{ jsPDF }, logo] = await Promise.all([import("jspdf"), carregarLogo()]);
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait", compress: true });
  doc.setProperties({ title: "Rastreabilidade de Estoque de EPI" });
  const identificacao = "Rastreabilidade de Estoque de EPI";

  cabecalho(doc, logo);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...COR_APOIO);
  doc.text("RELATÓRIO DE RASTREABILIDADE", MARGEM, 32);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(19);
  doc.setTextColor(...COR_TEXTO);
  doc.text("Estoque de EPI", MARGEM, 41);

  let y = 48;
  y = grade(doc, y, [
    [{ label: "Empresa", valor: empresaNome }, { label: "Período", valor: periodoLabel }],
    [{ label: "Tipo filtrado", valor: tipoFiltradoLabel }, { label: "Total de eventos", valor: String(itens.length) }],
  ]);

  y += 7;
  doc.setFont("helvetica", "italic");
  doc.setFontSize(7.5);
  doc.setTextColor(...COR_APOIO);
  const linhasLegenda = doc.splitTextToSize(
    "Legenda:  Entrada = chegou estoque novo   ·   Saída = saiu (uso, perda, descarte)   ·   Troca CA = só o certificado, não muda a quantidade   ·   Saldo = quanto ficou em estoque depois desse evento",
    LARGURA_UTIL
  ) as string[];
  doc.text(linhasLegenda, MARGEM, y, { lineHeightFactor: 1.3 });
  y += 4.2 * linhasLegenda.length + 2;

  const grupos = agruparEstoqueEpiPorTipo(itens);
  grupos.forEach((grupo) => {
    y = desenharFaixaGrupo(doc, y, grupo, logo, identificacao);
    y = cabecalhoTabela(doc, y);
    grupo.itens.forEach((item, i) => {
      y = desenharLinha(doc, y, item, i % 2 === 1, logo, identificacao);
    });
    y += 3;
  });

  if (itens.length === 0) {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(9);
    doc.setTextColor(...COR_APOIO);
    doc.text("Nenhum evento encontrado para os filtros selecionados.", MARGEM, y + 8);
  }

  rodape(doc);

  return doc.output("blob");
}
