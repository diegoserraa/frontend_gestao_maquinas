import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Receipt, Wrench, Tag, Wallet, TrendingUp, TrendingDown, Minus } from "lucide-react";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Pagination } from "@/components/data/Pagination";

import {
  SectionCard,
  toNumber,
  formatCurrency,
  formatCompactNumber,
  formatMesCurto,
  getDefaultPeriodo,
} from "../dashboardGestor/DashboardGestorParts";
import type { MateriaisGestor } from "../dashboardGestor/DashboardGestorTypes";

import { useOpcoesFiltroRelatorio } from "../../hooks/useOpcoesFiltroRelatorio";
import { FiltrosRelatorio } from "./FiltrosRelatorio";
import { FILTROS_VAZIOS, type FiltrosRelatorio as FiltrosRelatorioType } from "./types";
import { RelatorioErro, RelatorioVazio } from "./RelatorioEstados";
import { getRelatorioMateriais, exportarRelatorioMateriais } from "./materiaisRelatorioService";

function RelatorioMateriaisSkeleton() {
  return (
    <div className="space-y-4">
      <style>
        {`
          @keyframes rm-shimmer { 100% { transform: translateX(100%); } }
          .rm-skeleton { position: relative; overflow: hidden; background: #e2e8f0; }
          .rm-skeleton::after {
            content: ""; position: absolute; inset: 0; transform: translateX(-100%);
            background: linear-gradient(90deg, transparent, rgba(255,255,255,0.7), transparent);
            animation: rm-shimmer 1.6s infinite;
          }
        `}
      </style>
      <div className="rm-skeleton h-20 rounded-2xl" />
      <div className="rm-skeleton h-56 rounded-2xl" />
      <div className="rm-skeleton h-40 rounded-2xl" />
      <div className="rm-skeleton h-56 rounded-2xl" />
    </div>
  );
}

/** tendência de um mês vs o anterior, só pra pintar a seta na tabela —
 * sem % quando não há mês anterior pra comparar (primeira linha) */
function variacaoMensal(atual: number, anterior: number | null) {
  if (anterior === null || anterior === 0) return null;
  const pct = Math.round(((atual - anterior) / anterior) * 100);
  if (pct > 0) return { texto: `+${pct}%`, classe: "text-rose-600", Icone: TrendingUp };
  if (pct < 0) return { texto: `${pct}%`, classe: "text-emerald-600", Icone: TrendingDown };
  return { texto: "0%", classe: "text-slate-400", Icone: Minus };
}

export function RelatorioMateriais() {
  const periodoPadrao = getDefaultPeriodo();
  const [filtros, setFiltros] = useState<FiltrosRelatorioType>({
    ...FILTROS_VAZIOS,
    dataInicial: periodoPadrao.dataInicio,
    dataFinal: periodoPadrao.dataFim,
  });
  const { setores, maquinas } = useOpcoesFiltroRelatorio();
  const [dados, setDados] = useState<MateriaisGestor | null>(null);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState(false);
  const [exportando, setExportando] = useState(false);

  const [paginaCategoria, setPaginaCategoria] = useState(1);
  const [porPaginaCategoria, setPorPaginaCategoria] = useState(10);
  const [paginaMaquina, setPaginaMaquina] = useState(1);
  const [porPaginaMaquina, setPorPaginaMaquina] = useState(10);

  useEffect(() => {
    setPaginaCategoria(1);
  }, [dados, porPaginaCategoria]);

  useEffect(() => {
    setPaginaMaquina(1);
  }, [dados, porPaginaMaquina]);

  function carregar(f: FiltrosRelatorioType) {
    setLoading(true);
    setErro(false);

    getRelatorioMateriais(f.dataInicial, f.dataFinal, f.setorId, f.maquinaId)
      .then(setDados)
      .catch(() => setErro(true))
      .finally(() => setLoading(false));
  }

  function exportar(nomeArquivo: string) {
    setExportando(true);
    exportarRelatorioMateriais(filtros.dataInicial, filtros.dataFinal, filtros.setorId, filtros.maquinaId, nomeArquivo)
      .catch(() => toast.error("Não foi possível exportar o relatório. Tente novamente."))
      .finally(() => setExportando(false));
  }

  useEffect(() => {
    carregar(filtros);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const totalGasto = toNumber(dados?.resumo.total_gasto ?? 0);
  const categoriaMaisPesada = dados?.porCategoria[0];

  const categoriasPaginadas = (dados?.porCategoria ?? []).slice(
    (paginaCategoria - 1) * porPaginaCategoria,
    paginaCategoria * porPaginaCategoria
  );
  const maquinasPaginadas = (dados?.porMaquina ?? []).slice(
    (paginaMaquina - 1) * porPaginaMaquina,
    paginaMaquina * porPaginaMaquina
  );

  return (
    <div className="space-y-4">
      <FiltrosRelatorio
        filtros={filtros}
        onChange={setFiltros}
        setores={setores}
        maquinas={maquinas}
        onVisualizar={() => carregar(filtros)}
        onExportar={exportar}
        loading={loading}
        exportando={exportando}
        nomeArquivoPadrao="materiais-utilizados"
      />

      {erro && <SectionCard title="Materiais Utilizados"><RelatorioErro onRetry={() => carregar(filtros)} /></SectionCard>}

      {!erro && loading && <RelatorioMateriaisSkeleton />}

      {!erro && !loading && dados && (
        <>
          {/* RESUMO — faixa de números simples, sem card colorido nem gráfico:
              aqui é relatório pra consultar/exportar, não um resumo visual tipo dashboard */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-3">
              <p className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wide text-slate-400">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-violet-100 text-violet-600">
                  <Wallet size={10} />
                </span>
                Total no período
              </p>
              <p className="mt-1 text-xl font-bold text-violet-700 tabular-nums">{formatCurrency(dados.resumo.total_gasto)}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-3">
              <p className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wide text-slate-400">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-violet-100 text-violet-600">
                  <Receipt size={10} />
                </span>
                Itens lançados
              </p>
              <p className="mt-1 text-xl font-bold text-slate-800 tabular-nums">{formatCompactNumber(dados.resumo.total_itens)}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-3">
              <p className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wide text-slate-400">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-violet-100 text-violet-600">
                  <Wrench size={10} />
                </span>
                O.S. com materiais
              </p>
              <p className="mt-1 text-xl font-bold text-slate-800 tabular-nums">{formatCompactNumber(dados.resumo.total_os)}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-3">
              <p className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wide text-slate-400">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-violet-100 text-violet-600">
                  <Tag size={10} />
                </span>
                Categoria que mais pesa
              </p>
              <p className="mt-1 truncate text-xl font-bold text-slate-800 capitalize">
                {categoriaMaisPesada ? categoriaMaisPesada.categoria : "—"}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 2xl:grid-cols-3">
          {/* GASTO POR CATEGORIA */}
          <SectionCard title="Gasto por categoria" subtitle="Peças e insumos agrupados por categoria lançada na O.S.">
            {dados.porCategoria.length === 0 ? (
              <RelatorioVazio />
            ) : (
              <>
                <div className="overflow-x-auto -mx-1 px-1">
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Categoria</TableHead>
                        <TableHead className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 text-right">Itens</TableHead>
                        <TableHead className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 text-right">% do total</TableHead>
                        <TableHead className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 text-right">Valor</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {categoriasPaginadas.map((c) => {
                        const valor = toNumber(c.total_gasto);
                        const pctDoTotal = totalGasto > 0 ? Math.round((valor / totalGasto) * 100) : 0;
                        return (
                          <TableRow key={c.categoria} className="hover:bg-slate-50/60">
                            <TableCell className="text-xs font-semibold text-slate-700 capitalize">{c.categoria}</TableCell>
                            <TableCell className="text-xs text-slate-500 text-right tabular-nums">{formatCompactNumber(c.total_itens)}</TableCell>
                            <TableCell className="text-right">
                              <div className="ml-auto flex w-24 flex-col items-end gap-1">
                                <span className="text-xs text-slate-400 tabular-nums">{pctDoTotal}%</span>
                                <span className="h-1 w-full overflow-hidden rounded-full bg-violet-100">
                                  <span className="block h-full rounded-full bg-violet-500" style={{ width: `${pctDoTotal}%` }} />
                                </span>
                              </div>
                            </TableCell>
                            <TableCell className="text-xs font-semibold text-slate-800 text-right tabular-nums">{formatCurrency(c.total_gasto)}</TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
                <Pagination
                  page={paginaCategoria}
                  totalItems={dados.porCategoria.length}
                  pageSize={porPaginaCategoria}
                  onPageChange={setPaginaCategoria}
                  onPageSizeChange={setPorPaginaCategoria}
                />
              </>
            )}
          </SectionCard>

          {/* EVOLUÇÃO MENSAL */}
          <SectionCard title="Evolução mensal" subtitle="Gasto com materiais mês a mês, no período selecionado">
            {dados.evolucaoMensal.length === 0 ? (
              <RelatorioVazio />
            ) : (
              <div className="overflow-x-auto -mx-1 px-1">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Mês</TableHead>
                      <TableHead className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 text-right">Variação</TableHead>
                      <TableHead className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 text-right">Valor</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {dados.evolucaoMensal.map((p, idx) => {
                      const valor = toNumber(p.total_gasto);
                      const anterior = idx > 0 ? toNumber(dados.evolucaoMensal[idx - 1].total_gasto) : null;
                      const variacao = variacaoMensal(valor, anterior);
                      return (
                        <TableRow key={p.mes} className="hover:bg-slate-50/60">
                          <TableCell className="text-xs font-semibold text-slate-700 capitalize">{formatMesCurto(p.mes)}</TableCell>
                          <TableCell className="text-xs text-right tabular-nums">
                            {variacao ? (
                              <span className={`inline-flex items-center gap-1 ${variacao.classe}`}>
                                <variacao.Icone size={11} />
                                {variacao.texto}
                              </span>
                            ) : (
                              <span className="text-slate-300">—</span>
                            )}
                          </TableCell>
                          <TableCell className="text-xs font-semibold text-slate-800 text-right tabular-nums">{formatCurrency(p.total_gasto)}</TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </SectionCard>

          {/* MÁQUINAS QUE MAIS CONSOMEM MATERIAL */}
          <SectionCard title="Máquinas que mais consomem material" subtitle="Ranking por gasto no período">
            {dados.porMaquina.length === 0 ? (
              <RelatorioVazio />
            ) : (
              <>
                <div className="overflow-x-auto -mx-1 px-1">
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 w-10">#</TableHead>
                        <TableHead className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Máquina</TableHead>
                        <TableHead className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 text-right">Itens</TableHead>
                        <TableHead className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 text-right">% do total</TableHead>
                        <TableHead className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 text-right">Valor</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {maquinasPaginadas.map((m, idx) => {
                        const valor = toNumber(m.total_gasto);
                        const pctDoTotal = totalGasto > 0 ? Math.round((valor / totalGasto) * 100) : 0;
                        const rank = (paginaMaquina - 1) * porPaginaMaquina + idx + 1;
                        return (
                          <TableRow key={m.maquina_id} className="hover:bg-slate-50/60">
                            <TableCell className="text-xs text-slate-400 tabular-nums">{rank}</TableCell>
                            <TableCell className="text-xs font-semibold text-slate-700 max-w-[220px] truncate">{m.maquina_nome}</TableCell>
                            <TableCell className="text-xs text-slate-500 text-right tabular-nums">{formatCompactNumber(m.total_itens)}</TableCell>
                            <TableCell className="text-right">
                              <div className="ml-auto flex w-24 flex-col items-end gap-1">
                                <span className="text-xs text-slate-400 tabular-nums">{pctDoTotal}%</span>
                                <span className="h-1 w-full overflow-hidden rounded-full bg-violet-100">
                                  <span className="block h-full rounded-full bg-violet-500" style={{ width: `${pctDoTotal}%` }} />
                                </span>
                              </div>
                            </TableCell>
                            <TableCell className="text-xs font-semibold text-slate-800 text-right tabular-nums">{formatCurrency(m.total_gasto)}</TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
                <Pagination
                  page={paginaMaquina}
                  totalItems={dados.porMaquina.length}
                  pageSize={porPaginaMaquina}
                  onPageChange={setPaginaMaquina}
                  onPageSizeChange={setPorPaginaMaquina}
                />
              </>
            )}
          </SectionCard>
          </div>
        </>
      )}
    </div>
  );
}

export default RelatorioMateriais;
