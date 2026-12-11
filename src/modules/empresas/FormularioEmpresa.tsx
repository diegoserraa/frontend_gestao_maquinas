import { useState } from "react";
import { Calculator, Gauge, ClipboardList, HardHat, Wrench } from "lucide-react";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

import { mascaraCnpj, mascaraTelefone } from "./cnpj";
import { MODULOS_OPCIONAIS, PLANOS, UFS, type FormEmpresa } from "./empresaForm";
import type { ModuloOpcional } from "./empresasTypes";
import { calcularImplantacao, FAIXAS_PLANO, simularValorMensal } from "./precificacao";
import type { Plano } from "./empresasTypes";

const ICONE_MODULO: Record<ModuloOpcional, typeof Gauge> = {
  os: Wrench,
  monitoramento: Gauge,
  inspecao: ClipboardList,
  epi: HardHat,
};

type Props = {
  valores: FormEmpresa;
  onChange: (mudanca: Partial<FormEmpresa>) => void;
  desabilitado?: boolean;
  /** só no cadastro: o primeiro gestor da empresa */
  comGestor?: boolean;
  /** prefixo dos ids (evita ids repetidos na página) */
  prefixo?: string;
  /** abre o simulador de valor já expandido — útil quando vem pré-preenchido (ex.: "Contratar" da página de Planos) */
  simuladorAbertoPorPadrao?: boolean;
};

/** O Select (Radix) não aceita valor vazio: este marca "nenhum" e vira "" ao sair do formulário. */
const NENHUM = "__nenhum__";

export const CAMPO =
  "h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-700 shadow-sm " +
  "placeholder:text-slate-400 transition-all hover:border-slate-300 focus:outline-none focus:ring-2 " +
  "focus:ring-blue-100 focus:border-blue-500 disabled:opacity-60";

const ROTULO = "text-xs font-medium uppercase tracking-wide text-slate-600";

function Campo({ id, rotulo, dica, children }: { id: string; rotulo: string; dica?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className={ROTULO}>
        {rotulo}
      </label>
      {children}
      {dica && <p className="text-[11px] text-slate-400">{dica}</p>}
    </div>
  );
}

function Secao({ titulo, subtitulo, children }: { titulo: string; subtitulo?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <p className="text-sm font-semibold text-slate-800">{titulo}</p>
      {subtitulo && <p className="text-xs text-slate-500">{subtitulo}</p>}
      <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

const Larga = ({ children }: { children: React.ReactNode }) => <div className="sm:col-span-2">{children}</div>;

const CAMPO_MINI =
  "h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-700 shadow-sm " +
  "focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-500";

/** Sugestão de valor mensal a partir do mesmo modelo de precificação da calculadora de vendas — só um palpite, sempre editável. */
function SimuladorValor({
  plano,
  modulos,
  onUsar,
  idPrefixo,
  abertoPorPadrao = false,
}: {
  plano: "" | Plano;
  modulos: ModuloOpcional[];
  onUsar: (valor: number) => void;
  idPrefixo: string;
  abertoPorPadrao?: boolean;
}) {
  const [aberto, setAberto] = useState(abertoPorPadrao);
  const [maquinasMonitoradas, setMaquinasMonitoradas] = useState(5);
  const [maquinasInspecionadas, setMaquinasInspecionadas] = useState(5);
  const [colaboradores, setColaboradores] = useState(30);
  const [fechandoNestaVisita, setFechandoNestaVisita] = useState(false);

  if (!aberto) {
    return (
      <button
        type="button"
        onClick={() => setAberto(true)}
        className="flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:text-blue-700"
      >
        <Calculator size={13} /> Simular valor
      </button>
    );
  }

  const resultado = simularValorMensal({ plano, modulos, maquinasMonitoradas, maquinasInspecionadas, colaboradores });
  const implantacao = calcularImplantacao(resultado.precoPlano, fechandoNestaVisita);

  return (
    <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-3">
      <div className="flex items-center justify-between">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-blue-700">
          <Calculator size={13} /> Simulador de valor
        </p>
        <button type="button" onClick={() => setAberto(false)} className="text-xs text-slate-400 hover:text-slate-600">
          Fechar
        </button>
      </div>
      {!plano && <p className="mt-1 text-[11px] text-amber-600">Nenhum plano escolhido ainda — simulando como Starter.</p>}

      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {modulos.includes("monitoramento") && (
          <div>
            <label htmlFor={`${idPrefixo}-sim-maquinas`} className="text-[11px] text-slate-500">Máq. monitoradas</label>
            <input
              id={`${idPrefixo}-sim-maquinas`}
              type="number"
              min={1}
              value={maquinasMonitoradas}
              onChange={(e) => setMaquinasMonitoradas(Math.max(1, Number(e.target.value) || 1))}
              className={CAMPO_MINI}
            />
          </div>
        )}
        {modulos.includes("inspecao") && (
          <div>
            <label htmlFor={`${idPrefixo}-sim-inspecao`} className="text-[11px] text-slate-500">Máq. inspecionadas</label>
            <input
              id={`${idPrefixo}-sim-inspecao`}
              type="number"
              min={1}
              value={maquinasInspecionadas}
              onChange={(e) => setMaquinasInspecionadas(Math.max(1, Number(e.target.value) || 1))}
              className={CAMPO_MINI}
            />
          </div>
        )}
        {modulos.includes("epi") && (
          <div>
            <label htmlFor={`${idPrefixo}-sim-colaboradores`} className="text-[11px] text-slate-500">Colaboradores</label>
            <input
              id={`${idPrefixo}-sim-colaboradores`}
              type="number"
              min={1}
              value={colaboradores}
              onChange={(e) => setColaboradores(Math.max(1, Number(e.target.value) || 1))}
              className={CAMPO_MINI}
            />
          </div>
        )}
      </div>

      <div className="mt-2.5 space-y-1 border-t border-blue-100 pt-2">
        {resultado.linhas.map((l) => (
          <div key={l.label} className="flex justify-between text-[11px] text-slate-600">
            <span>{l.label}</span>
            <span>R$ {l.valor.toFixed(2)}</span>
          </div>
        ))}
        {resultado.desconto && (
          <div className="flex justify-between text-[11px] font-medium text-emerald-600">
            <span>{resultado.desconto.label}</span>
            <span>- R$ {Math.abs(resultado.desconto.valor).toFixed(2)}</span>
          </div>
        )}
      </div>

      <div className="mt-2 flex items-center justify-between">
        <span className="text-sm font-bold text-slate-800">R$ {resultado.total.toFixed(2)}/mês</span>
        <button
          type="button"
          onClick={() => onUsar(resultado.total)}
          className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
        >
          Usar este valor
        </button>
      </div>

      <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-2">
        <label className="flex cursor-pointer items-center gap-2 text-[11px] font-medium text-amber-800">
          <input
            type="checkbox"
            checked={fechandoNestaVisita}
            onChange={(e) => setFechandoNestaVisita(e.target.checked)}
            className="size-3.5 rounded border-amber-300 accent-amber-600"
          />
          Fechando nesta visita (50% off na implantação)
        </label>
        <div className="mt-1 flex justify-between text-[11px] text-slate-600">
          <span>Implantação (taxa única — 1 mensalidade do plano)</span>
          <span className="font-semibold text-slate-800">R$ {implantacao.toFixed(2)}</span>
        </div>
      </div>

      <p className="mt-2 text-[10px] italic text-slate-400">
        Modelo de referência pra simulação comercial — ajuste livremente o campo de valor mensal depois. Monitoramento e
        Inspeção são sempre "sob consulta" pro cliente — o valor aqui é só norte interno.
      </p>
    </div>
  );
}

/** Campos de identificação e cobrança de uma empresa (cadastro e edição). Só dados do cliente, nada de operação. */
export function FormularioEmpresa({
  valores,
  onChange,
  desabilitado = false,
  comGestor = false,
  prefixo = "emp",
  simuladorAbertoPorPadrao = false,
}: Props) {
  const id = (nome: string) => `${prefixo}-${nome}`;

  return (
    <div className="space-y-4">
      <Secao titulo="Empresa">
        <Larga>
          <Campo id={id("nome")} rotulo="Nome fantasia *">
            <input
              id={id("nome")}
              value={valores.nome}
              onChange={(e) => onChange({ nome: e.target.value })}
              placeholder="Ex.: Metalúrgica Silva"
              maxLength={120}
              autoFocus
              disabled={desabilitado}
              className={CAMPO}
            />
          </Campo>
        </Larga>

        <Larga>
          <Campo id={id("razao")} rotulo="Razão social">
            <input
              id={id("razao")}
              value={valores.razao_social}
              onChange={(e) => onChange({ razao_social: e.target.value })}
              placeholder="Como aparece na nota fiscal"
              maxLength={160}
              disabled={desabilitado}
              className={CAMPO}
            />
          </Campo>
        </Larga>

        <Campo id={id("cnpj")} rotulo={valores.sem_cnpj ? "CNPJ" : "CNPJ *"}>
          <input
            id={id("cnpj")}
            inputMode="numeric"
            value={valores.sem_cnpj ? "" : valores.cnpj}
            onChange={(e) => onChange({ cnpj: mascaraCnpj(e.target.value) })}
            placeholder={valores.sem_cnpj ? "Cliente sem CNPJ" : "00.000.000/0000-00"}
            maxLength={18}
            disabled={desabilitado || valores.sem_cnpj}
            className={CAMPO}
          />
        </Campo>

        <div className="flex items-end pb-2.5">
          <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={valores.sem_cnpj}
              onChange={(e) => onChange({ sem_cnpj: e.target.checked, cnpj: e.target.checked ? "" : valores.cnpj })}
              disabled={desabilitado}
              className="size-4 rounded border-slate-300 accent-blue-600"
            />
            Cliente sem CNPJ
          </label>
        </div>

        <Campo id={id("cidade")} rotulo="Cidade">
          <input id={id("cidade")} value={valores.cidade} onChange={(e) => onChange({ cidade: e.target.value })} maxLength={80} disabled={desabilitado} className={CAMPO} />
        </Campo>

        <Campo id={id("uf")} rotulo="UF">
          <Select value={valores.uf || NENHUM} onValueChange={(v) => onChange({ uf: v === NENHUM ? "" : v })} disabled={desabilitado}>
            <SelectTrigger id={id("uf")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NENHUM}>Não informar</SelectItem>
              {UFS.map((uf) => (
                <SelectItem key={uf} value={uf}>
                  {uf}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Campo>
      </Secao>

      <Secao titulo="Contato e cobrança" subtitulo="Para falar com o cliente e enviar a cobrança">
        <Campo id={id("telefone")} rotulo="Telefone / WhatsApp">
          <input
            id={id("telefone")}
            type="tel"
            inputMode="tel"
            value={valores.telefone}
            onChange={(e) => onChange({ telefone: mascaraTelefone(e.target.value) })}
            placeholder="(11) 91234-5678"
            maxLength={15}
            disabled={desabilitado}
            className={CAMPO}
          />
        </Campo>

        <Campo id={id("email-cobranca")} rotulo="E-mail de cobrança">
          <input
            id={id("email-cobranca")}
            type="email"
            value={valores.email_cobranca}
            onChange={(e) => onChange({ email_cobranca: e.target.value })}
            placeholder="financeiro@empresa.com"
            maxLength={254}
            disabled={desabilitado}
            className={CAMPO}
          />
        </Campo>
      </Secao>

      <Secao titulo="Contrato">
        <Campo id={id("plano")} rotulo="Plano">
          <Select value={valores.plano || NENHUM} onValueChange={(v) => onChange({ plano: v === NENHUM ? "" : v })} disabled={desabilitado}>
            <SelectTrigger id={id("plano")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NENHUM}>Sem plano definido</SelectItem>
              {PLANOS.map((p) => {
                const faixa = FAIXAS_PLANO.find((f) => f.plano === p.valor)!;
                return (
                  <SelectItem key={p.valor} value={p.valor}>
                    {p.rotulo} — {faixa.licencasMin} a {faixa.licencasMax} licenças — R$ {faixa.preco}/mês
                    {faixa.destaque ? " (mais indicado)" : ""}
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
        </Campo>

        <Campo id={id("inicio")} rotulo="Início do contrato">
          <input
            id={id("inicio")}
            type="date"
            value={valores.inicio_contrato}
            onChange={(e) => onChange({ inicio_contrato: e.target.value })}
            disabled={desabilitado}
            className={CAMPO}
          />
        </Campo>

        <Campo id={id("valor-mensal")} rotulo="Valor mensal (R$)">
          <input
            id={id("valor-mensal")}
            type="number"
            inputMode="decimal"
            min={0}
            step="0.01"
            value={valores.valor_mensal}
            onChange={(e) => onChange({ valor_mensal: e.target.value })}
            placeholder="0,00"
            disabled={desabilitado}
            className={CAMPO}
          />
        </Campo>

        <Larga>
          <SimuladorValor
            plano={valores.plano as "" | Plano}
            modulos={valores.modulos}
            onUsar={(valor) => onChange({ valor_mensal: valor.toFixed(2) })}
            idPrefixo={prefixo}
            abertoPorPadrao={simuladorAbertoPorPadrao}
          />
        </Larga>

        <Larga>
          <Campo
            id={id("obs")}
            rotulo={valores.sem_cnpj ? "Observações internas *" : "Observações internas"}
            dica={valores.sem_cnpj ? "Explique por que o cliente não tem CNPJ." : "Só você vê. O cliente não tem acesso a este texto."}
          >
            <textarea
              id={id("obs")}
              value={valores.observacoes}
              onChange={(e) => onChange({ observacoes: e.target.value })}
              maxLength={1000}
              rows={3}
              disabled={desabilitado}
              placeholder="Ex.: desconto do piloto, combinado de pagamento..."
              className="w-full resize-none rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-700 shadow-sm placeholder:text-slate-400 hover:border-slate-300 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100 disabled:opacity-60"
            />
          </Campo>
        </Larga>
      </Secao>

      <Secao titulo="Módulos contratados" subtitulo="O que essa empresa tem acesso no sistema">
        <Larga>
          <div className="flex flex-col gap-2">
            {MODULOS_OPCIONAIS.map((m) => {
              const Icone = ICONE_MODULO[m.valor];
              const marcado = valores.modulos.includes(m.valor);
              return (
                <label
                  key={m.valor}
                  className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 shadow-sm hover:border-slate-300"
                >
                  <input
                    type="checkbox"
                    checked={marcado}
                    disabled={desabilitado}
                    onChange={(e) =>
                      onChange({
                        modulos: e.target.checked ? [...valores.modulos, m.valor] : valores.modulos.filter((v) => v !== m.valor),
                      })
                    }
                    className="size-4 rounded border-slate-300 accent-blue-600"
                  />
                  <Icone size={15} className="shrink-0 text-slate-500" />
                  <span className="flex-1">
                    {m.rotulo}
                    <span className="ml-1.5 text-xs text-slate-400">— {m.descricao}</span>
                  </span>
                </label>
              );
            })}
          </div>
        </Larga>
      </Secao>

      {comGestor && (
        <Secao titulo="Gestor da empresa" subtitulo="Quem vai administrar o sistema. Recebe uma senha temporária.">
          <Campo id={id("gestor-nome")} rotulo="Nome *">
            <input
              id={id("gestor-nome")}
              value={valores.gestor_nome}
              onChange={(e) => onChange({ gestor_nome: e.target.value })}
              placeholder="Nome de quem vai administrar"
              maxLength={150}
              disabled={desabilitado}
              className={CAMPO}
            />
          </Campo>

          <Campo id={id("gestor-telefone")} rotulo="Telefone / WhatsApp">
            <input
              id={id("gestor-telefone")}
              type="tel"
              inputMode="tel"
              value={valores.gestor_telefone}
              onChange={(e) => onChange({ gestor_telefone: mascaraTelefone(e.target.value) })}
              placeholder="(11) 91234-5678"
              maxLength={15}
              disabled={desabilitado}
              className={CAMPO}
            />
          </Campo>

          <Larga>
            <Campo id={id("gestor-email")} rotulo="E-mail (será o login) *">
              <input
                id={id("gestor-email")}
                type="email"
                value={valores.gestor_email}
                onChange={(e) => onChange({ gestor_email: e.target.value })}
                placeholder="gestor@empresa.com"
                maxLength={254}
                disabled={desabilitado}
                className={CAMPO}
              />
            </Campo>
          </Larga>
        </Secao>
      )}
    </div>
  );
}
