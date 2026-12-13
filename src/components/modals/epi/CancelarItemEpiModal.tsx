import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Loader2 } from "lucide-react";

type Props = {
  open: boolean;
  onClose: () => void;
  onConfirm: (motivo: string) => Promise<void>;
};

/** Mesmo padrão de CancelarOrdemServico.tsx — formulário de verdade em vez de
 * window.prompt (feio, não segue a identidade visual do sistema). */
export function CancelarItemEpiModal({ open, onClose, onConfirm }: Props) {
  const [motivo, setMotivo] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) {
      setMotivo("");
      setError("");
      setLoading(false);
    }
  }, [open]);

  function handleMotivoChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    setMotivo(e.target.value);
    if (error) setError("");
  }

  async function handleSubmit() {
    const motivoLimpo = motivo.trim();
    if (!motivoLimpo) {
      setError("O motivo do cancelamento é obrigatório.");
      return;
    }

    setError("");
    try {
      setLoading(true);
      await onConfirm(motivoLimpo);
      setMotivo("");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao cancelar o item");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && !loading && onClose()}>
      <DialogContent className="w-[95vw] overflow-hidden rounded-2xl p-0 sm:w-full sm:max-w-md">
        <DialogHeader className="px-4 pb-3 pt-5 text-left sm:px-6 sm:pt-6">
          <DialogTitle className="text-left text-lg font-semibold text-slate-800">Cancelar item de EPI</DialogTitle>
          <DialogDescription className="text-left text-sm text-slate-500">
            O item sai da contagem como válido, mas continua visível no histórico (nunca é apagado).
          </DialogDescription>
        </DialogHeader>

        <div className="px-4 pb-5 sm:px-6">
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-slate-700">
              Motivo do cancelamento <span className="text-red-400">*</span>
            </label>
            <textarea
              autoFocus
              value={motivo}
              onChange={handleMotivoChange}
              disabled={loading}
              placeholder="Ex.: registrado por engano, tamanho errado..."
              rows={4}
              className={`min-h-[100px] w-full resize-none rounded-xl border bg-white p-3 text-sm text-slate-700 shadow-sm outline-none transition-all hover:shadow-md focus:ring-2 disabled:opacity-60 ${
                error ? "border-red-400 focus:border-red-400 focus:ring-red-100" : "border-slate-200 focus:border-red-400 focus:ring-red-100"
              }`}
            />
            {error && <p className="text-xs text-red-500">{error}</p>}
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-100 px-4 py-4 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="rounded-md px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Voltar
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={loading}
            className="rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <Loader2 size={14} className="animate-spin" />
                Cancelando...
              </span>
            ) : (
              "Confirmar cancelamento"
            )}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
