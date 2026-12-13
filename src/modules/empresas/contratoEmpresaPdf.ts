import logoWordmarkUrl from "@/assets/brand/mymaq-wordmark.png";

import { mascaraCnpj } from "./cnpj";
import { MODULOS_OPCIONAIS, rotuloDoPlano, type FormEmpresa } from "./empresaForm";

/** Só os campos que o PDF realmente usa — `EmpresaCompleta` e `FormEmpresa` (rascunho, ainda não salvo) cabem aqui. */
export type DadosContratoEmpresa = {
  nome: string;
  razao_social: string | null;
  cnpj: string | null;
  plano: string | null;
  valor_mensal: number | string | null;
  inicio_contrato: string | null;
  modulos: readonly string[];
};

/** Mesmos dados, só que a partir de um formulário ainda não salvo — pra gerar uma prévia antes de cadastrar a empresa. */
export function dadosContratoDoFormulario(form: FormEmpresa): DadosContratoEmpresa {
  return {
    nome: form.nome.trim() || "Empresa a definir",
    razao_social: form.razao_social.trim() || null,
    cnpj: form.sem_cnpj ? null : form.cnpj.trim() || null,
    plano: form.plano || null,
    valor_mensal: form.valor_mensal.trim() || null,
    inicio_contrato: form.inicio_contrato || null,
    modulos: form.modulos,
  };
}

/**
 * Contrato em PDF gerado a partir dos dados cadastrais da empresa — mesma
 * técnica e linguagem visual dos outros PDFs do sistema (jsPDF puro, nunca
 * html2canvas; ver epiEstoqueRelatorioPdf.ts/inspecaoFichaPdf.ts).
 *
 * As cláusulas abaixo são um modelo genérico, não uma peça jurídica revisada
 * por advogado — só a estrutura e os dados (módulos/valor/vigência) importam
 * ficar corretos e dinâmicos; o texto das cláusulas vale uma revisão jurídica
 * antes de usar com cliente de verdade.
 */

const COR_TEXTO: [number, number, number] = [15, 23, 42];
const COR_APOIO: [number, number, number] = [100, 116, 139];
const COR_BORDA: [number, number, number] = [148, 163, 184];
const COR_FUNDO_CLARO: [number, number, number] = [248, 250, 252];

const MARGEM = 16;
const LARGURA_UTIL = 210 - MARGEM * 2;
const RODAPE_Y = 289;
const LIMITE_Y = 272;

type Doc = import("jspdf").jsPDF;
type Logo = { dataUrl: string; largura: number; altura: number };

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

function formatarData(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "-" : d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function formatarDataHora(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? "-"
    : d.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function cabecalho(doc: Doc, logo: Logo): void {
  doc.addImage(logo.dataUrl, "PNG", MARGEM, 10, logo.largura, logo.altura);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...COR_APOIO);
  doc.text(`Gerado em ${formatarDataHora(new Date().toISOString())}`, MARGEM + LARGURA_UTIL, 18, { align: "right" });

  doc.setDrawColor(...COR_BORDA);
  doc.setLineWidth(0.3);
  doc.line(MARGEM, 23, MARGEM + LARGURA_UTIL, 23);
}

function rodape(doc: Doc): void {
  const totalPaginas = doc.getNumberOfPages();
  for (let p = 1; p <= totalPaginas; p++) {
    doc.setPage(p);
    doc.setFont("helvetica", "italic");
    doc.setFontSize(7);
    doc.setTextColor(...COR_APOIO);
    doc.text("Modelo gerado automaticamente - recomenda-se revisão juridica antes do uso.", MARGEM, RODAPE_Y);
    doc.setFont("helvetica", "normal");
    doc.text(`Página ${p} de ${totalPaginas}`, MARGEM + LARGURA_UTIL, RODAPE_Y, { align: "right" });
  }
}

type CampoGrade = { label: string; valor: string };

function celula(doc: Doc, x: number, y: number, largura: number, label: string, valor: string): void {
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

function paragrafo(doc: Doc, y: number, titulo: string, texto: string): number {
  if (y > LIMITE_Y - 20) {
    doc.addPage();
    y = 20;
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(...COR_TEXTO);
  doc.text(titulo, MARGEM, y);
  y += 5;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...COR_APOIO);
  const linhas = doc.splitTextToSize(texto, LARGURA_UTIL) as string[];
  doc.text(linhas, MARGEM, y, { lineHeightFactor: 1.4 });
  return y + linhas.length * 4.2 + 6;
}

function linhaDeAssinatura(doc: Doc, y: number, rotuloEsquerda: string, rotuloDireita: string): void {
  const largura = (LARGURA_UTIL - 10) / 2;

  const desenhar = (x: number, rotulo: string) => {
    doc.setDrawColor(...COR_BORDA);
    doc.setLineWidth(0.3);
    doc.line(x, y, x + largura, y);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...COR_APOIO);
    doc.text(rotulo, x, y + 5);
    doc.text("Data: ____/____/______", x, y + 11);
  };

  desenhar(MARGEM, rotuloEsquerda);
  desenhar(MARGEM + largura + 10, rotuloDireita);
}

export async function gerarContratoEmpresaPdf(empresa: DadosContratoEmpresa): Promise<Blob> {
  const [{ jsPDF }, logo] = await Promise.all([import("jspdf"), carregarLogo()]);
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait", compress: true });
  doc.setProperties({ title: `Contrato - ${empresa.nome}` });

  cabecalho(doc, logo);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...COR_APOIO);
  doc.text("CONTRATO DE PRESTAÇÃO DE SERVIÇOS", MARGEM, 32);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(19);
  doc.setTextColor(...COR_TEXTO);
  doc.text(empresa.nome, MARGEM, 41);

  const modulosContratados = MODULOS_OPCIONAIS.filter((m) => empresa.modulos.includes(m.valor)).map((m) => m.rotulo);
  const modulosTexto = modulosContratados.length > 0 ? modulosContratados.join(", ") : "Nenhum módulo contratado";
  const valorFormatado =
    empresa.valor_mensal != null
      ? Number(empresa.valor_mensal).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
      : "A combinar";

  let y = 48;
  y = grade(doc, y, [
    [
      { label: "Razão social", valor: empresa.razao_social || empresa.nome },
      { label: "CNPJ", valor: empresa.cnpj ? mascaraCnpj(empresa.cnpj) : "Cliente sem CNPJ" },
    ],
    [
      { label: "Plano", valor: rotuloDoPlano(empresa.plano) },
      { label: "Valor mensal", valor: valorFormatado },
    ],
    [
      { label: "Início de vigência", valor: empresa.inicio_contrato ? formatarData(empresa.inicio_contrato) : "A definir" },
      { label: "Módulos contratados", valor: modulosTexto },
    ],
  ]);

  y += 8;

  y = paragrafo(
    doc,
    y,
    "1. OBJETO",
    `Este contrato tem por objeto a prestação, pela CONTRATADA, de acesso ao sistema de gestão de manutenção e ` +
      `monitoramento MyMaq360, incluindo os seguintes módulos: ${modulosTexto}. O acesso é concedido ` +
      `exclusivamente à CONTRATANTE, identificada acima, para uso em sua própria operação.`
  );

  y = paragrafo(
    doc,
    y,
    "2. VALOR E FORMA DE PAGAMENTO",
    `Pela prestação dos serviços descritos neste contrato, a CONTRATANTE pagará à CONTRATADA o valor mensal de ` +
      `${valorFormatado}, com vencimento e forma de pagamento a serem combinados entre as partes.`
  );

  y = paragrafo(
    doc,
    y,
    "3. VIGÊNCIA",
    `O contrato entra em vigor na data de início informada acima e permanece válido por prazo indeterminado, ` +
      `podendo ser rescindido por qualquer das partes mediante aviso prévio por escrito.`
  );

  y = paragrafo(
    doc,
    y,
    "4. CONFIDENCIALIDADE",
    `As partes se comprometem a manter sigilo sobre os dados operacionais, comerciais e técnicos trocados em ` +
      `razão deste contrato, não os divulgando a terceiros sem autorização prévia.`
  );

  y = paragrafo(
    doc,
    y,
    "5. RESCISÃO",
    `O não pagamento ou o descumprimento de qualquer cláusula deste contrato autoriza a parte prejudicada a ` +
      `rescindi-lo, sem prejuízo das demais medidas cabíveis.`
  );

  y += 10;
  if (y > LIMITE_Y - 20) {
    doc.addPage();
    y = 30;
  }
  linhaDeAssinatura(doc, y, `CONTRATANTE: ${empresa.nome}`, "CONTRATADA: MyMaq360");

  rodape(doc);

  return doc.output("blob");
}
