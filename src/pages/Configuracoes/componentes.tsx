import { useEffect, useState } from "react";
import { ChevronDown, Wrench } from "lucide-react";

import { cn } from "@/lib/utils";
import { notify } from "@/lib/notify";
import { Input } from "@/components/ui/input";

/** Peças de UI reaproveitadas entre as abas de Configurações (Manutenção,
 * Monitoramento, ...) — um card por config isolada, um card expansível pra
 * configs relacionadas, e um input numérico com validação de intervalo. */

export function CardConfiguracao({
  icone: Icone,
  titulo,
  descricao,
  children,
}: {
  icone: typeof Wrench;
  titulo: string;
  descricao: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
          <Icone size={18} />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-800">{titulo}</p>
          <p className="text-xs text-slate-500">{descricao}</p>
        </div>
      </div>
      <div className="shrink-0 sm:pl-3">{children}</div>
    </div>
  );
}

/** Card com várias linhas de config relacionadas — evita repetir o mesmo
 * card inteiro (ícone + borda) pra configs que só fazem sentido juntas.
 * Expansível porque juntas elas ficam compridas — colapsado, só o resumo fica à vista. */
export function CardGrupoConfiguracao({
  icone: Icone,
  titulo,
  descricao,
  children,
}: {
  icone: typeof Wrench;
  titulo: string;
  descricao: string;
  children: React.ReactNode;
}) {
  const [aberto, setAberto] = useState(true);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <button type="button" onClick={() => setAberto((a) => !a)} className="flex w-full items-start gap-3 text-left">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
          <Icone size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-slate-800">{titulo}</p>
          <p className="text-xs text-slate-500">{descricao}</p>
        </div>
        <ChevronDown size={18} className={cn("mt-1 shrink-0 text-slate-400 transition-transform", aberto && "rotate-180")} />
      </button>
      {aberto && <div className="mt-3 divide-y divide-slate-100 border-t border-slate-100">{children}</div>}
    </div>
  );
}

export function LinhaConfiguracao({
  titulo,
  descricao,
  children,
}: {
  titulo: string;
  descricao: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="text-sm font-medium text-slate-700">{titulo}</p>
        <p className="text-xs text-slate-500">{descricao}</p>
      </div>
      <div className="shrink-0 sm:pl-3">{children}</div>
    </div>
  );
}

/** Input numérico com validação de intervalo no blur — reaproveitado por
 * toda config do tipo "numero" do catálogo. */
export function CampoNumero({
  valor,
  min,
  max,
  disabled,
  ocupado,
  onSalvar,
  className,
}: {
  valor: string;
  min: number;
  max: number;
  disabled: boolean;
  ocupado: boolean;
  onSalvar: (valor: string) => void;
  className?: string;
}) {
  const [texto, setTexto] = useState(valor);

  useEffect(() => setTexto(valor), [valor]);

  function confirmar() {
    const n = Number(texto);
    if (!Number.isInteger(n) || n < min || n > max) {
      notify.error(`Informe um número inteiro entre ${min} e ${max}`);
      setTexto(valor);
      return;
    }
    if (String(n) !== valor) onSalvar(String(n));
  }

  return (
    <Input
      type="number"
      min={min}
      max={max}
      value={texto}
      onChange={(e) => setTexto(e.target.value)}
      onBlur={confirmar}
      disabled={disabled || ocupado}
      className={cn("h-9 w-20 bg-white text-center", ocupado && "opacity-60", className)}
    />
  );
}
