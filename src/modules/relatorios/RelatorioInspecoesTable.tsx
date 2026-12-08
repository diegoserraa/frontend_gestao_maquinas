import { useEffect, useMemo, useState } from "react";
import { Check, ChevronDown, ChevronUp, ClipboardCheck, Cog, Inbox, Rows3, X } from "lucide-react";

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
import { Pagination } from "@/components/data/Pagination";
import { DataTableLoading } from "@/components/data/DataTableLoading";
import { agruparPorMaquina, type GrupoPorMaquina } from "@/lib/agruparPorMaquina";

import type { InspecaoRelatorioItem } from "../relatorios/types";

// ordem de gravidade pra decidir a "situação" que representa o grupo inteiro
// (a pior entre todas as inspeções daquela máquina no período) — mesma
// semântica de RelatorioService.calcularSituacao no backend
const GRAVIDADE_SITUACAO: Record<InspecaoRelatorioItem["situacao"], number> = {
  ok: 0,
  resolvida: 1,
  cancelada: 2,
  sem_os: 3,
  pendente: 4,
};

function situacaoDoGrupo(itens: InspecaoRelatorioItem[]): InspecaoRelatorioItem["situacao"] {
  return itens.reduce<InspecaoRelatorioItem["situacao"]>(
    (pior, item) => (GRAVIDADE_SITUACAO[item.situacao] > GRAVIDADE_SITUACAO[pior] ? item.situacao : pior),
    "ok"
  );
}

/** Mostra o valor quando todas as inspeções do grupo concordam; senão "Vários" —
 * evita dar a entender que só existiu um técnico/modelo quando, na verdade, o
 * grupo junta inspeções diferentes ao longo do tempo. */
function valorOuVarios(itens: InspecaoRelatorioItem[], campo: "modelo_nome" | "tecnico_nome"): string {
  const primeiro = itens[0]?.[campo] ?? "-";
  return itens.every((i) => (i[campo] ?? "-") === primeiro) ? primeiro || "-" : "Vários";
}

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

function LinhaGrupoDesktop({ grupo }: { grupo: GrupoPorMaquina<InspecaoRelatorioItem> }) {
  const [aberto, setAberto] = useState(false);
  const totalOk = grupo.itens.reduce((s, i) => s + Number(i.total_ok), 0);
  const totalReprovados = grupo.itens.reduce((s, i) => s + Number(i.total_reprovados), 0);
  const totalNa = grupo.itens.reduce((s, i) => s + Number(i.total_na), 0);
  const situacao = situacaoDoGrupo(grupo.itens);
  const ultima = grupo.itens[0];

  return (
    <>
      <TableRow className="cursor-pointer hover:bg-slate-50/60" onClick={() => setAberto((v) => !v)}>
        <TableCell className="text-xs font-semibold text-slate-700 max-w-[160px]">
          <span className="flex items-center gap-1.5">
            {aberto ? <ChevronUp size={13} className="shrink-0 text-slate-400" /> : <ChevronDown size={13} className="shrink-0 text-slate-400" />}
            <span className="truncate">{grupo.maquina_nome}</span>
          </span>
        </TableCell>
        <TableCell className="text-xs text-slate-500">{ultima.setor_nome ?? "-"}</TableCell>
        <TableCell className="text-xs text-slate-600 max-w-[160px] truncate">{valorOuVarios(grupo.itens, "modelo_nome")}</TableCell>
        <TableCell className="text-xs text-slate-500">{valorOuVarios(grupo.itens, "tecnico_nome")}</TableCell>
        <TableCell className="text-xs text-emerald-600 font-semibold text-right tabular-nums">{totalOk}</TableCell>
        <TableCell className={`text-xs font-semibold text-right tabular-nums ${totalReprovados > 0 ? "text-rose-600" : "text-slate-400"}`}>
          {totalReprovados}
        </TableCell>
        <TableCell className="text-xs text-slate-400 text-right tabular-nums">{totalNa}</TableCell>
        <TableCell>
          <Badge variant="outline" className={`text-[10px] ${SITUACAO_STYLES[situacao].className}`}>
            {SITUACAO_STYLES[situacao].label}
          </Badge>
        </TableCell>
        <TableCell className="text-xs text-slate-500 whitespace-nowrap">
          {grupo.itens.length} inspeção{grupo.itens.length === 1 ? "" : "ões"} · últ. {formatarData(ultima.criado_em)}
        </TableCell>
      </TableRow>

      {aberto &&
        grupo.itens.map((item) => {
          const reprovados = Number(item.total_reprovados);
          return (
            <TableRow key={item.id} className="bg-slate-50/50 hover:bg-slate-50">
              <TableCell className="text-xs text-slate-500 pl-7" colSpan={3}>
                {item.modelo_nome}
              </TableCell>
              <TableCell className="text-xs text-slate-500">{item.tecnico_nome ?? "-"}</TableCell>
              <TableCell className="text-xs text-emerald-600 font-semibold text-right tabular-nums">{item.total_ok}</TableCell>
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
        })}
    </>
  );
}

function CardGrupoMaquina({ grupo }: { grupo: GrupoPorMaquina<InspecaoRelatorioItem> }) {
  const [aberto, setAberto] = useState(false);
  const totalReprovados = grupo.itens.reduce((s, i) => s + Number(i.total_reprovados), 0);
  const situacao = situacaoDoGrupo(grupo.itens);
  const ultima = grupo.itens[0];

  return (
    <div className="overflow-hidden rounded-xl bg-white ring-1 ring-slate-200/70 shadow-sm">
      <button type="button" onClick={() => setAberto((v) => !v)} className="flex w-full items-center justify-between gap-2 px-3.5 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-50 text-slate-500 ring-1 ring-inset ring-slate-200/70">
            <Cog size={14} strokeWidth={1.8} />
          </div>
          <div className="min-w-0 text-left">
            <p className="text-[13px] font-semibold text-slate-900 truncate">{grupo.maquina_nome}</p>
            <p className="text-[11px] text-slate-400 truncate">
              {grupo.itens.length} inspeção{grupo.itens.length === 1 ? "" : "ões"} · últ. {formatarData(ultima.criado_em)}
              {totalReprovados > 0 && ` · ${totalReprovados} reprovado(s)`}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Badge variant="outline" className={`text-[10px] ${SITUACAO_STYLES[situacao].className}`}>
            {SITUACAO_STYLES[situacao].label}
          </Badge>
          {aberto ? <ChevronUp size={14} className="text-slate-400" /> : <ChevronDown size={14} className="text-slate-400" />}
        </div>
      </button>

      {aberto && (
        <div className="space-y-2 border-t border-slate-100 bg-slate-50/60 p-2.5">
          {grupo.itens.map((item) => (
            <InspecaoCard key={item.id} item={item} />
          ))}
        </div>
      )}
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
  // "por máquina" é o padrão pelo mesmo motivo do Histórico: a mesma máquina
  // aparece várias vezes seguidas numa lista só cronológica.
  const [visao, setVisao] = useState<"maquina" | "cronologico">("maquina");

  useEffect(() => {
    setPage(1);
  }, [dados, pageSize, visao]);

  const grupos = useMemo(() => agruparPorMaquina(dados), [dados]);

  const paginatedData = useMemo(() => {
    const inicio = (page - 1) * pageSize;
    const fim = page * pageSize;
    return dados.slice(inicio, fim);
  }, [dados, page, pageSize]);

  const paginatedGrupos = useMemo(() => {
    const inicio = (page - 1) * pageSize;
    const fim = page * pageSize;
    return grupos.slice(inicio, fim);
  }, [grupos, page, pageSize]);

  const totalParaPaginacao = visao === "maquina" ? grupos.length : dados.length;

  return (
    <div className="w-full">
      <div className="mb-3 flex justify-end">
        <div className="flex rounded-lg border border-slate-200 bg-white p-0.5">
          <button
            type="button"
            onClick={() => setVisao("maquina")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
              visao === "maquina" ? "bg-blue-600 text-white shadow-sm" : "text-slate-500 hover:text-slate-700"
            )}
          >
            <Cog size={13} /> Por máquina
          </button>
          <button
            type="button"
            onClick={() => setVisao("cronologico")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
              visao === "cronologico" ? "bg-blue-600 text-white shadow-sm" : "text-slate-500 hover:text-slate-700"
            )}
          >
            <Rows3 size={13} /> Cronológico
          </button>
        </div>
      </div>

      {loading ? (
        <>
          <div className="hidden sm:block">
            <DataTableLoading />
          </div>
          <CardsLoading />
        </>
      ) : visao === "maquina" ? (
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
                  <TableHead className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Período</TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {paginatedGrupos.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} className="h-24 text-center text-sm text-slate-500">
                      Nenhuma inspeção encontrada.
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedGrupos.map((grupo) => <LinhaGrupoDesktop key={grupo.maquina_id} grupo={grupo} />)
                )}
              </TableBody>
            </Table>
          </div>

          <div className="sm:hidden">
            {paginatedGrupos.length === 0 ? (
              <div className="flex min-h-[140px] items-center justify-center rounded-xl bg-white ring-1 ring-slate-200/70">
                <div className="text-center px-4">
                  <Inbox size={20} className="mx-auto text-slate-300" />
                  <p className="mt-1.5 text-sm text-slate-500">Nenhuma inspeção encontrada.</p>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                {paginatedGrupos.map((grupo) => (
                  <CardGrupoMaquina key={grupo.maquina_id} grupo={grupo} />
                ))}
              </div>
            )}
          </div>

          <Pagination page={page} totalItems={totalParaPaginacao} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={setPageSize} />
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
            totalItems={totalParaPaginacao}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
          />
        </>
      )}
    </div>
  );
}
