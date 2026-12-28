import { useState } from "react";
import {
  BadgeCheck,
  Calculator,
  Check,
  ClipboardList,
  FileSignature,
  Gauge,
  HardHat,
  Lock,
  Sparkles,
  Wrench,
  type LucideIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import type { FormEmpresa } from "@/modules/empresas/empresaForm";
import { NovaEmpresaModal } from "@/modules/empresas/NovaEmpresaModal";
import type { ModuloOpcional, Plano } from "@/modules/empresas/empresasTypes";
import {
  FAIXAS_EPI,
  FAIXAS_INSPECAO,
  FAIXAS_MONITORAMENTO,
  FAIXAS_PLANO,
  type FaixaModulo,
  consolidarSelecao,
  estimativaInspecao,
  estimativaMonitoramento,
  rotuloFaixa,
  rotuloPlano,
} from "@/modules/empresas/precificacao";

const EXEMPLO_POR_PLANO: Record<Plano, { exemplo: string; destaqueTexto: string }> = {
  STARTER: { exemplo: "Ex.: 1 gestor + 2 licenças", destaqueTexto: "Ideal para começar" },
  EQUIPE: { exemplo: "Ex.: 1 gestor + 4 licenças", destaqueTexto: "Sem reajuste ao crescer na faixa" },
  PROFISSIONAL: { exemplo: "Ex.: 2 gestores + 10 licenças", destaqueTexto: "Equipes estruturadas de manutenção" },
  CORPORATIVO: { exemplo: "Ex.: 3 gestores + 25 licenças", destaqueTexto: "Múltiplas equipes e especialidades" },
};

const INCLUSO_EM_TODOS = ["Gestão completa de O.S.", "Cadastro de ativos ilimitado", "QR Code em cada máquina", "Relatórios e permissões"];

const fmt = (v: number) => v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

type Cor = "blue" | "amber" | "emerald" | "indigo" | "slate";

const CORES_BADGE: Record<Cor, string> = {
  blue: "bg-blue-50 text-blue-600",
  amber: "bg-amber-50 text-amber-600",
  emerald: "bg-emerald-50 text-emerald-600",
  indigo: "bg-indigo-50 text-indigo-600",
  slate: "bg-slate-100 text-slate-600",
};

function IconeBadge({ icon: Icon, cor }: { icon: LucideIcon; cor: Cor }) {
  return (
    <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${CORES_BADGE[cor]}`}>
      <Icon size={19} />
    </span>
  );
}

function Pill({ tom, children }: { tom: "amber" | "emerald"; children: React.ReactNode }) {
  const classes =
    tom === "amber" ? "bg-amber-50 text-amber-700 ring-1 ring-amber-200" : "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200";
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold ${classes}`}>{children}</span>;
}

function Secao({
  icon,
  cor,
  titulo,
  subtitulo,
  badge,
  children,
}: {
  icon: LucideIcon;
  cor: Cor;
  titulo: string;
  subtitulo?: string;
  badge?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <IconeBadge icon={icon} cor={cor} />
          <div>
            <h2 className="text-base font-bold text-slate-900">{titulo}</h2>
            {subtitulo && <p className="mt-0.5 max-w-2xl text-xs leading-relaxed text-slate-500">{subtitulo}</p>}
          </div>
        </div>
        {badge}
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

/**
 * Card clicável e reaproveitado em todas as seções (Plano base, Monitoramento, Inspeção, EPI).
 * Mesmo tamanho pra todos, selecionado ou não — só a cor (verde) e o check marcam a escolha.
 */
function CardSelecionavel({
  nome,
  faixaTexto,
  preco,
  estimativa,
  destaque,
  selecionado,
  extra,
  onClick,
}: {
  nome: string;
  faixaTexto: string;
  preco: number | null;
  estimativa?: number;
  destaque?: boolean;
  selecionado: boolean;
  extra?: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selecionado}
      className={`relative flex h-full flex-col rounded-2xl border p-5 text-left transition-all duration-200 ${
        selecionado
          ? "border-emerald-400 bg-gradient-to-b from-emerald-50/80 to-white shadow-lg ring-2 ring-emerald-500 ring-offset-2"
          : destaque
            ? "border-blue-300 bg-gradient-to-b from-blue-50/70 to-white shadow-md ring-1 ring-blue-200 hover:ring-blue-300"
            : "border-slate-200 bg-white shadow-sm hover:border-emerald-200 hover:shadow-md"
      }`}
    >
      {destaque && !selecionado && (
        <span className="absolute -top-3 left-5 flex items-center gap-1 whitespace-nowrap rounded-full bg-blue-600 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white shadow-sm">
          <Sparkles size={11} /> Mais indicado
        </span>
      )}
      {selecionado && (
        <span className="absolute -right-2.5 -top-2.5 flex size-7 items-center justify-center rounded-full bg-emerald-600 text-white shadow-sm ring-2 ring-white">
          <Check size={15} />
        </span>
      )}

      <p className="text-sm font-bold text-slate-900">{nome}</p>
      <p className="mt-0.5 text-xs text-slate-500">{faixaTexto}</p>

      <div className="mt-4 flex-1">
        {preco !== null ? (
          <p className="text-[28px] font-extrabold leading-none text-slate-900">
            R$ {preco.toLocaleString("pt-BR")}
            <span className="text-xs font-medium text-slate-400">/mês</span>
          </p>
        ) : (
          <>
            <p className="flex items-center gap-1.5 text-lg font-extrabold leading-none text-amber-700">
              <Lock size={14} /> Sob consulta
            </p>
            {estimativa !== undefined && <p className="mt-1.5 text-[11px] text-amber-600">Estimativa interna: R$ {fmt(estimativa)}</p>}
          </>
        )}
      </div>

      {extra}
    </button>
  );
}

/** Painel consolidado — fica fixo no lado direito enquanto a pessoa clica nos cards pela página. */
function PainelConsolidado({
  plano,
  monitoramento,
  inspecao,
  epi,
}: {
  plano: Plano | null;
  monitoramento: FaixaModulo | null;
  inspecao: FaixaModulo | null;
  epi: FaixaModulo | null;
}) {
  const [contratarAberto, setContratarAberto] = useState(false);
  const resultado = consolidarSelecao({ plano, monitoramento, inspecao, epi });

  // implantação = soma dos produtos contratados nesse mês = o mesmo valor da mensalidade
  const implantacao = resultado.total;

  const modulosIniciais: ModuloOpcional[] = [
    ...(plano ? (["os"] as const) : []),
    ...(monitoramento ? (["monitoramento"] as const) : []),
    ...(inspecao ? (["inspecao"] as const) : []),
    ...(epi ? (["epi"] as const) : []),
  ];

  const nadaSelecionado = modulosIniciais.length === 0;

  const valoresIniciais: Partial<FormEmpresa> = {
    plano: plano ?? "",
    modulos: modulosIniciais,
    valor_mensal: resultado.total.toFixed(2),
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
        <Calculator size={13} className="text-blue-600" /> Resumo consolidado
      </p>

      <div className="mt-3 space-y-2 border-b border-slate-100 pb-3">
        {resultado.linhas.map((l) => (
          <div key={l.label} className="flex justify-between gap-3 text-xs text-slate-600">
            <span>
              {l.label}
              {l.soConsulta && <span className="ml-1 text-amber-600">(sob consulta)</span>}
            </span>
            <span className="shrink-0 font-medium text-slate-900">R$ {fmt(l.valor)}</span>
          </div>
        ))}
        {resultado.desconto && (
          <div className="flex justify-between text-xs font-medium text-emerald-600">
            <span>{resultado.desconto.label}</span>
            <span>- R$ {fmt(Math.abs(resultado.desconto.valor))}</span>
          </div>
        )}
      </div>

      <div className="mt-3 flex items-baseline justify-between rounded-xl bg-emerald-50 px-3 py-2.5">
        <span className="text-xs font-medium text-emerald-700">Mensal</span>
        <span className="text-3xl font-extrabold text-emerald-700">R$ {fmt(resultado.total)}</span>
      </div>

      <div className="mt-4 flex justify-between rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-xs text-slate-600">
        <span>Implantação (taxa única — soma dos produtos)</span>
        <span className="font-semibold text-slate-800">R$ {fmt(implantacao)}</span>
      </div>

      <Button
        type="button"
        disabled={nadaSelecionado}
        onClick={() => setContratarAberto(true)}
        className="mt-4 h-10 w-full bg-gradient-to-r from-blue-600 to-indigo-600 text-white disabled:opacity-50"
      >
        <FileSignature size={15} /> Contratar
      </Button>

      <p className="mt-3 text-[10px] leading-relaxed text-slate-400">
        {nadaSelecionado
          ? "Selecione pelo menos um módulo pela página pra habilitar a contratação."
          : "Clique nos cards pela página pra montar o cenário — o resumo atualiza sozinho aqui."}
      </p>

      <NovaEmpresaModal
        open={contratarAberto}
        onClose={() => setContratarAberto(false)}
        aoCriar={() => {}}
        valoresIniciais={valoresIniciais}
      />
    </div>
  );
}

/** Página de referência de preços — pra consultar e simular na hora de negociar, sem abrir modal de empresa. */
export default function Planos() {
  const [plano, setPlano] = useState<Plano | null>("STARTER");
  const [monitoramento, setMonitoramento] = useState<FaixaModulo | null>(null);
  const [inspecao, setInspecao] = useState<FaixaModulo | null>(null);
  const [epi, setEpi] = useState<FaixaModulo | null>(null);

  const alternar = (atual: FaixaModulo | null, nova: FaixaModulo, set: (v: FaixaModulo | null) => void) =>
    set(atual?.nome === nova.nome ? null : nova);

  return (
    <div className="grid w-full grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_320px]">
      <div className="space-y-5">
        <div className="border-b border-slate-200 pb-4">
          <h1 className="text-2xl font-bold text-slate-900">Planos e Investimento</h1>
          <p className="mt-1 text-sm text-slate-500">Clique nos cards pra montar o cenário — o resumo some no painel ao lado</p>
        </div>

        <Secao
          icon={Wrench}
          cor="blue"
          titulo="Plano base — módulo de Manutenção, por licença"
          subtitulo="O plano base É o módulo de Manutenção: licença conta só quem executa manutenção (técnico/operador/mecânico). Gestor não consome licença — acesso de gestão é ilimitado. Cliente sem Manutenção (só Monitoramento, Inspeção e/ou EPI)? Clique no card marcado de novo pra tirar."
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {FAIXAS_PLANO.map((f) => {
              const info = EXEMPLO_POR_PLANO[f.plano];
              const selecionado = plano === f.plano;
              return (
                <CardSelecionavel
                  key={f.plano}
                  nome={rotuloPlano(f.plano)}
                  faixaTexto={`${f.licencasMin}${f.licencasMax !== f.licencasMin ? ` a ${f.licencasMax}` : ""} licença${f.licencasMax > 1 ? "s" : ""}`}
                  preco={f.preco}
                  destaque={f.destaque}
                  selecionado={selecionado}
                  onClick={() => setPlano(plano === f.plano ? null : f.plano)}
                  extra={
                    <>
                      <p className="mt-2 text-[11px] text-slate-400">{info.exemplo}</p>
                      <div className="mt-4 flex items-start gap-1.5 border-t border-slate-100 pt-3 text-xs font-medium text-emerald-600">
                        <BadgeCheck size={14} className="mt-0.5 shrink-0" />
                        <span>{info.destaqueTexto}</span>
                      </div>
                    </>
                  }
                />
              );
            })}
          </div>

          {plano ? (
            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
              <span className="text-xs font-semibold text-slate-600">Incluso no módulo de Manutenção:</span>
              {INCLUSO_EM_TODOS.map((item) => (
                <span key={item} className="flex items-center gap-1.5 text-xs text-slate-600">
                  <BadgeCheck size={13} className="text-emerald-600" /> {item}
                </span>
              ))}
            </div>
          ) : (
            <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs font-medium text-amber-700">
              Nenhum plano selecionado — a empresa não terá o módulo de Manutenção (sem O.S., sem cadastro de técnico/licença). Só os módulos extras marcados abaixo.
            </p>
          )}
        </Secao>

        <Secao
          icon={Gauge}
          cor="amber"
          titulo="Monitoramento — por máquina monitorada"
          subtitulo="Ativado máquina a máquina, sem precisar cobrir a fábrica inteira. Depende do sensor — clique pra incluir na simulação (clique de novo pra tirar)."
          badge={<Pill tom="amber">Sob consulta</Pill>}
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {FAIXAS_MONITORAMENTO.map((f) => (
              <CardSelecionavel
                key={f.nome}
                nome={f.nome}
                faixaTexto={`${rotuloFaixa(f)} máquinas`}
                preco={f.preco}
                estimativa={estimativaMonitoramento(f.max ?? f.min)}
                destaque={f.destaque}
                selecionado={monitoramento?.nome === f.nome}
                onClick={() => alternar(monitoramento, f, setMonitoramento)}
              />
            ))}
          </div>
        </Secao>

        <Secao
          icon={ClipboardList}
          cor="amber"
          titulo="Inspeção digital (NR-12) — por máquina"
          subtitulo="Checklist e não conformidade viram O.S. na hora. Depende do escopo — clique pra incluir na simulação (clique de novo pra tirar)."
          badge={<Pill tom="amber">Sob consulta</Pill>}
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {FAIXAS_INSPECAO.map((f) => (
              <CardSelecionavel
                key={f.nome}
                nome={f.nome}
                faixaTexto={`${rotuloFaixa(f)} máquinas`}
                preco={f.preco}
                estimativa={estimativaInspecao(f.max ?? f.min)}
                destaque={f.destaque}
                selecionado={inspecao?.nome === f.nome}
                onClick={() => alternar(inspecao, f, setInspecao)}
              />
            ))}
          </div>
        </Secao>

        <Secao
          icon={HardHat}
          cor="emerald"
          titulo="EPI — por colaborador"
          subtitulo="Entrega, catálogo e conformidade. Clique pra incluir na simulação (clique de novo pra tirar)."
          badge={<Pill tom="emerald">Preço fechado</Pill>}
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {FAIXAS_EPI.map((f) => (
              <CardSelecionavel
                key={f.nome}
                nome={f.nome}
                faixaTexto={`${rotuloFaixa(f)} colaboradores`}
                preco={f.preco}
                destaque={f.destaque}
                selecionado={epi?.nome === f.nome}
                onClick={() => alternar(epi, f, setEpi)}
              />
            ))}
          </div>
        </Secao>

        <p className="px-1 text-[11px] text-slate-400">
          Valores de referência pra negociação comercial — sempre ajustáveis conforme o caso. Monitoramento e Inspeção
          dependem do equipamento necessário em cada máquina.
        </p>
      </div>

      <div className="lg:sticky lg:top-6">
        <PainelConsolidado plano={plano} monitoramento={monitoramento} inspecao={inspecao} epi={epi} />
      </div>
    </div>
  );
}
