import { useMemo, useState } from "react";
import { ArrowDownCircle, ArrowUpCircle, ChevronDown, History, Inbox } from "lucide-react";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { DataTableLoading } from "@/components/data/DataTableLoading";

import type { EstoqueEpiRelatorioItem } from "../relatorios/types";
import { agruparEstoqueEpiPorTipo } from "./agruparEstoqueEpi";

const EVENTO_STYLES: Record<EstoqueEpiRelatorioItem["evento"], { label: string; className: string; icon: typeof ArrowDownCircle }> = {
  entrada: { label: "Entrada", className: "bg-emerald-50 text-emerald-700 border-emerald-100", icon: ArrowDownCircle },
  saida: { label: "Saída", className: "bg-rose-50 text-rose-700 border-rose-100", icon: ArrowUpCircle },
  troca_ca: { label: "Troca de CA", className: "bg-blue-50 text-blue-700 border-blue-100", icon: History },
};

const EVENTOS_POR_PAGINA = 5;

function formatarData(iso?: string | null) {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function CardsLoading() {
  return (
    <div className="space-y-2.5 sm:hidden">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="h-[96px] rounded-xl bg-slate-100 animate-pulse" />
      ))}
    </div>
  );
}

function EventoCard({ item }: { item: EstoqueEpiRelatorioItem }) {
  const estilo = EVENTO_STYLES[item.evento];
  const Icone = estilo.icon;

  return (
    <div className="rounded-xl bg-white ring-1 ring-slate-200/70 shadow-sm">
      <div className="px-4 py-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-50 text-slate-500 ring-1 ring-inset ring-slate-200/70">
              <Icone size={14} strokeWidth={1.8} />
            </div>
            <span className="text-[11px] text-slate-400">{formatarData(item.data)}</span>
          </div>
          <Badge variant="outline" className={`text-[10px] shrink-0 ${estilo.className}`}>
            {estilo.label}
          </Badge>
        </div>

        {item.quantidade !== null && (
          <p className="mt-2 text-sm font-bold text-slate-700">
            {item.evento === "entrada" ? "+" : "-"}
            {item.quantidade} unidade{Number(item.quantidade) === 1 ? "" : "s"}
          </p>
        )}
        {item.detalhe && <p className="mt-1 text-xs text-slate-500">{item.detalhe}</p>}
        {item.saldo_apos !== null && (
          <p className="mt-1 text-xs text-slate-400">
            Ficou com <span className="font-semibold text-slate-600">{item.saldo_apos}</span> em estoque
          </p>
        )}

        <div className="mt-2.5 border-t border-slate-100 pt-2.5">
          <span className="text-[11px] text-slate-500 truncate">{item.responsavel_nome ?? "-"}</span>
        </div>
      </div>
    </div>
  );
}

function BotaoMostrarMais({ expandido, restante, onClick }: { expandido: boolean; restante: number; onClick: () => void }) {
  if (restante <= 0 && !expandido) return null;
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center justify-center gap-1 py-2 text-xs font-medium text-blue-600 hover:underline"
    >
      {expandido ? "Mostrar menos" : `Mostrar mais ${restante} evento${restante === 1 ? "" : "s"}`}
      <ChevronDown size={13} className={cn("transition-transform", expandido && "rotate-180")} />
    </button>
  );
}

type Props = {
  dados: EstoqueEpiRelatorioItem[];
  loading?: boolean;
};

export function RelatorioEstoqueEpiTable({ dados, loading = false }: Props) {
  const [expandidos, setExpandidos] = useState<Set<number>>(new Set());

  const grupos = useMemo(() => agruparEstoqueEpiPorTipo(dados), [dados]);

  function alternarExpandido(tipoId: number) {
    setExpandidos((prev) => {
      const novo = new Set(prev);
      if (novo.has(tipoId)) novo.delete(tipoId);
      else novo.add(tipoId);
      return novo;
    });
  }

  if (loading) {
    return (
      <div className="w-full">
        <div className="hidden sm:block">
          <DataTableLoading />
        </div>
        <CardsLoading />
      </div>
    );
  }

  if (grupos.length === 0) {
    return (
      <div className="w-full">
        <div className="hidden h-24 items-center justify-center text-sm text-slate-500 sm:flex">Nenhum evento encontrado.</div>
        <div className="flex min-h-[140px] items-center justify-center rounded-xl bg-white ring-1 ring-slate-200/70 sm:hidden">
          <div className="px-4 text-center">
            <Inbox size={20} className="mx-auto text-slate-300" />
            <p className="mt-1.5 text-sm text-slate-500">Nenhum evento encontrado.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full space-y-4">
      {grupos.map((grupo) => {
        const expandido = expandidos.has(grupo.tipoId);
        const itensVisiveis = expandido ? grupo.itens : grupo.itens.slice(0, EVENTOS_POR_PAGINA);
        const restante = grupo.itens.length - itensVisiveis.length;

        return (
          <div key={grupo.tipoId} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
              <div className="flex items-center gap-2">
                <p className="text-sm font-semibold text-slate-800">{grupo.tipoNome}</p>
                <Badge variant="outline" className="text-[10px] text-slate-500">
                  {grupo.itens.length} evento{grupo.itens.length === 1 ? "" : "s"}
                </Badge>
              </div>
              {grupo.saldoAtual !== null && (
                <p className="text-xs text-slate-500">
                  Saldo após o último evento exibido: <span className="font-semibold text-slate-700">{grupo.saldoAtual}</span> unidade
                  {Number(grupo.saldoAtual) === 1 ? "" : "s"}
                </p>
              )}
            </div>

            <div className="hidden sm:block overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Data</TableHead>
                    <TableHead className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Evento</TableHead>
                    <TableHead className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 text-right">Quantidade</TableHead>
                    <TableHead className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 text-right">Saldo depois</TableHead>
                    <TableHead className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">O que aconteceu</TableHead>
                    <TableHead className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Responsável</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {itensVisiveis.map((item) => {
                    const estilo = EVENTO_STYLES[item.evento];
                    return (
                      <TableRow key={item.id} className="hover:bg-slate-50/60">
                        <TableCell className="text-xs text-slate-500 whitespace-nowrap">{formatarData(item.data)}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className={`text-[10px] ${estilo.className}`}>
                            {estilo.label}
                          </Badge>
                        </TableCell>
                        <TableCell
                          className={`text-xs font-semibold text-right tabular-nums ${
                            item.evento === "entrada" ? "text-emerald-600" : item.evento === "saida" ? "text-rose-600" : "text-slate-400"
                          }`}
                        >
                          {item.quantidade === null ? "-" : `${item.evento === "entrada" ? "+" : "-"}${item.quantidade}`}
                        </TableCell>
                        <TableCell className="text-xs text-slate-500 text-right tabular-nums">
                          {item.saldo_apos === null ? "-" : item.saldo_apos}
                        </TableCell>
                        <TableCell className="text-xs text-slate-600 max-w-[320px] truncate" title={item.detalhe ?? undefined}>
                          {item.detalhe ?? "-"}
                        </TableCell>
                        <TableCell className="text-xs text-slate-500">{item.responsavel_nome ?? "-"}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
              <BotaoMostrarMais expandido={expandido} restante={restante} onClick={() => alternarExpandido(grupo.tipoId)} />
            </div>

            <div className="space-y-2 p-2.5 sm:hidden">
              {itensVisiveis.map((item) => (
                <EventoCard key={item.id} item={item} />
              ))}
              <BotaoMostrarMais expandido={expandido} restante={restante} onClick={() => alternarExpandido(grupo.tipoId)} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
