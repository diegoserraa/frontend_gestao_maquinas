/**
 * Parser de CSV simples, sem dependência externa — de propósito: a lib mais
 * usada pra ler .xlsx (xlsx/SheetJS) só recebe correção de vulnerabilidade
 * (prototype pollution/ReDoS) pelo pacote oficial direto do site deles, fora
 * do npm registry, e instalar de uma URL externa exige aprovação explícita.
 * CSV cobre o caso de uso (Excel/Google Sheets exportam/abrem CSV sem
 * problema) sem precisar de nenhuma dependência nova.
 *
 * Detecta ";" (comum em CSV exportado por Excel em pt-BR) ou "," como
 * separador, lida com campo entre aspas (inclusive com separador/quebra de
 * linha dentro) e remove BOM do início do arquivo.
 */
export function parseCsv(texto: string): string[][] {
  const semBom = texto.replace(/^﻿/, "");
  const separador = detectarSeparador(semBom);

  const linhas: string[][] = [];
  let campo = "";
  let linhaAtual: string[] = [];
  let dentroDeAspas = false;

  for (let i = 0; i < semBom.length; i++) {
    const c = semBom[i];

    if (dentroDeAspas) {
      if (c === '"') {
        if (semBom[i + 1] === '"') {
          campo += '"';
          i++;
        } else {
          dentroDeAspas = false;
        }
      } else {
        campo += c;
      }
      continue;
    }

    if (c === '"') {
      dentroDeAspas = true;
    } else if (c === separador) {
      linhaAtual.push(campo);
      campo = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && semBom[i + 1] === "\n") i++;
      linhaAtual.push(campo);
      campo = "";
      if (linhaAtual.some((v) => v.trim() !== "")) linhas.push(linhaAtual);
      linhaAtual = [];
    } else {
      campo += c;
    }
  }
  // última linha, se o arquivo não terminar com quebra de linha
  linhaAtual.push(campo);
  if (linhaAtual.some((v) => v.trim() !== "")) linhas.push(linhaAtual);

  return linhas;
}

function detectarSeparador(texto: string): string {
  const primeiraLinha = texto.split(/\r?\n/, 1)[0] ?? "";
  const pontoVirgula = (primeiraLinha.match(/;/g) ?? []).length;
  const virgula = (primeiraLinha.match(/,/g) ?? []).length;
  return pontoVirgula > virgula ? ";" : ",";
}
