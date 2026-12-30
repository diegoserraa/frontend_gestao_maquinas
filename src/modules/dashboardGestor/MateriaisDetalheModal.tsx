import { Package } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { MateriaisResumoConteudo } from "./MateriaisResumoConteudo";
import type { MateriaisGestor } from "./DashboardGestorTypes";

type Props = {
  aberto: boolean;
  onClose: () => void;
  materiais: MateriaisGestor | null;
};

export function MateriaisDetalheModal({ aberto, onClose, materiais }: Props) {
  return (
    <Dialog open={aberto} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="flex max-h-[85vh] w-[96vw] flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-4xl">
        <DialogHeader className="shrink-0 border-b px-4 pb-4 pt-5 text-left sm:px-6 sm:pt-6">
          <DialogTitle className="flex items-center gap-2 text-left text-lg font-semibold">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-100 text-violet-600">
              <Package size={16} />
            </span>
            Materiais Utilizados
          </DialogTitle>
          <DialogDescription className="text-left text-sm text-slate-500">
            Detalhamento de peças e insumos lançados nas O.S. no período selecionado
          </DialogDescription>
        </DialogHeader>

        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-slate-50/60 p-4 sm:p-6">
          {materiais && (
            <div className="flex min-h-0 flex-1 flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
              <MateriaisResumoConteudo materiais={materiais} maquinas={materiais.porMaquina} />
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default MateriaisDetalheModal;
