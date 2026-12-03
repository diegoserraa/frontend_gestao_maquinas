import { useMemo, useRef, useState } from "react";
import { Camera, Check, FileSpreadsheet, Loader2, Upload } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { notify } from "@/lib/notify";
import { parseSpreadsheet } from "@/lib/spreadsheetParse";
import { importarColaboradores } from "@/modules/epi/epiService";
import type { ColaboradorImportacaoItem, ResultadoImportacao } from "@/modules/epi/epiTypes";

type CampoDestino = "nome" | "matricula" | "cargo" | "setor" | "data_admissao";
const NENHUM = "__nenhum__";

const CAMPOS: { chave: CampoDestino; rotulo: string; obrigatorio: boolean; sinonimos: string[] }[] = [
  { chave: "nome", rotulo: "Nome", obrigatorio: true, sinonimos: ["nome", "funcionario", "funcionário", "colaborador", "employee", "name"] },
  { chave: "matricula", rotulo: "Matrícula", obrigatorio: false, sinonimos: ["matricula", "matrícula", "registro", "codigo", "código", "id", "chapa"] },
  { chave: "cargo", rotulo: "Cargo", obrigatorio: false, sinonimos: ["cargo", "funcao", "função", "role", "position"] },
  { chave: "setor", rotulo: "Setor", obrigatorio: false, sinonimos: ["setor", "departamento", "department", "area", "área"] },
  { chave: "data_admissao", rotulo: "Data de admissão", obrigatorio: false, sinonimos: ["admissao", "admissão", "data_admissao", "data de admissao", "data de admissão", "hire date", "admitido em"] },
];

// Remove acento/maiúscula e troca "_"/"-" por espaço, pra "Data_Admissao",
// "data-admissao" e "Data Admissão" caírem na mesma forma comparável.
function normalizar(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Cabeçalho real de planilha raramente bate exato com o sinônimo (ex.: "Nome
 * Completo" em vez de "nome", "Data Admissão" sem o "de"). Por isso o match é
 * por CONTÉM (nos dois sentidos), não igualdade — mais tolerante a variação. */
function adivinharMapeamento(cabecalho: string[]): Record<CampoDestino, number | null> {
  const normalizados = cabecalho.map(normalizar);
  const mapa = {} as Record<CampoDestino, number | null>;
  for (const campo of CAMPOS) {
    const sinonimosNormalizados = campo.sinonimos.map(normalizar);
    const indice = normalizados.findIndex((h) => sinonimosNormalizados.some((s) => h.includes(s) || s.includes(h)));
    mapa[campo.chave] = indice;
  }
  return mapa;
}

/** Converte datas comuns de planilha (31/12/2026, 2026-12-31) pra YYYY-MM-DD. */
function normalizarData(valor: string): string | undefined {
  const v = valor.trim();
  if (!v) return undefined;
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  const match = v.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (match) {
    const [, d, m, a] = match;
    return `${a}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  }
  return undefined;
}

type Props = {
  open: boolean;
  onClose: () => void;
  onImportado: () => void;
  /** atalho pra já abrir a fila de fotos pendentes assim que a importação termina */
  onAbrirFilaFotos?: () => void;
};

export function ImportarColaboradoresModal({ open, onClose, onImportado, onAbrirFilaFotos }: Props) {
  const [passo, setPasso] = useState<0 | 1 | 2>(0);
  const [nomeArquivo, setNomeArquivo] = useState("");
  const [cabecalho, setCabecalho] = useState<string[]>([]);
  const [linhas, setLinhas] = useState<string[][]>([]);
  const [mapeamento, setMapeamento] = useState<Record<CampoDestino, number | null>>({
    nome: null,
    matricula: null,
    cargo: null,
    setor: null,
    data_admissao: null,
  });
  const [enviando, setEnviando] = useState(false);
  const [resultado, setResultado] = useState<ResultadoImportacao | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  function reiniciar() {
    setPasso(0);
    setNomeArquivo("");
    setCabecalho([]);
    setLinhas([]);
    setResultado(null);
  }

  async function selecionarArquivo(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    try {
      const tabela = await parseSpreadsheet(file);
      if (tabela.length < 2) {
        notify.error("A planilha precisa ter um cabeçalho e pelo menos uma linha de dados");
        return;
      }
      const [cab, ...resto] = tabela;
      setNomeArquivo(file.name);
      setCabecalho(cab);
      setLinhas(resto);
      setMapeamento(adivinharMapeamento(cab));
      setPasso(1);
    } catch {
      notify.error("Não foi possível ler o arquivo. Confira se é uma planilha .xlsx ou .csv válida");
    }
  }

  const itensMapeados = useMemo<ColaboradorImportacaoItem[]>(() => {
    return linhas.map((linha) => {
      const pegar = (campo: CampoDestino) => {
        const indice = mapeamento[campo];
        return indice != null && indice >= 0 ? (linha[indice] ?? "").trim() : "";
      };
      return {
        nome: pegar("nome"),
        matricula: pegar("matricula") || undefined,
        cargo: pegar("cargo") || undefined,
        setor: pegar("setor") || undefined,
        data_admissao: normalizarData(pegar("data_admissao")),
      };
    });
  }, [linhas, mapeamento]);

  const semNome = itensMapeados.filter((i) => !i.nome).length;
  const mapeamentoValido = mapeamento.nome != null && mapeamento.nome >= 0;

  async function confirmar() {
    setEnviando(true);
    try {
      const res = await importarColaboradores(itensMapeados);
      setResultado(res);
      setPasso(2);
      onImportado();
    } catch (e) {
      notify.error(e instanceof Error ? e.message : "Erro ao importar");
    } finally {
      setEnviando(false);
    }
  }

  function fechar() {
    onClose();
    setTimeout(reiniciar, 200);
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && fechar()}>
      <DialogContent className="flex max-h-[85vh] w-[95vw] flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:w-full sm:max-w-2xl">
        <DialogHeader className="shrink-0 border-b bg-gradient-to-b from-slate-50/80 to-white px-4 pb-4 pt-5 text-left sm:px-6 sm:pt-6">
          <div className="flex items-center gap-3 pr-8">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-sm shadow-blue-200">
              <FileSpreadsheet size={20} />
            </span>
            <div className="min-w-0">
              <DialogTitle className="text-left text-lg font-semibold">Importar funcionários</DialogTitle>
              <DialogDescription className="text-left text-xs text-slate-500 sm:text-sm">
                {passo === 0 && "Planilha .xlsx ou .csv com uma linha por funcionário."}
                {passo === 1 && `${nomeArquivo} · ${linhas.length} linha(s)`}
                {passo === 2 && "Importação concluída"}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto bg-slate-50/40 px-4 py-5 sm:px-6">
          {passo === 0 && (
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="flex w-full flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 bg-white py-12 text-slate-500 hover:border-blue-300 hover:text-blue-600"
              >
                <Upload size={28} />
                <span className="text-sm font-medium">Clique para escolher a planilha (.xlsx ou .csv)</span>
              </button>
              <input
                ref={inputRef}
                type="file"
                accept=".csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                onChange={selecionarArquivo}
                className="hidden"
              />
            </div>
          )}

          {passo === 1 && (
            <div className="space-y-5">
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  De-para: qual coluna do arquivo é cada campo
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {CAMPOS.map((campo) => (
                    <div key={campo.chave} className="space-y-1">
                      <label className="text-xs font-medium text-slate-600">
                        {campo.rotulo}
                        {campo.obrigatorio && <span className="text-red-500"> *</span>}
                      </label>
                      <Select
                        value={mapeamento[campo.chave] != null && mapeamento[campo.chave]! >= 0 ? String(mapeamento[campo.chave]) : NENHUM}
                        onValueChange={(v) => setMapeamento((m) => ({ ...m, [campo.chave]: v === NENHUM ? null : Number(v) }))}
                      >
                        <SelectTrigger className="h-9 bg-white text-sm">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={NENHUM}>Não importar</SelectItem>
                          {cabecalho.map((h, i) => (
                            <SelectItem key={i} value={String(i)}>
                              {h || `Coluna ${i + 1}`}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Prévia ({linhas.length} linha{linhas.length === 1 ? "" : "s"} no arquivo)
                </p>
                <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                        {CAMPOS.map((c) => (
                          <th key={c.chave} className="whitespace-nowrap px-3 py-2 font-semibold">
                            {c.rotulo}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {itensMapeados.slice(0, 5).map((item, i) => (
                        <tr key={i} className="border-b border-slate-100 last:border-0">
                          <td className="whitespace-nowrap px-3 py-1.5">{item.nome || <span className="text-red-400">(sem nome)</span>}</td>
                          <td className="whitespace-nowrap px-3 py-1.5 text-slate-500">{item.matricula || "-"}</td>
                          <td className="whitespace-nowrap px-3 py-1.5 text-slate-500">{item.cargo || "-"}</td>
                          <td className="whitespace-nowrap px-3 py-1.5 text-slate-500">{item.setor || "-"}</td>
                          <td className="whitespace-nowrap px-3 py-1.5 text-slate-500">{item.data_admissao || "-"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {linhas.length > 5 && <p className="mt-1 text-[11px] text-slate-400">E mais {linhas.length - 5} linha(s)...</p>}
              </div>

              <div className="space-y-1.5 rounded-xl border border-blue-200 bg-blue-50/60 p-3 text-xs text-blue-800">
                <p>
                  Essa importação só <b>cria</b> gente nova — quem já tem a mesma <b>matrícula</b> e está <b>ativo</b> é pulado e só contado,
                  nunca alterado. Matrícula nova, sem matrícula ou de alguém <b>inativo</b> (número pode ter sido reaproveitado) vira
                  colaborador novo. Pra mudar um dado de quem já existe, edite pelo cadastro manual.
                </p>
                {semNome > 0 && <p className="text-amber-700">{semNome} linha(s) sem nome serão ignoradas.</p>}
                {!mapeamentoValido && <p className="font-semibold text-red-600">Selecione qual coluna é o Nome antes de continuar.</p>}
              </div>
            </div>
          )}

          {passo === 2 && resultado && (
            <div className="flex flex-col items-center gap-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-8 text-center">
              <span className="flex size-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                <Check size={24} />
              </span>
              <p className="font-semibold text-emerald-800">Importação concluída.</p>
              <div className="grid grid-cols-3 gap-4 text-sm">
                <div>
                  <p className="text-2xl font-bold text-slate-900">{resultado.criados}</p>
                  <p className="text-xs text-slate-500">novos</p>
                </div>
                <div>
                  <p className="text-2xl font-bold text-slate-900">{resultado.jaExistentes}</p>
                  <p className="text-xs text-slate-500">já existentes</p>
                </div>
                <div>
                  <p className="text-2xl font-bold text-slate-900">{resultado.ignorados}</p>
                  <p className="text-xs text-slate-500">ignorados</p>
                </div>
              </div>
              {resultado.jaExistentes > 0 && (
                <p className="text-xs text-slate-500">
                  Quem já existia não foi alterado — pra mudar um dado de alguém já cadastrado, edite pelo cadastro manual.
                </p>
              )}
              {onAbrirFilaFotos && resultado.criados > 0 && (
                <p className="text-xs text-emerald-700">
                  O Excel não traz foto junto — use "Tirar fotos agora" pra completar o cadastro rapidinho.
                </p>
              )}
            </div>
          )}
        </div>

        <DialogFooter className="shrink-0 flex flex-col-reverse gap-2 border-t bg-white px-4 py-3 sm:flex-row sm:justify-end sm:px-6">
          {passo === 2 ? (
            <>
              <Button type="button" variant="outline" onClick={fechar} className="h-10 w-full sm:h-9 sm:w-auto">
                Concluir
              </Button>
              {onAbrirFilaFotos && (resultado?.criados ?? 0) > 0 && (
                <Button
                  type="button"
                  onClick={() => {
                    onAbrirFilaFotos();
                    reiniciar();
                  }}
                  className="h-10 w-full gap-1.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white sm:h-9 sm:w-auto"
                >
                  <Camera size={14} /> Tirar fotos agora
                </Button>
              )}
            </>
          ) : (
            <>
              <Button type="button" variant="outline" onClick={fechar} className="h-10 w-full sm:h-9 sm:w-auto">
                Cancelar
              </Button>
              {passo === 1 && (
                <Button
                  type="button"
                  onClick={confirmar}
                  disabled={enviando || !mapeamentoValido}
                  className="h-10 w-full gap-1.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white sm:h-9 sm:w-auto"
                >
                  {enviando ? <Loader2 size={14} className="animate-spin" /> : null}
                  Importar {linhas.length} linha{linhas.length === 1 ? "" : "s"}
                </Button>
              )}
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
