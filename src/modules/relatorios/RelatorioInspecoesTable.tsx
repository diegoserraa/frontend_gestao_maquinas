import { useEffect, useMemo, useState } from "react";
import { Check, ClipboardCheck, Inbox, X } from "lucide-react";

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

import type { InspecaoRelatorioItem } from "../relatorios/types";

const SITUACAO_STYLES: Record<InspecaoRelatorioItem["situacao"], { label: string; className: string; accent: string }> = {
  ok: { label: "OK", className: "bg-emerald-50 text-emerald-700 border-emerald-100", accent: "bg-emerald-400" },
  resolvida: { label: "Resolvida", className: "bg-emerald-50 text-emerald-700 border-emerald-100", accent: "bg-emerald-400" },
  pendente: { label: "Pendente", className: "bg-rose-50 text-rose-700 border-rose-100", accent: "bg-rose-400" },
  sem_os: { label: "Sem O.S.", className: "bg-amber-50 text-amber-700 border-amber-100", accent: "bg-amber-400" },
  cancelada: { label: "Cancelada", className: "bg-slate-100 text-slate-500 border-slate-200", accent: "bg-slate-300" },
};

function formatarData(iso?: string | null) {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function CardsLoading() {
  return (
    <div className="space-y-2.5 sm:hidden">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="h-[132px] rounded-xl bg-slate-100 animate-pulse" />
      ))}
    </div>
  );
}

function InspecaoCard({ item }: { item: InspecaoRelatorioItem }) {
  const reprovados = Number(item.total_reprovados);
  const situacao = SITUACAO_STYLES[item.situacao];

  return (
    <div className="relative overflow-hidden rounded-xl bg-white ring-1 ring-slate-200/70 shadow-sm">
      <div className={`absolute left-0 top-0 h-full w-1 opacity-80 ${situacao.accent}`} />

      <div className="pl-4 pr-3.5 py-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-50 text-slate-500 ring-1 ring-inset ring-slate-200/70">
              <ClipboardCheck size={14} strokeWidth={1.8} />
            </div>
            <div className="min-w-0">
              <p className="text-[13px] font-semibold text-slate-900 truncate">{item.maquina_nome}</p>
              <p className="text-[11px] text-slate-400 truncate">{item.setor_nome ?? "-"} · {item.modelo_nome}</p>
            </div>
          </div>

          <Badge variant="outline" className={`text-[10px] shrink-0 ${situacao.className}`}>
            {situacao.label}
          </Badge>
        </div>

        <div className="mt-2.5 flex items-center gap-3 text-xs">
          <span className="inline-flex items-center gap-1 font-semibold text-emerald-600">
            <Check size={12} /> {item.total_ok}
          </span>
          <span className={`inline-flex items-center gap-1 font-semibold ${reprovados > 0 ? "text-rose-600" : "text-slate-400"}`}>
            <X size={12} /> {item.total_reprovados}
          </span>
          <span className="text-slate-400">N/A {item.total_na}</span>
        </div>

        <div className="mt-2.5 flex items-center justify-between gap-2 pt-2.5 border-t border-slate-100">
          <span className="text-[11px] text-slate-500 truncate">{item.tecnico_nome ?? "-"}</span>
          <span className="text-[11px] text-slate-400 shrink-0">{formatarData(item.criado_em)}</span>
        </div>
      </div>
    </div>
  );
}

type Props = {
  dados: InspecaoRelatorioItem[];
  loading?: boolean;
};

export function RelatorioInspecoesTable({ dados, loading = false }: Props) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  useEffect(() => {
    setPage(1);
  }, [dados, pageSize]);

  const paginatedData = useMemo(() => {
    const inicio = (page - 1) * pageSize;
    const fim = page * pageSize;
    return dados.slice(inicio, fim);
  }, [dados, page, pageSize]);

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
                  <TableHead className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Máquina</TableHead>
                  <TableHead className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Setor</TableHead>
                  <TableHead className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Modelo</TableHead>
                  <TableHead className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Técnico</TableHead>
                  <TableHead className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 text-right">OK</TableHead>
                  <TableHead className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 text-right">Reprovados</TableHead>
                  <TableHead className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 text-right">N/A</TableHead>
                  <TableHead className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Situação</TableHead>
                  <TableHead className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Data</TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {paginatedData.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} className="h-24 text-center text-sm text-slate-500">
                      Nenhuma inspeção encontrada.
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedData.map((item) => {
                    const reprovados = Number(item.total_reprovados);
                    return (
                      <TableRow key={item.id} className="hover:bg-slate-50/60">
                        <TableCell className="text-xs font-semibold text-slate-700 max-w-[160px] truncate">
                          {item.maquina_nome}
                        </TableCell>
                        <TableCell className="text-xs text-slate-500">{item.setor_nome ?? "-"}</TableCell>
                        <TableCell className="text-xs text-slate-600 max-w-[160px] truncate" title={item.modelo_nome}>
                          {item.modelo_nome}
                        </TableCell>
                        <TableCell className="text-xs text-slate-500">{item.tecnico_nome ?? "-"}</TableCell>
                        <TableCell className="text-xs text-emerald-600 font-semibold text-right tabular-nums">
                          {item.total_ok}
                        </TableCell>
                        <TableCell
                          className={`text-xs font-semibold text-right tabular-nums ${reprovados > 0 ? "text-rose-600" : "text-slate-400"}`}
                          title={item.itens_reprovados ?? undefined}
                        >
                          {item.total_reprovados}
                        </TableCell>
                        <TableCell className="text-xs text-slate-400 text-right tabular-nums">{item.total_na}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className={`text-[10px] ${SITUACAO_STYLES[item.situacao].className}`}>
                            {SITUACAO_STYLES[item.situacao].label}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs text-slate-500 whitespace-nowrap">{formatarData(item.criado_em)}</TableCell>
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
                  <p className="mt-1.5 text-sm text-slate-500">Nenhuma inspeção encontrada.</p>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                {paginatedData.map((item) => (
                  <InspecaoCard key={item.id} item={item} />
                ))}
              </div>
            )}
          </div>

          <Pagination
            page={page}
            totalItems={dados.length}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
          />
        </>
      )}
    </div>
  );
}
