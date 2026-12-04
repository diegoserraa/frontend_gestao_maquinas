import type { Inspecao, InspecaoResposta, RespostaInspecao } from "@/modules/inspecao/inspecaoTypes";
import { formatDateTime, getStatusStyle } from "@/modules/ordemServico/ordemServicoDetails/osDetailsHelpers";

/**
 * Ficha de inspeção em PDF — mesma técnica de osPdf.ts/etiquetasPdf.ts (texto
 * desenhado com o próprio jsPDF, NUNCA html2canvas: bug conhecido com as
 * cores oklch() do Tailwind v4). Baseada nas perguntas e respostas que já
 * estão cadastradas no checklist usado nessa inspeção — não inventa seções
 * fixas de norma nenhuma, só formata o que o sistema já tem.
 */

const COR_TEXTO: [number, number, number] = [15, 23, 42]; // slate-900
const COR_APOIO: [number, number, number] = [100, 116, 139]; // slate-500
const COR_MARCA: [number, number, number] = [37, 99, 235]; // blue-600
const COR_LINHA: [number, number, number] = [226, 232, 240]; // slate-200
const COR_OK: [number, number, number] = [5, 150, 105]; // emerald-600
const COR_NAO_OK: [number, number, number] = [220, 38, 38]; // red-600
const COR_NA: [number, number, number] = [100, 116, 139]; // slate-500

const MARGEM = 16;
const LARGURA_UTIL = 210 - MARGEM * 2; // A4 retrato, em mm
const RODAPE_Y = 289;
const LIMITE_Y = 275; // abaixo disso, quebra de página

type Doc = import("jspdf").jsPDF;

const ROTULO_RESPOSTA: Record<RespostaInspecao, { label: string; cor: [number, number, number] }> = {
  ok: { label: "OK", cor: COR_OK },
  nao_ok: { label: "NÃO OK", cor: COR_NAO_OK },
  nao_se_aplica: { label: "N/A", cor: COR_NA },
};

function statusOsParaRgb(status?: string | null): [number, number, number] {
  const chave = String(status ?? "").toUpperCase();
  const mapa: Record<string, [number, number, number]> = {
    ABERTA: [37, 99, 235],
    ATRIBUIDA: [79, 70, 229],
    EM_ANDAMENTO: [217, 119, 6],
    PAUSADA: [234, 88, 12],
    FINALIZADA: [5, 150, 105],
    CANCELADA: [220, 38, 38],
  };
  return mapa[chave] ?? mapa.ABERTA;
}

function cabecalho(doc: Doc) {
  doc.setFont("helvetica", "normal");
  doc.setFontSize(13);
  doc.setTextColor(...COR_MARCA);
  doc.text("MY", MARGEM, 18);
  const larguraMy = doc.getTextWidth("MY");
  doc.setFont("helvetica", "bold");
  doc.text("MAQ360", MARGEM + larguraMy, 18);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...COR_APOIO);
  doc.text(`Impresso em ${formatDateTime(new Date().toISOString())}`, MARGEM + LARGURA_UTIL, 18, { align: "right" });

  doc.setDrawColor(...COR_LINHA);
  doc.setLineWidth(0.3);
  doc.line(MARGEM, 23, MARGEM + LARGURA_UTIL, 23);
}

function rodape(doc: Doc) {
  const totalPaginas = doc.getNumberOfPages();
  for (let p = 1; p <= totalPaginas; p++) {
    doc.setPage(p);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...COR_APOIO);
    doc.text(`Página ${p} de ${totalPaginas}`, MARGEM + LARGURA_UTIL, RODAPE_Y, { align: "right" });
  }
}

function badge(doc: Doc, texto: string, x: number, y: number, cor: [number, number, number]): number {
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  const largura = doc.getTextWidth(texto) + 6;
  doc.setDrawColor(...cor);
  doc.setTextColor(...cor);
  doc.roundedRect(x, y, largura, 6, 3, 3, "S");
  doc.text(texto, x + largura / 2, y + 4, { align: "center" });
  return largura;
}

function stat(doc: Doc, x: number, y: number, largura: number, label: string, valor: string) {
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.setTextColor(...COR_APOIO);
  doc.text(label.toUpperCase(), x, y);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(...COR_TEXTO);
  doc.text(doc.splitTextToSize(valor, largura) as string[], x, y + 5);
}

/** Quebra de página — reaplica o cabeçalho e devolve o Y de onde continuar. */
function novaPagina(doc: Doc): number {
  doc.addPage();
  cabecalho(doc);
  return 32;
}

function garantirEspaco(doc: Doc, y: number, necessario: number): number {
  return y + necessario > LIMITE_Y ? novaPagina(doc) : y;
}

function desenharItem(doc: Doc, yInicial: number, numero: number, resposta: InspecaoResposta): number {
  const estilo = ROTULO_RESPOSTA[resposta.resposta];
  const xTexto = MARGEM + 5;
  const larguraTexto = LARGURA_UTIL - 5;

  const linhasPergunta = doc.splitTextToSize(`${numero}. ${resposta.pergunta}`, larguraTexto) as string[];
  const linhasObs = resposta.observacao ? (doc.splitTextToSize(resposta.observacao, larguraTexto) as string[]) : [];

  const temOs = resposta.resposta === "nao_ok";
  const osStatus = resposta.ordem_servico_id ? getStatusStyle(resposta.os_status) : null;
  const osFinalizada = String(resposta.os_status ?? "").toUpperCase() === "FINALIZADA";
  const linhasResolucao =
    temOs && resposta.ordem_servico_id && osFinalizada
      ? (doc.splitTextToSize(`O que foi feito: ${resposta.os_resolucao || "Não informado."}`, larguraTexto) as string[])
      : [];

  // altura estimada do bloco inteiro, pra decidir ANTES de desenhar se cabe
  // na página atual (evita item cortado ao meio entre páginas)
  let altura = 6 + linhasPergunta.length * 4.6 + (linhasObs.length ? linhasObs.length * 4 + 2 : 0);
  if (temOs) altura += 8 + (linhasResolucao.length ? linhasResolucao.length * 4 + 1 : 0);
  altura += 5; // respiro antes do próximo item

  let y = garantirEspaco(doc, yInicial, altura);
  const yTopo = y;

  // barra lateral colorida indicando o status da resposta
  doc.setFillColor(...estilo.cor);
  doc.rect(MARGEM, y - 3.5, 1.3, linhasPergunta.length * 4.6 + 3, "F");

  badge(doc, estilo.label, xTexto, y - 4.3, estilo.cor);
  const larguraBadge = doc.getTextWidth(estilo.label) + 6;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(...COR_TEXTO);
  doc.text(linhasPergunta, xTexto + larguraBadge + 3, y, { lineHeightFactor: 1.35 });
  y += linhasPergunta.length * 4.6;

  if (linhasObs.length) {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(8.5);
    doc.setTextColor(...COR_APOIO);
    doc.text(linhasObs, xTexto, y + 2, { lineHeightFactor: 1.3 });
    y += linhasObs.length * 4 + 2;
  }

  if (temOs) {
    y += 3;
    if (resposta.ordem_servico_id && osStatus) {
      badge(doc, `O.S. #${resposta.ordem_servico_id} — ${osStatus.label}`, xTexto, y - 4, statusOsParaRgb(resposta.os_status));
      y += 4;
      if (linhasResolucao.length) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.5);
        doc.setTextColor(...COR_TEXTO);
        doc.text(linhasResolucao, xTexto, y + 3, { lineHeightFactor: 1.3 });
        y += linhasResolucao.length * 4 + 1;
      }
    } else {
      doc.setFont("helvetica", "italic");
      doc.setFontSize(8.5);
      doc.setTextColor(...COR_NAO_OK);
      doc.text("Nenhuma O.S. aberta pra esse item ainda.", xTexto, y);
      y += 4;
    }
  }

  doc.setDrawColor(...COR_LINHA);
  doc.setLineWidth(0.2);
  doc.line(MARGEM, y + 2, MARGEM + LARGURA_UTIL, y + 2);

  void yTopo;
  return y + 7;
}

/** Monta o PDF da ficha e devolve o arquivo. jsPDF só é carregado quando
 * alguém baixa — a inspeção precisa já vir com `respostas` carregadas
 * (resultado de getInspecao(id), não o item resumido da listagem). */
export async function gerarPdfInspecao(inspecao: Inspecao): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait", compress: true });
  doc.setProperties({ title: `Inspeção #${inspecao.id} — ${inspecao.maquina_nome}` });

  cabecalho(doc);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...COR_APOIO);
  doc.text("INSPEÇÃO DE SEGURANÇA", MARGEM, 33);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(...COR_TEXTO);
  doc.text(inspecao.maquina_nome, MARGEM, 41);

  const respostas = inspecao.respostas ?? [];
  const totalReprovados = respostas.filter((r) => r.resposta === "nao_ok").length;
  const situacaoLabel = totalReprovados > 0 ? `${totalReprovados} não conformidade(s)` : "Sem não conformidades";
  badge(doc, situacaoLabel, MARGEM, 46, totalReprovados > 0 ? COR_NAO_OK : COR_OK);

  doc.setDrawColor(...COR_LINHA);
  doc.line(MARGEM, 56, MARGEM + LARGURA_UTIL, 56);

  const campos: { label: string; valor: string }[] = [
    { label: "Data/hora", valor: formatDateTime(inspecao.criado_em) },
    { label: "Setor", valor: inspecao.setor_nome ?? "-" },
    { label: "Checklist utilizado", valor: inspecao.modelo_nome },
    { label: "Responsável pela inspeção", valor: inspecao.tecnico_nome ?? "-" },
  ];
  const colunas = 2;
  const larguraColuna = LARGURA_UTIL / colunas;
  const yStats = 64;
  campos.forEach((campo, i) => {
    const col = i % colunas;
    const linha = Math.floor(i / colunas);
    stat(doc, MARGEM + col * larguraColuna, yStats + linha * 13, larguraColuna - 4, campo.label, campo.valor);
  });
  const linhasStats = Math.ceil(campos.length / colunas);
  let y = yStats + linhasStats * 13 + 2;

  doc.setDrawColor(...COR_LINHA);
  doc.line(MARGEM, y, MARGEM + LARGURA_UTIL, y);
  y += 8;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(...COR_TEXTO);
  doc.text("Itens verificados", MARGEM, y);
  y += 7;

  respostas.forEach((resposta, i) => {
    y = desenharItem(doc, y, i + 1, resposta);
  });

  // assinaturas — mesmo espírito do checklist de referência (seção de
  // validação), mas sem inventar campo que o sistema não captura
  y = garantirEspaco(doc, y, 28);
  y += 6;
  const metade = LARGURA_UTIL / 2;
  const yAssinatura = y + 16;
  doc.setDrawColor(...COR_TEXTO);
  doc.setLineWidth(0.3);
  doc.line(MARGEM, yAssinatura, MARGEM + metade - 8, yAssinatura);
  doc.line(MARGEM + metade + 8, yAssinatura, MARGEM + LARGURA_UTIL, yAssinatura);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(...COR_TEXTO);
  doc.text(inspecao.tecnico_nome ?? "", MARGEM, yAssinatura + 4.5);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...COR_APOIO);
  doc.text("Responsável pela inspeção", MARGEM, yAssinatura + 8.5);
  doc.text("Responsável técnico / gestão da área", MARGEM + metade + 8, yAssinatura + 8.5);

  rodape(doc);

  return doc.output("blob");
}
