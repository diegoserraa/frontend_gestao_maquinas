import { baixarArquivo } from "@/lib/baixarArquivo";
import { gerarPdfConsolidadoColaborador } from "./epiFichaPdf";
import type { Colaborador, EpiEntrega } from "./epiTypes";

function paraNomeDeArquivo(texto: string): string {
  return (
    texto
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "colaborador"
  );
}

/**
 * Baixa TODO o histórico de EPI de um colaborador num único PDF — capa com
 * foto/dados/resumo + uma página por entrega, em ordem cronológica desde o
 * início. Pensado pra fiscalização: um arquivo só, sem precisar abrir ficha
 * por ficha nem descompactar nada.
 */
export async function baixarTudoDoColaborador(colaborador: Colaborador, entregas: EpiEntrega[]): Promise<void> {
  if (entregas.length === 0) {
    throw new Error("Esse colaborador ainda não tem nenhuma entrega registrada");
  }

  const pdf = await gerarPdfConsolidadoColaborador(colaborador, entregas);
  const nomeBase = `EPI-${paraNomeDeArquivo(colaborador.nome)}${colaborador.matricula ? `-matricula-${paraNomeDeArquivo(colaborador.matricula)}` : ""}`;
  baixarArquivo(pdf, `${nomeBase}.pdf`);
}
