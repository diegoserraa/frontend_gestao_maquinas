import { useEffect, useMemo, useState } from "react";
import { ArrowDownCircle, ArrowUpCircle, History, Inbox } from "lucide-react";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { Badge } from "@/components/ui/badge";
import { Pagination } from "@/components/data/Pagination";
import { DataTableLoading } from "@/components/data/DataTableLoading";

import type { EstoqueEpiRelatorioItem } from "../relatorios/types";
import { agruparEstoqueEpiPorTipo } from "./agruparEstoqueEpi";

const EVENTO_STYLES: Record<EstoqueEpiRelatorioItem["evento"], { label: string; className: string; icon: typeof ArrowDownCircle }> = {
  entrada: { label: "Entrada", className: "bg-emerald-50 text-emerald-700 border-emerald-100", icon: ArrowDownCircle },
  saida: { label: "Saída", className: "bg-rose-50 text-rose-700 border-rose-100", icon: ArrowUpCircle },
  troca_ca: { label: "Troca de CA", className: "bg-blue-50 text-blue-700 border-blue-100", icon: History },
};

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
            <p className="truncate text-[13px] font-semibold text-slate-900">{item.tipo_nome}</p>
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

        <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
          <span className="text-[11px] text-slate-500 truncate">{item.responsavel_nome ?? "-"}</span>
          <span className="text-[11px] text-slate-400 shrink-0">{formatarData(item.data)}</span>
        </div>
      </div>
    </div>
  );
}

type Props = {
  dados: EstoqueEpiRelatorioItem[];
  loading?: boolean;
};

export function RelatorioEstoqueEpiTable({ dados, loading = false }: Props) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // mesma ordem do Excel: agrupado por tipo de EPI (sem intercalar tipos
  // diferentes por data), senão o "saldo depois" parece pular sem sentido
  // de uma linha pra outra
  const dadosOrdenados = useMemo(() => agruparEstoqueEpiPorTipo(dados).flatMap((g) => g.itens), [dados]);

  useEffect(() => {
    setPage(1);
  }, [dadosOrdenados, pageSize]);

  const paginatedData = useMemo(() => {
    const inicio = (page - 1) * pageSize;
    const fim = page * pageSize;
    return dadosOrdenados.slice(inicio, fim);
  }, [dadosOrdenados, page, pageSize]);

  return (
    <div className="w-full">
      {loading ? (
        <>
          <div className="hidden sm:block">
            <DataTableLoading />
          </div>
          <CardsLoading />
        </>
      ) : (
        <>
          <div className="hidden sm:block overflow-x-auto -mx-1 px-1">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Data</TableHead>
                  <TableHead className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Tipo de EPI</TableHead>
                  <TableHead className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Evento</TableHead>
                  <TableHead className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 text-right">Quantidade</TableHead>
                  <TableHead className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 text-right">Saldo depois</TableHead>
                  <TableHead className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">O que aconteceu</TableHead>
                  <TableHead className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Responsável</TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {paginatedData.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="h-24 text-center text-sm text-slate-500">
                      Nenhum evento encontrado.
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedData.map((item) => {
                    const estilo = EVENTO_STYLES[item.evento];
                    return (
                      <TableRow key={item.id} className="hover:bg-slate-50/60">
                        <TableCell className="text-xs text-slate-500 whitespace-nowrap">{formatarData(item.data)}</TableCell>
                        <TableCell className="text-xs font-semibold text-slate-700 max-w-[160px] truncate">{item.tipo_nome}</TableCell>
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
                        <TableCell className="text-xs text-slate-600 max-w-[280px] truncate" title={item.detalhe ?? undefined}>
                          {item.detalhe ?? "-"}
                        </TableCell>
                        <TableCell className="text-xs text-slate-500">{item.responsavel_nome ?? "-"}</TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>

          <div className="sm:hidden">
            {paginatedData.length === 0 ? (
              <div className="flex min-h-[140px] items-center justify-center rounded-xl bg-white ring-1 ring-slate-200/70">
                <div className="text-center px-4">
                  <Inbox size={20} className="mx-auto text-slate-300" />
                  <p className="mt-1.5 text-sm text-slate-500">Nenhum evento encontrado.</p>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                {paginatedData.map((item) => (
                  <EventoCard key={item.id} item={item} />
                ))}
              </div>
            )}
          </div>

          <Pagination
            page={page}
            totalItems={dadosOrdenados.length}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
          />
        </>
      )}
    </div>
  );
}
