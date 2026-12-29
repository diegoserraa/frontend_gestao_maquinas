import { useCallback, useEffect, useState } from "react";
import { Boxes } from "lucide-react";

import { listarMateriais, type OsMaterial } from "@/modules/ordemServico/osMaterialService";

type Props = {
  osId: number;
};

function formatarMoeda(valor: number): string {
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

/** Só histórico/leitura — a edição (ler recibo com I.A., adicionar manual)
 * acontece no modal de "Finalizar Ordem de Serviço", não aqui. */
export function OSMateriais({ osId }: Props) {
  const [materiais, setMateriais] = useState<OsMaterial[]>([]);
  const [carregando, setCarregando] = useState(true);

  const carregar = useCallback(async () => {
    setCarregando(true);
    try {
      setMateriais(await listarMateriais(osId));
    } catch {
      // silencioso — é só um histórico complementar, não trava a tela
    } finally {
      setCarregando(false);
    }
  }, [osId]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  if (carregando || materiais.length === 0) return null;

  const total = materiais.reduce((acc, m) => acc + Number(m.valor_total), 0);

  return (
    <div className="bg-white p-5 sm:p-6">
      <div className="flex items-center gap-2 mb-4">
        <Boxes size={17} className="text-slate-400" />
        <h2 className="font-semibold text-slate-800 text-sm">Materiais utilizados</h2>
      </div>

      <div className="space-y-2">
        {materiais.map((m) => (
          <div key={m.id} className="rounded-xl border border-slate-200 px-3.5 py-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5">
              <div className="min-w-0">
                <div className="flex items-center flex-wrap gap-2">
                  <span className="font-medium text-slate-700 text-sm">{m.descricao}</span>
                  {m.categoria && (
                    <span
                      title='Categoria genérica da peça — agrupa relatórios mesmo com nomes diferentes de loja'
                      className="inline-block rounded-full bg-violet-100 text-violet-600 px-2 py-0.5 text-[10px] font-semibold"
                    >
                      {m.categoria}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  {m.quantidade}x {formatarMoeda(Number(m.valor_unitario))}
                </p>
              </div>
              <span className="text-sm font-semibold text-slate-700 shrink-0">
                {formatarMoeda(Number(m.valor_total))}
              </span>
            </div>
          </div>
        ))}
        <div className="text-right text-xs font-semibold text-slate-700 pt-1">Total: {formatarMoeda(total)}</div>
      </div>
    </div>
  );
}
