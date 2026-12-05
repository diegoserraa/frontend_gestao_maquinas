import { parseCsv } from "./csvParse";

/**
 * Lê .csv (parser próprio, sem dependência) ou .xlsx/.xls (biblioteca
 * oficial da SheetJS, instalada a partir do pacote deles mesmos — a versão
 * do registro público do npm tem vulnerabilidade sem correção). Devolve
 * sempre a mesma forma: linha 0 = cabeçalho, resto = dados, como texto.
 */
export async function parseSpreadsheet(file: File): Promise<string[][]> {
  const nome = file.name.toLowerCase();

  if (nome.endsWith(".csv")) {
    return parseCsv(await file.text());
  }

  const XLSX = await import("xlsx");
  const buffer = await file.arrayBuffer();
  const pasta = XLSX.read(buffer, { type: "array" });
  const primeiraAba = pasta.Sheets[pasta.SheetNames[0]];

  const linhas = XLSX.utils.sheet_to_json<string[]>(primeiraAba, { header: 1, raw: false, defval: "" });
  return linhas
    .map((linha) => linha.map((v) => (v == null ? "" : String(v).trim())))
    .filter((linha) => linha.some((v) => v !== ""));
}
