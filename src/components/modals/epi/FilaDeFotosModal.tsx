import { useEffect, useRef, useState } from "react";
import { Camera, Check, ChevronRight, Loader2, SkipForward, User } from "lucide-react";

import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { notify } from "@/lib/notify";
import { CapturaFotoIdentidade, type CapturaFotoIdentidadeHandle } from "@/components/epi/CapturaFotoIdentidade";
import { atualizarFotoColaborador } from "@/modules/epi/epiService";
import type { Colaborador } from "@/modules/epi/epiTypes";

async function dataUrlParaFile(dataUrl: string, nomeArquivo: string): Promise<File> {
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  return new File([blob], nomeArquivo, { type: blob.type });
}

type Props = {
  open: boolean;
  onClose: () => void;
  /** quem ainda não tem foto — a fila percorre essa lista, um de cada vez. */
  pendentes: Colaborador[];
  /** avisa o pai toda vez que uma foto é salva, já com o colaborador atualizado. */
  onFotoSalva?: (colaborador: Colaborador) => void;
};

/**
 * Fila rápida de fotos: mostra um colaborador sem foto por vez, com a câmera
 * já aberta — captura, salva e avança sozinho pro próximo. Pensada pra logo
 * depois de uma importação em lote (vários sem foto de uma vez), mas
 * funciona a qualquer momento.
 */
export function FilaDeFotosModal({ open, onClose, pendentes, onFotoSalva }: Props) {
  // Snapshot local da fila, tirado só quando o modal ABRE — de propósito não
  // deriva direto da prop `pendentes`: ela encolhe a cada foto salva (quem
  // acabou de tirar a foto sai do "sem foto" lá no componente pai), e usar
  // um índice numérico em cima de um array que encolhe pula gente (o próximo
  // da fila "sobe" de posição antes do índice avançar até ele).
  const [fila, setFila] = useState<Colaborador[]>([]);
  const [total, setTotal] = useState(0);
  const [salvando, setSalvando] = useState(false);
  const [salvas, setSalvas] = useState(0);
  const fotoRef = useRef<CapturaFotoIdentidadeHandle>(null);

  useEffect(() => {
    if (open) {
      setFila(pendentes);
      setTotal(pendentes.length);
      setSalvas(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const atual = fila[0];
  const acabou = fila.length === 0;

  function avancar() {
    setFila((f) => f.slice(1));
  }

  async function salvarEAvancar() {
    const dataUrl = fotoRef.current?.obterDataUrl();
    if (!dataUrl || !atual) {
      notify.error("Capture a foto antes de salvar");
      return;
    }

    setSalvando(true);
    try {
      const file = await dataUrlParaFile(dataUrl, `foto-${atual.id}.jpg`);
      const atualizado = await atualizarFotoColaborador(atual.id, file);
      onFotoSalva?.(atualizado);
      setSalvas((s) => s + 1);
      avancar();
    } catch (e) {
      notify.error(e instanceof Error ? e.message : "Erro ao salvar a foto");
    } finally {
      setSalvando(false);
    }
  }

  function fecharEReiniciar() {
    onClose();
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && fecharEReiniciar()}>
      <DialogContent className="flex max-h-[85vh] w-[95vw] flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:w-full sm:max-w-md">
        <DialogHeader className="shrink-0 border-b bg-gradient-to-b from-slate-50/80 to-white px-4 pb-4 pt-5 text-left sm:px-6 sm:pt-6">
          <div className="flex items-center gap-3 pr-8">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-sm shadow-blue-200">
              <Camera size={20} />
            </span>
            <div className="min-w-0">
              <DialogTitle className="text-left text-lg font-semibold">Fotos pendentes</DialogTitle>
              <DialogDescription className="text-left text-xs text-slate-500 sm:text-sm">
                {acabou ? "Tudo em dia" : `${total - fila.length + 1} de ${total}`}
              </DialogDescription>
            </div>
          </div>
          {!acabou && (
            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 transition-all duration-300"
                style={{ width: `${((total - fila.length) / total) * 100}%` }}
              />
            </div>
          )}
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-slate-50/40 px-4 py-5 sm:px-6">
          {acabou ? (
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-8 text-center">
              <span className="flex size-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                <Check size={24} />
              </span>
              <p className="font-semibold text-emerald-800">
                {salvas > 0 ? `${salvas} foto(s) salva(s).` : "Nenhuma foto pendente."}
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                  <User size={18} />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-800">{atual.nome}</p>
                  <p className="truncate text-xs text-slate-500">
                    {[atual.matricula, atual.cargo, atual.setor].filter(Boolean).join(" · ") || "-"}
                  </p>
                </div>
              </div>

              <CapturaFotoIdentidade key={atual.id} ref={fotoRef} />
            </>
          )}
        </div>

        <DialogFooter className="shrink-0 flex flex-col-reverse gap-2 border-t bg-white px-4 py-3 sm:flex-row sm:justify-end sm:px-6">
          {acabou ? (
            <button
              type="button"
              onClick={fecharEReiniciar}
              className="h-10 w-full rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 text-sm font-semibold text-white shadow-sm sm:h-9 sm:w-auto sm:px-4"
            >
              Fechar
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={avancar}
                disabled={salvando}
                className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-600 hover:border-slate-300 sm:h-9 sm:w-auto sm:px-4"
              >
                <SkipForward size={14} /> Pular
              </button>
              <button
                type="button"
                onClick={salvarEAvancar}
                disabled={salvando}
                className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 text-sm font-semibold text-white shadow-sm disabled:opacity-60 sm:h-9 sm:w-auto sm:px-4"
              >
                {salvando ? <Loader2 size={14} className="animate-spin" /> : <ChevronRight size={14} />}
                Salvar e próximo
              </button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
