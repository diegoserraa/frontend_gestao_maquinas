import type { Colaborador, EpiEntrega } from "./epiTypes";
import { MOTIVOS_ENTREGA } from "./epiTypes";
import { itensAtuais, somarQuantidade } from "./epiStatus";

/**
 * PDF da ficha de entrega assinada — mesma técnica de
 * ordemServico/ordemServicoDetails/osPdf.ts e machine/etiquetasPdf.ts: texto/
 * formas desenhados direto com jsPDF, nunca html2canvas (bug conhecido com
 * as cores oklch() do Tailwind v4).
 */

const COR_TEXTO: [number, number, number] = [15, 23, 42];
const COR_APOIO: [number, number, number] = [100, 116, 139];
const COR_MARCA: [number, number, number] = [37, 99, 235];
const COR_MARCA_ESCURA: [number, number, number] = [22, 36, 74];
const COR_SUCESSO: [number, number, number] = [16, 163, 127];
const COR_LINHA: [number, number, number] = [226, 232, 240];
const COR_ALERTA: [number, number, number] = [220, 38, 38];

const MARGEM = 16;
const LARGURA_UTIL = 210 - MARGEM * 2;

type Doc = import("jspdf").jsPDF;

function cabecalho(doc: Doc, subtitulo: string) {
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
  doc.text(subtitulo, MARGEM + LARGURA_UTIL, 18, { align: "right" });

  doc.setDrawColor(...COR_LINHA);
  doc.setLineWidth(0.3);
  doc.line(MARGEM, 23, MARGEM + LARGURA_UTIL, 23);
}

function rodape(doc: Doc, pagina: number, total: number) {
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...COR_APOIO);
  doc.text(`Página ${pagina} de ${total}`, MARGEM + LARGURA_UTIL, 290, { align: "right" });
}

function formatarData(iso: string): string {
  return new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

function formatarDataCurta(iso: string): string {
  return new Date(iso).toLocaleDateString("pt-BR", { dateStyle: "short" });
}

/** Busca uma imagem remota (assinatura, foto) e converte pra data URL —
 * addImage do jsPDF não aceita URL remota direto (mesma razão pela qual
 * attachmentService já baixa anexos como blob em vez de usar a URL crua). */
async function paraDataUrl(url: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) throw new Error("Não foi possível carregar a imagem");
  const blob = await res.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

/** Desenha o conteúdo de UMA entrega na página atual (assume que o cabeçalho
 * já foi desenhado por quem chamou). Reaproveitado tanto pela ficha avulsa
 * quanto pelo PDF consolidado do colaborador. */
async function desenharConteudoEntrega(doc: Doc, entrega: EpiEntrega, comIdentificacao: boolean): Promise<void> {
  let y = 33;

  if (comIdentificacao) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...COR_APOIO);
    doc.text("FICHA DE ENTREGA", MARGEM, y);
    y += 8;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.setTextColor(...COR_TEXTO);
    doc.text(entrega.colaborador_nome, MARGEM, y);
    y += 5.5;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(...COR_APOIO);
    const subtitulo = [entrega.colaborador_matricula ? `Matrícula ${entrega.colaborador_matricula}` : null, formatarData(entrega.criado_em)]
      .filter(Boolean)
      .join(" · ");
    doc.text(subtitulo, MARGEM, y);
    y += 5.5;
  } else {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(...COR_MARCA_ESCURA);
    doc.text(formatarDataCurta(entrega.criado_em), MARGEM, y);
    y += 5.5;
  }

  doc.setDrawColor(...COR_LINHA);
  doc.line(MARGEM, y, MARGEM + LARGURA_UTIL, y);
  y += 8;

  // tabela de itens
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(...COR_APOIO);
  doc.text("ITEM", MARGEM, y);
  doc.text("CA", MARGEM + 90, y);
  doc.text("QTD", MARGEM + 115, y);
  doc.text("MOTIVO", MARGEM + 135, y);
  y += 2;
  doc.setDrawColor(...COR_LINHA);
  doc.line(MARGEM, y, MARGEM + LARGURA_UTIL, y);
  y += 6;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  for (const item of entrega.itens) {
    doc.setTextColor(...COR_TEXTO);
    const nomeComCancelado = item.cancelada_em ? `${item.tipo_nome} (cancelado)` : item.tipo_nome;
    doc.text(nomeComCancelado, MARGEM, y);
    doc.setTextColor(...COR_APOIO);
    doc.text(item.ca_no_momento ?? "-", MARGEM + 90, y);
    doc.text(String(item.quantidade), MARGEM + 115, y);
    doc.text(MOTIVOS_ENTREGA.find((m) => m.valor === item.motivo)?.label ?? item.motivo, MARGEM + 135, y);
    y += 7;
  }

  y += 3;
  doc.setDrawColor(...COR_LINHA);
  doc.line(MARGEM, y, MARGEM + LARGURA_UTIL, y);
  y += 8;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...COR_TEXTO);
  doc.text("Treinamento sobre uso correto:", MARGEM, y);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(...COR_APOIO);
  doc.text(entrega.treinamento_realizado ? "Sim" : "Não registrado", MARGEM + 68, y);
  y += 10;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...COR_TEXTO);
  doc.text("Termo de responsabilidade", MARGEM, y);
  y += 5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.3);
  doc.setTextColor(...COR_APOIO);
  const linhasTermo = doc.splitTextToSize(entrega.termo_texto, LARGURA_UTIL) as string[];
  doc.text(linhasTermo, MARGEM, y, { lineHeightFactor: 1.4 });
  y += linhasTermo.length * 4 + 8;

  // Assinatura em destaque, maior, no alto do bloco — é o registro que mais
  // importa pra prova de entrega. A foto vem logo abaixo, bem menor, como
  // reforço secundário.
  const LARGURA_ASSINATURA = 85;
  const ALTURA_ASSINATURA = 30;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...COR_TEXTO);
  doc.text("Assinatura", MARGEM, y);
  y += 4;

  try {
    const assinaturaDataUrl = await paraDataUrl(entrega.assinatura_url);
    doc.addImage(assinaturaDataUrl, "PNG", MARGEM, y, LARGURA_ASSINATURA, ALTURA_ASSINATURA);
  } catch {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(8);
    doc.setTextColor(...COR_APOIO);
    doc.text("(não foi possível carregar a assinatura)", MARGEM, y + 5);
  }
  y += ALTURA_ASSINATURA + 3;

  doc.setDrawColor(...COR_LINHA);
  doc.line(MARGEM, y, MARGEM + 70, y);
  y += 4.5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...COR_APOIO);
  doc.text(entrega.colaborador_nome, MARGEM, y);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.text(`Entregue por ${entrega.entregue_por_nome} em ${formatarData(entrega.criado_em)}`, MARGEM + LARGURA_UTIL, y, { align: "right" });

  y += 11;

  const LARGURA_FOTO = 30;
  const ALTURA_FOTO = 23.5;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...COR_TEXTO);
  doc.text("Foto no momento da entrega", MARGEM, y);
  y += 4;

  try {
    const fotoDataUrl = await paraDataUrl(entrega.foto_identidade_url);
    doc.addImage(fotoDataUrl, "JPEG", MARGEM, y, LARGURA_FOTO, ALTURA_FOTO);
  } catch {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(8);
    doc.setTextColor(...COR_APOIO);
    doc.text("(sem foto)", MARGEM, y + 5);
  }
}

/** Ficha avulsa de UMA entrega — PDF próprio, usado no botão "Ficha" de cada linha do histórico. */
export async function gerarPdfFichaEpi(entrega: EpiEntrega): Promise<Blob> {
  const { jsPDF } = await import("jspdf");

  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait", compress: true });
  doc.setProperties({ title: `Ficha de EPI - ${entrega.colaborador_nome}` });

  cabecalho(doc, "Ficha de entrega de EPI");
  await desenharConteudoEntrega(doc, entrega, true);

  return doc.output("blob");
}

/** `ehAtual` = item ainda é o mais recente do seu tipo (não foi "aposentado"
 * por uma troca mais nova) — um item antigo já reposto não entra no índice
 * como vencido, senão o documento mostraria mais pendência do que existe de
 * verdade. */
function statusItemLabel(item: EpiEntrega["itens"][number], ehAtual: boolean): { label: string; cor: [number, number, number] } | null {
  if (item.cancelada_em) return null;
  if (!ehAtual) return null;
  if (!item.proxima_troca_em) return null;
  const dias = Math.ceil((new Date(item.proxima_troca_em).getTime() - Date.now()) / 86_400_000);
  if (dias < 0) return { label: `vencido há ${Math.abs(dias)}d`, cor: COR_ALERTA };
  return { label: "em dia", cor: COR_SUCESSO };
}

/**
 * PDF ÚNICO e consolidado com TODO o histórico do colaborador, do início até
 * hoje — pensado pra fiscalização: uma capa com os dados/resumo e, em
 * seguida, uma página por entrega, em ordem cronológica. Sem zip, sem
 * precisar abrir arquivo por arquivo.
 */
export async function gerarPdfConsolidadoColaborador(colaborador: Colaborador, entregas: EpiEntrega[]): Promise<Blob> {
  const { jsPDF } = await import("jspdf");

  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait", compress: true });
  doc.setProperties({ title: `Histórico de EPI - ${colaborador.nome}` });

  const emOrdem = [...entregas].sort((a, b) => new Date(a.criado_em).getTime() - new Date(b.criado_em).getTime());
  const totalPaginas = 1 + emOrdem.length;

  // ---------- Capa ----------
  cabecalho(doc, "Histórico completo de EPI");

  let y = 36;
  if (colaborador.foto_url) {
    try {
      const fotoDataUrl = await paraDataUrl(colaborador.foto_url);
      doc.addImage(fotoDataUrl, "JPEG", MARGEM, y, 28, 28);
    } catch {
      /* segue sem foto */
    }
  }

  const xTexto = MARGEM + 34;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(...COR_TEXTO);
  doc.text(colaborador.nome, xTexto, y + 9);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(...COR_APOIO);
  const linhaDados = [colaborador.matricula ? `Matrícula ${colaborador.matricula}` : null, colaborador.cargo, colaborador.setor].filter(Boolean).join(" · ");
  doc.text(linhaDados || "-", xTexto, y + 16);

  y += 38;
  doc.setDrawColor(...COR_LINHA);
  doc.line(MARGEM, y, MARGEM + LARGURA_UTIL, y);
  y += 10;

  // resumo — só o item mais recente de cada tipo conta (um já reposto não é mais "o que vale")
  const atuais = itensAtuais(emOrdem);
  const idsAtuais = new Set(atuais.map((i) => i.id));
  const vencidos = atuais.filter((i) => i.proxima_troca_em && new Date(i.proxima_troca_em).getTime() < Date.now());

  const resumo: [string, string][] = [
    ["Total de entregas", String(emOrdem.length)],
    ["Itens em mãos", String(somarQuantidade(atuais))],
    ["Itens vencidos", String(somarQuantidade(vencidos))],
    ["Documento gerado em", formatarData(new Date().toISOString())],
  ];
  for (const [label, valor] of resumo) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(...COR_TEXTO);
    doc.text(label, MARGEM, y);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...COR_APOIO);
    doc.text(valor, MARGEM + 60, y);
    y += 7;
  }

  y += 6;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(...COR_TEXTO);
  doc.text("Índice", MARGEM, y);
  y += 7;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  emOrdem.forEach((entrega, i) => {
    if (y > 275) {
      rodape(doc, doc.getNumberOfPages(), totalPaginas);
      doc.addPage();
      cabecalho(doc, "Histórico completo de EPI");
      y = 36;
    }
    const status = entrega.itens
      .filter((it) => !it.cancelada_em)
      .map((it) => statusItemLabel(it, idsAtuais.has(it.id)))
      .find((s) => s?.cor === COR_ALERTA);
    doc.setTextColor(...COR_APOIO);
    doc.text(`${formatarDataCurta(entrega.criado_em)}  ·  pág. ${i + 2}  ·  ${entrega.itens.map((it) => it.tipo_nome).join(", ")}`, MARGEM, y);
    if (status) {
      doc.setTextColor(...COR_ALERTA);
      doc.text(status.label, MARGEM + LARGURA_UTIL, y, { align: "right" });
    }
    y += 6;
  });

  rodape(doc, 1, totalPaginas);

  // ---------- Uma página por entrega ----------
  for (let i = 0; i < emOrdem.length; i++) {
    doc.addPage();
    cabecalho(doc, `Entrega ${i + 1} de ${emOrdem.length}`);
    await desenharConteudoEntrega(doc, emOrdem[i], false);
    rodape(doc, i + 2, totalPaginas);
  }

  return doc.output("blob");
}
