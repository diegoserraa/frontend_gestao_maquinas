import type { Inspecao, InspecaoResposta, RespostaInspecao } from "@/modules/inspecao/inspecaoTypes";
import { formatDateTime, getStatusStyle } from "@/modules/ordemServico/ordemServicoDetails/osDetailsHelpers";
import logoWordmarkUrl from "@/assets/brand/mymaq-wordmark.png";

/**
 * Ficha de inspeção em PDF, no formato de formulário impresso (grade com
 * bordas, tabela de itens, assinaturas) — inspirada em modelos de checklist
 * de segurança do trabalho que o cliente já usa no papel, mas com as
 * perguntas e dados de CADA empresa (não um checklist fixo de norma nenhuma).
 * Mesma técnica de osPdf.ts/etiquetasPdf.ts: texto/formas desenhados com o
 * próprio jsPDF, NUNCA html2canvas (bug conhecido com as cores oklch() do
 * Tailwind v4).
 */

const COR_TEXTO: [number, number, number] = [15, 23, 42]; // slate-900
const COR_APOIO: [number, number, number] = [100, 116, 139]; // slate-500
const COR_MARCA: [number, number, number] = [37, 99, 235]; // blue-600
const COR_BORDA: [number, number, number] = [148, 163, 184]; // slate-400 — linhas da grade/tabela
const COR_FAIXA: [number, number, number] = [30, 41, 59]; // slate-800 — faixa escura do cabeçalho da tabela
const COR_FUNDO_CLARO: [number, number, number] = [248, 250, 252]; // slate-50 — zebra sutil
const COR_OK: [number, number, number] = [5, 150, 105]; // emerald-600
const COR_NAO_OK: [number, number, number] = [220, 38, 38]; // red-600
const COR_NA: [number, number, number] = [100, 116, 139]; // slate-500

const MARGEM = 16;
const LARGURA_UTIL = 210 - MARGEM * 2; // A4 retrato, em mm
const RODAPE_Y = 289;
const LIMITE_Y = 272; // abaixo disso, quebra de página

// colunas da tabela de itens
const COL_NUM_X = MARGEM;
const COL_NUM_W = 9;
const COL_PERGUNTA_X = COL_NUM_X + COL_NUM_W;
const COL_PERGUNTA_W = 82;
const COL_STATUS_X = COL_PERGUNTA_X + COL_PERGUNTA_W;
const COL_STATUS_W = 20;
const COL_OBS_X = COL_STATUS_X + COL_STATUS_W;
const COL_OBS_W = MARGEM + LARGURA_UTIL - COL_OBS_X;

type Doc = import("jspdf").jsPDF;

const ROTULO_RESPOSTA: Record<RespostaInspecao, { label: string; cor: [number, number, number] }> = {
  ok: { label: "OK", cor: COR_OK },
  nao_ok: { label: "NÃO OK", cor: COR_NAO_OK },
  nao_se_aplica: { label: "N/A", cor: COR_NA },
};

/** Busca a arte oficial da logo (PNG, não redesenhada à mão) e converte pra
 * data URL — addImage do jsPDF não aceita URL direto, mesma razão de
 * epiFichaPdf.ts pra imagens remotas (aqui é um asset local, mas o
 * mecanismo de carregar é o mesmo). */
async function carregarLogo(): Promise<{ dataUrl: string; largura: number; altura: number }> {
  const res = await fetch(logoWordmarkUrl);
  const blob = await res.blob();
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });

  // mantém a proporção real do arquivo — nunca esticar/achatar a marca
  const alturaMm = 7.5;
  const bitmap = await createImageBitmap(blob);
  const larguraMm = alturaMm * (bitmap.width / bitmap.height);
  bitmap.close();

  return { dataUrl, largura: larguraMm, altura: alturaMm };
}

function cabecalho(doc: Doc, logo: { dataUrl: string; largura: number; altura: number }, identificacao?: string) {
  doc.addImage(logo.dataUrl, "PNG", MARGEM, 10, logo.largura, logo.altura);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...COR_APOIO);
  doc.text(`Impresso em ${formatDateTime(new Date().toISOString())}`, MARGEM + LARGURA_UTIL, 18, { align: "right" });

  // nas páginas seguintes (a 1ª já tem o título grande com o nome da
  // máquina) — sem isso, folheando só a página 2+ não dava pra saber de
  // qual máquina era aquela ficha
  if (identificacao) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(...COR_TEXTO);
    doc.text(identificacao, MARGEM, 27);
  }

  doc.setDrawColor(...COR_BORDA);
  doc.setLineWidth(0.3);
  doc.line(MARGEM, identificacao ? 31 : 23, MARGEM + LARGURA_UTIL, identificacao ? 31 : 23);
}

function rodape(doc: Doc) {
  const totalPaginas = doc.getNumberOfPages();
  for (let p = 1; p <= totalPaginas; p++) {
    doc.setPage(p);
    doc.setFont("helvetica", "italic");
    doc.setFontSize(7);
    doc.setTextColor(...COR_APOIO);
    doc.text("Ficha gerada automaticamente a partir das respostas registradas nesta inspeção.", MARGEM, RODAPE_Y);
    doc.setFont("helvetica", "normal");
    doc.text(`Página ${p} de ${totalPaginas}`, MARGEM + LARGURA_UTIL, RODAPE_Y, { align: "right" });
  }
}

/** Uma célula da grade de identificação (label pequeno + valor em negrito),
 * com a borda já desenhada por fora (ver grade()). Quando `badge` é true (só
 * a célula de Situação), o valor vira um selo arredondado com fundo clarinho
 * na cor — mesma linguagem visual dos badges do resto do app, em vez de
 * texto colorido solto. */
function celula(
  doc: Doc,
  x: number,
  y: number,
  largura: number,
  altura: number,
  label: string,
  valor: string,
  corValor: [number, number, number] = COR_TEXTO,
  badge = false
) {
  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.8);
  doc.setTextColor(...COR_APOIO);
  doc.text(label.toUpperCase(), x + 3, y + 4.5);

  if (badge) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    const textoBadge = valor || "-";
    const larguraTexto = doc.getTextWidth(textoBadge);
    const larguraSelo = larguraTexto + 7;
    const yBadge = y + 6.2;
    doc.setFillColor(corValor[0], corValor[1], corValor[2]);
    // fundo bem clarinho (mistura a cor com branco) — aproxima o efeito
    // "bg-emerald-50"/"bg-red-50" do Tailwind sem precisar de alpha
    doc.setFillColor(
      Math.round(corValor[0] + (255 - corValor[0]) * 0.9),
      Math.round(corValor[1] + (255 - corValor[1]) * 0.9),
      Math.round(corValor[2] + (255 - corValor[2]) * 0.9)
    );
    doc.setDrawColor(...corValor);
    doc.setLineWidth(0.25);
    doc.roundedRect(x + 3, yBadge, larguraSelo, 5.5, 2.75, 2.75, "FD");
    doc.setTextColor(...corValor);
    doc.text(textoBadge, x + 3 + larguraSelo / 2, yBadge + 3.9, { align: "center" });
    return;
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(...corValor);
  const linhas = doc.splitTextToSize(valor || "-", largura - 10) as string[];
  doc.text(linhas.slice(0, 2), x + 3, y + 9.5, { lineHeightFactor: 1.2 });
  void altura;
}

type CampoGrade = { label: string; valor: string; cor?: [number, number, number]; badge?: boolean };

/** Grade de identificação 2 colunas x N linhas — cantos arredondados e fundo
 * levemente tintado, mesma linguagem de "card" usada no resto do app (em vez
 * de uma caixa reta só com linhas pretas, que ficava com cara de rascunho). */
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
    celula(doc, MARGEM, yLinha, colLargura, alturaLinha, a.label, a.valor, a.cor, a.badge);
    celula(doc, MARGEM + colLargura, yLinha, colLargura, alturaLinha, b.label, b.valor, b.cor, b.badge);
  });

  return y + alturaTotal;
}

/** Quebra de página — reaplica o cabeçalho de marca (com a identificação da
 * máquina, já que o título grande só existe na 1ª página) E o cabeçalho da
 * tabela de itens, pra qualquer página continuar parecendo o mesmo
 * formulário, mesmo se for consultada solta. */
function novaPagina(doc: Doc, logo: { dataUrl: string; largura: number; altura: number }, identificacao: string): number {
  doc.addPage();
  cabecalho(doc, logo, identificacao);
  return cabecalhoTabela(doc, 37);
}

function garantirEspaco(
  doc: Doc,
  y: number,
  necessario: number,
  logo: { dataUrl: string; largura: number; altura: number },
  identificacao: string
): number {
  return y + necessario > LIMITE_Y ? novaPagina(doc, logo, identificacao) : y;
}

function cabecalhoTabela(doc: Doc, y: number): number {
  const altura = 7;
  doc.setFillColor(...COR_FAIXA);
  doc.rect(MARGEM, y, LARGURA_UTIL, altura, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(255, 255, 255);
  doc.text("#", COL_NUM_X + 3, y + 4.8);
  doc.text("ITEM VERIFICADO", COL_PERGUNTA_X + 1.5, y + 4.8);
  doc.text("STATUS", COL_STATUS_X + COL_STATUS_W / 2, y + 4.8, { align: "center" });
  doc.text("OBSERVAÇÃO / AÇÃO CORRETIVA", COL_OBS_X + 1.5, y + 4.8);

  // bordas laterais da própria faixa — sem isso a tabela ficava "aberta" nas
  // pontas, só com divisórias internas e linha de baixo em cada linha
  doc.setDrawColor(...COR_BORDA);
  doc.setLineWidth(0.3);
  doc.line(MARGEM, y, MARGEM, y + altura);
  doc.line(MARGEM + LARGURA_UTIL, y, MARGEM + LARGURA_UTIL, y + altura);

  return y + altura;
}

/** Monta a célula de "Observação / Ação corretiva" de um item — junta a
 * observação manual (se houver) com o status real da O.S. vinculada: é
 * exatamente o que essa coluna pede num checklist de papel, só que
 * preenchida automaticamente a partir do que o sistema já rastreia. */
function textoAcaoCorretiva(resposta: InspecaoResposta): string {
  const partes: string[] = [];
  if (resposta.observacao) partes.push(resposta.observacao);

  if (resposta.resposta === "nao_ok") {
    if (!resposta.ordem_servico_id) {
      partes.push("Nenhuma O.S. aberta pra esse item ainda.");
    } else {
      const status = getStatusStyle(resposta.os_status);
      const finalizada = String(resposta.os_status ?? "").toUpperCase() === "FINALIZADA";
      partes.push(
        `O.S. #${resposta.ordem_servico_id} — ${status.label}.` +
          (finalizada ? ` Ação corretiva: ${resposta.os_resolucao || "não informada"}.` : "")
      );
    }
  }

  return partes.length ? partes.join(" ") : "-";
}

function desenharLinhaItem(
  doc: Doc,
  yInicial: number,
  numero: number,
  resposta: InspecaoResposta,
  zebra: boolean,
  logo: { dataUrl: string; largura: number; altura: number },
  identificacao: string
): number {
  const estilo = ROTULO_RESPOSTA[resposta.resposta];
  // a largura de quebra precisa descontar o recuo inicial do texto (+1.5, ver
  // abaixo) E sobrar uma folga antes da linha divisória — só -4 deixava a
  // margem curta demais pra algumas fontes/combinações de caractere, com a
  // última palavra encostando ou passando por cima da borda da coluna
  const linhasPergunta = doc.splitTextToSize(resposta.pergunta, COL_PERGUNTA_W - 9) as string[];
  const textoObs = textoAcaoCorretiva(resposta);
  const linhasObs = doc.splitTextToSize(textoObs, COL_OBS_W - 7) as string[];

  const linhasConteudo = Math.max(linhasPergunta.length, linhasObs.length, 1);
  const altura = Math.max(linhasConteudo * 4.2 + 4, 10);

  let y = garantirEspaco(doc, yInicial, altura, logo, identificacao);
  // se quebrou de página, o zebra do bloco seguinte recomeça (cosmético, sem
  // efeito funcional) — aceitável pela simplicidade

  if (zebra) {
    doc.setFillColor(...COR_FUNDO_CLARO);
    doc.rect(MARGEM, y, LARGURA_UTIL, altura, "F");
  }

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...COR_APOIO);
  doc.text(String(numero), COL_NUM_X + 3, y + 5);

  doc.setTextColor(...COR_TEXTO);
  doc.text(linhasPergunta, COL_PERGUNTA_X + 1.5, y + 5, { lineHeightFactor: 1.3 });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(...estilo.cor);
  doc.text(estilo.label, COL_STATUS_X + COL_STATUS_W / 2, y + 5, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.8);
  doc.setTextColor(...COR_APOIO);
  doc.text(linhasObs, COL_OBS_X + 1.5, y + 5, { lineHeightFactor: 1.3 });

  const yFim = y + altura;
  doc.setDrawColor(...COR_BORDA);
  doc.setLineWidth(0.2);
  doc.line(MARGEM, yFim, MARGEM + LARGURA_UTIL, yFim);
  [MARGEM, COL_PERGUNTA_X, COL_STATUS_X, COL_OBS_X, MARGEM + LARGURA_UTIL].forEach((x) => doc.line(x, y, x, yFim));

  return yFim;
}

/** Monta o PDF da ficha e devolve o arquivo. jsPDF só é carregado quando
 * alguém baixa — a inspeção precisa já vir com `respostas` carregadas
 * (resultado de getInspecao(id), não o item resumido da listagem). */
export async function gerarPdfInspecao(inspecao: Inspecao): Promise<Blob> {
  const [{ jsPDF }, logo] = await Promise.all([import("jspdf"), carregarLogo()]);
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait", compress: true });
  doc.setProperties({ title: `Inspeção #${inspecao.id} — ${inspecao.maquina_nome}` });
  const identificacao = `${inspecao.maquina_nome} · Inspeção #${inspecao.id}`;

  cabecalho(doc, logo);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...COR_APOIO);
  doc.text("CHECKLIST DE INSPEÇÃO DE SEGURANÇA", MARGEM, 32);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(19);
  doc.setTextColor(...COR_TEXTO);
  doc.text(inspecao.maquina_nome, MARGEM, 41);

  const respostas = inspecao.respostas ?? [];
  const totalReprovados = respostas.filter((r) => r.resposta === "nao_ok").length;
  const pendentes = respostas.filter(
    (r) => r.resposta === "nao_ok" && String(r.os_status ?? "").toUpperCase() !== "FINALIZADA" && String(r.os_status ?? "").toUpperCase() !== "CANCELADA"
  ).length;
  const situacao = totalReprovados === 0 ? "Sem não conformidades" : pendentes > 0 ? `${pendentes} pendência(s) em aberto` : "Não conformidades já tratadas";
  const corSituacao = totalReprovados === 0 ? COR_OK : pendentes > 0 ? COR_NAO_OK : COR_MARCA;

  let y = 48;
  y = grade(doc, y, [
    [{ label: "Empresa", valor: inspecao.empresa_nome ?? "-" }, { label: "Setor", valor: inspecao.setor_nome ?? "-" }],
    [{ label: "Checklist utilizado", valor: inspecao.modelo_nome }, { label: "Data/hora", valor: formatDateTime(inspecao.criado_em) }],
    [
      { label: "Responsável pela inspeção", valor: inspecao.tecnico_nome ?? "-" },
      { label: "Situação", valor: situacao, cor: corSituacao, badge: true },
    ],
  ]);

  y += 7;
  doc.setFont("helvetica", "italic");
  doc.setFontSize(7.5);
  doc.setTextColor(...COR_APOIO);
  doc.text("Legenda:  OK = Conforme   ·   NÃO OK = Não conforme   ·   N/A = Não aplicável ao item avaliado", MARGEM, y);
  y += 6;

  y = cabecalhoTabela(doc, y);
  respostas.forEach((resposta, i) => {
    y = desenharLinhaItem(doc, y, i + 1, resposta, i % 2 === 1, logo, identificacao);
  });

  // assinaturas — caixas com borda, mais perto do formulário de referência
  // do que duas linhas soltas
  y = garantirEspaco(doc, y, 30, logo, identificacao);
  y += 8;
  const metade = LARGURA_UTIL / 2;
  const alturaCaixa = 20;
  doc.setDrawColor(...COR_BORDA);
  doc.setLineWidth(0.3);
  doc.rect(MARGEM, y, metade - 4, alturaCaixa, "S");
  doc.rect(MARGEM + metade + 4, y, metade - 4, alturaCaixa, "S");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(...COR_TEXTO);
  doc.text(inspecao.tecnico_nome ?? "", MARGEM + 3, y + alturaCaixa - 9);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...COR_APOIO);
  doc.text("Responsável pela inspeção", MARGEM + 3, y + alturaCaixa - 4.5);
  doc.text("Responsável técnico / gestão da área", MARGEM + metade + 4 + 3, y + alturaCaixa - 4.5);

  rodape(doc);

  return doc.output("blob");
}
