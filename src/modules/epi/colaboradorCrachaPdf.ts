import {
  calcularGrade,
  limitarLinhas,
  paraNomeDeArquivo,
  posicaoDaEtiqueta,
  totalDeFolhas,
  type Medidas,
} from "@/modules/machine/etiquetasLogica";
import type { CrachasResposta, EpiCracha } from "./epiTypes";

export { calcularGrade, totalDeFolhas };

/** Formato vertical de carteirinha de identidade (não a etiqueta retangular
 * usada em máquina) — cabe foto + nome + cargo/matrícula + QR. */
export const CRACHA_PADRAO: Medidas = { largura: 54, altura: 86 };

const NAVY = [22, 36, 74] as const; // #16244A
const GREEN = [16, 163, 127] as const; // #10A37F
const SLATE = [71, 85, 105] as const; // slate-600
const SLATE_LIGHT = [148, 163, 184] as const; // slate-400
const BORDER = [226, 232, 240] as const; // slate-200

/** Busca uma imagem (ex.: foto de perfil no Storage) e devolve como data URL
 * — jsPDF/canvas só desenham imagem já carregada, não uma URL remota direto. */
async function carregarImagemComoDataUrl(url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const leitor = new FileReader();
      leitor.onload = () => resolve(typeof leitor.result === "string" ? leitor.result : null);
      leitor.onerror = () => resolve(null);
      leitor.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

/** Carteirinha de identidade: foto no topo, nome, cargo/setor, matrícula e
 * QR embaixo — layout vertical, pensado pra se parecer com um crachá de
 * verdade, não uma etiqueta de equipamento. */
function desenharCracha(doc: import("jspdf").jsPDF, c: EpiCracha, fotoDataUrl: string | null, x: number, y: number, m: Medidas) {
  const centroX = x + m.largura / 2;

  // filete verde no topo (identidade visual do sistema)
  doc.setFillColor(...GREEN);
  doc.rect(x, y, m.largura, 2.2, "F");

  // foto (ou círculo vazio com ícone de "pessoa" desenhado à mão, se não tiver foto)
  const fotoLado = 22;
  const fotoY = y + 6;
  if (fotoDataUrl) {
    try {
      doc.addImage(fotoDataUrl, "JPEG", centroX - fotoLado / 2, fotoY, fotoLado, fotoLado, undefined, "FAST");
    } catch {
      /* foto corrompida/formato não suportado: segue sem foto */
    }
  } else {
    doc.setFillColor(241, 245, 249); // slate-100
    doc.circle(centroX, fotoY + fotoLado / 2, fotoLado / 2, "F");
    doc.setDrawColor(...SLATE_LIGHT);
    doc.setLineWidth(0.6);
    doc.circle(centroX, fotoY + fotoLado / 2 - 2, fotoLado / 5, "S"); // "cabeça"
    doc.line(centroX - fotoLado / 4, fotoY + fotoLado - 3, centroX + fotoLado / 4, fotoY + fotoLado - 3); // "ombros" (linha simples)
  }

  let cursorY = fotoY + fotoLado + 6;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(...NAVY);
  const nome = limitarLinhas(doc.splitTextToSize(c.nome, m.largura - 8) as string[], 2);
  doc.text(nome, centroX, cursorY, { align: "center", lineHeightFactor: 1.15 });
  cursorY += nome.length * 4 + 2;

  const cargoSetor = [c.cargo, c.setor].filter(Boolean).join(" · ");
  if (cargoSetor) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(...SLATE);
    doc.text(limitarLinhas(doc.splitTextToSize(cargoSetor, m.largura - 8) as string[], 1), centroX, cursorY, { align: "center" });
    cursorY += 4;
  }

  if (c.matricula) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.5);
    doc.setTextColor(...SLATE_LIGHT);
    doc.text(`Matrícula ${c.matricula}`, centroX, cursorY, { align: "center" });
  }

  // QR sempre encostado no rodapé do cartão, tamanho generoso pra escanear fácil
  const qrLado = Math.min(26, m.largura - 14);
  const qrY = y + m.altura - qrLado - 9;
  doc.addImage(c.qr, "PNG", centroX - qrLado / 2, qrY, qrLado, qrLado);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(5.3);
  doc.setTextColor(...SLATE_LIGHT);
  doc.text("Escaneie para registrar entrega de EPI", centroX, y + m.altura - 3.5, { align: "center" });

  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.15);
  doc.roundedRect(x, y, m.largura, m.altura, 2.5, 2.5, "S");
}

/** Monta o PDF dos crachás (folha A4, vários cartões por folha) e devolve o
 * arquivo. jsPDF só é carregado quando alguém exporta. */
export async function gerarPdfCrachas(dados: CrachasResposta, cracha: Medidas = CRACHA_PADRAO): Promise<Blob> {
  const { jsPDF } = await import("jspdf");

  const FOLHA_A4: Medidas = { largura: 210, altura: 297 };
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait", compress: true });
  doc.setProperties({ title: "Crachás de EPI" });

  // carrega todas as fotos ANTES de desenhar (addImage precisa da imagem já em mãos)
  const fotos = await Promise.all(dados.itens.map((item) => (item.foto_url ? carregarImagemComoDataUrl(item.foto_url) : Promise.resolve(null))));

  const grade = calcularGrade(cracha, FOLHA_A4);
  let folhaAtual = 0;

  dados.itens.forEach((item, indice) => {
    const p = posicaoDaEtiqueta(indice, grade, cracha);

    while (folhaAtual < p.folha) {
      doc.addPage();
      folhaAtual++;
    }

    desenharCracha(doc, item, fotos[indice], p.x, p.y, cracha);
  });

  return doc.output("blob");
}

export function nomeDoArquivoCracha(itens: { nome: string }[], setor: string | null = null): string {
  if (itens.length === 1) return `cracha-epi-${paraNomeDeArquivo(itens[0].nome)}.pdf`;

  const sufixo = setor ? `-${paraNomeDeArquivo(setor)}` : "";
  return `crachas-epi${sufixo}-${itens.length}-colaboradores.pdf`;
}

/**
 * Carteirinha digital de UM colaborador, como imagem PNG — pensada pra ele
 * salvar na galeria do próprio celular (não só imprimir em papel). Desenhada
 * em canvas, em resolução boa o bastante pra ficar nítida numa tela de
 * celular (900×1400px, proporção parecida com um crachá vertical real).
 */
export async function gerarImagemCrachaIndividual(item: EpiCracha): Promise<Blob> {
  const LARGURA = 900;
  const ALTURA = 1400;

  const canvas = document.createElement("canvas");
  canvas.width = LARGURA;
  canvas.height = ALTURA;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas não suportado neste navegador");

  // fundo
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, LARGURA, ALTURA);

  // faixa superior navy com filete verde embaixo
  const faixaAltura = 90;
  ctx.fillStyle = "#16244A";
  ctx.fillRect(0, 0, LARGURA, faixaAltura);
  ctx.fillStyle = "#10A37F";
  ctx.fillRect(0, faixaAltura, LARGURA, 10);
  ctx.fillStyle = "#ffffff";
  ctx.font = "600 34px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Crachá de EPI", LARGURA / 2, faixaAltura / 2 + 12);

  // foto circular (ou avatar genérico desenhado)
  const fotoRaio = 200;
  const fotoCentroY = faixaAltura + 10 + fotoRaio + 60;
  const fotoDataUrl = item.foto_url ? await carregarImagemComoDataUrl(item.foto_url) : null;

  ctx.save();
  ctx.beginPath();
  ctx.arc(LARGURA / 2, fotoCentroY, fotoRaio, 0, Math.PI * 2);
  ctx.closePath();
  ctx.fillStyle = "#F1F5F9";
  ctx.fill();
  ctx.clip();

  if (fotoDataUrl) {
    const img = await new Promise<HTMLImageElement | null>((resolve) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => resolve(null);
      el.src = fotoDataUrl;
    });
    if (img) {
      // "cover": cobre o círculo inteiro sem distorcer, cortando o excesso
      const escala = Math.max((fotoRaio * 2) / img.width, (fotoRaio * 2) / img.height);
      const w = img.width * escala;
      const h = img.height * escala;
      ctx.drawImage(img, LARGURA / 2 - w / 2, fotoCentroY - h / 2, w, h);
    } else {
      desenharAvatarGenerico(ctx, LARGURA / 2, fotoCentroY, fotoRaio);
    }
  } else {
    desenharAvatarGenerico(ctx, LARGURA / 2, fotoCentroY, fotoRaio);
  }
  ctx.restore();

  ctx.beginPath();
  ctx.arc(LARGURA / 2, fotoCentroY, fotoRaio, 0, Math.PI * 2);
  ctx.lineWidth = 6;
  ctx.strokeStyle = "#E2E8F0";
  ctx.stroke();

  // nome
  let y = fotoCentroY + fotoRaio + 70;
  ctx.fillStyle = "#16244A";
  ctx.font = "700 48px system-ui, -apple-system, sans-serif";
  ctx.fillText(item.nome, LARGURA / 2, y);

  // cargo/setor
  const cargoSetor = [item.cargo, item.setor].filter(Boolean).join(" · ");
  if (cargoSetor) {
    y += 54;
    ctx.fillStyle = "#475569";
    ctx.font = "400 32px system-ui, -apple-system, sans-serif";
    ctx.fillText(cargoSetor, LARGURA / 2, y);
  }

  // matrícula
  if (item.matricula) {
    y += 42;
    ctx.fillStyle = "#94A3B8";
    ctx.font = "400 26px system-ui, -apple-system, sans-serif";
    ctx.fillText(`Matrícula ${item.matricula}`, LARGURA / 2, y);
  }

  // QR, grande e nítido, encostado no rodapé
  const qrImg = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Falha ao carregar o QR Code"));
    el.src = item.qr;
  });
  const qrLado = 380;
  const qrY = ALTURA - qrLado - 90;
  ctx.drawImage(qrImg, LARGURA / 2 - qrLado / 2, qrY, qrLado, qrLado);

  ctx.fillStyle = "#94A3B8";
  ctx.font = "400 24px system-ui, -apple-system, sans-serif";
  ctx.fillText("Escaneie para registrar entrega de EPI", LARGURA / 2, ALTURA - 30);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Falha ao gerar a imagem do crachá"))), "image/png");
  });
}

function desenharAvatarGenerico(ctx: CanvasRenderingContext2D, cx: number, cy: number, raio: number) {
  ctx.fillStyle = "#CBD5E1";
  // "cabeça"
  ctx.beginPath();
  ctx.arc(cx, cy - raio * 0.28, raio * 0.38, 0, Math.PI * 2);
  ctx.fill();
  // "ombros"
  ctx.beginPath();
  ctx.arc(cx, cy + raio * 1.1, raio * 0.75, Math.PI, 0);
  ctx.fill();
}
