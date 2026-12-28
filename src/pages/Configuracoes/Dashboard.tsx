import { useEffect, useState } from "react";
import { Check, Loader2, Save } from "lucide-react";

import { notify } from "@/lib/notify";
import { usePermissoes } from "@/modules/permissoes/usePermissoes";
import { getDashboardWidgets, salvarDashboardWidgets } from "@/modules/conta/contaService";
import { CATALOGO_WIDGETS_DASHBOARD, type ModuloDashboard } from "@/modules/dashboardGestor/dashboardWidgetsCatalogo";

/**
 * "Qual dashboard faz mais sentido pra mim" — cada pessoa escolhe quais
 * módulos (dentre os que a empresa contratou) quer ver na tela inicial.
 * Pensado pra quem usa o sistema pra uma coisa só (ex.: segurança do
 * trabalho só olha Inspeção + EPI) não precisar rolar por métricas que não
 * são da função dela.
 */
export default function ConfiguracoesDashboard() {
  const { temModulo } = usePermissoes();
  const disponiveis = CATALOGO_WIDGETS_DASHBOARD.filter((w) => temModulo(w.modulo));

  const [selecionados, setSelecionados] = useState<Set<ModuloDashboard> | null>(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    let ativo = true;

    getDashboardWidgets()
      .then((modulos) => ativo && setSelecionados(new Set(modulos as ModuloDashboard[])))
      .catch((e) => notify.error(e instanceof Error ? e.message : "Erro ao carregar suas preferências"));

    return () => {
      ativo = false;
    };
  }, []);

  function alternar(modulo: ModuloDashboard) {
    setSelecionados((atual) => {
      if (!atual) return atual;
      const novo = new Set(atual);
      if (novo.has(modulo)) novo.delete(modulo);
      else novo.add(modulo);
      return novo;
    });
  }

  async function salvar() {
    if (!selecionados) return;

    setSalvando(true);
    try {
      const salvo = await salvarDashboardWidgets([...selecionados]);
      setSelecionados(new Set(salvo as ModuloDashboard[]));
      notify.success("Preferência de dashboard salva");
    } catch (e) {
      notify.error(e instanceof Error ? e.message : "Erro ao salvar");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="space-y-5 md:space-y-6">
      <div>
        <h1 className="text-xl md:text-2xl font-semibold text-slate-800">Configurações</h1>
        <p className="text-xs md:text-sm text-slate-500">Preferências pessoais — valem só pra sua conta</p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
        <h2 className="text-base font-bold text-slate-800">Dashboard</h2>
        <p className="mt-1 text-sm text-slate-500">
          Escolha quais módulos aparecem no seu dashboard, entre os que a empresa contratou. Cada pessoa configura o
          próprio — dá pra um gestor acompanhar só Manutenção enquanto outro, de segurança do trabalho, acompanha só
          Inspeção e EPI.
        </p>

        {selecionados === null ? (
          <div className="mt-6 flex items-center gap-2 text-sm text-slate-400">
            <Loader2 size={16} className="animate-spin" /> Carregando...
          </div>
        ) : disponiveis.length === 0 ? (
          <p className="mt-6 text-sm text-slate-400">Nenhum módulo contratado ainda.</p>
        ) : (
          <>
            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {disponiveis.map((w) => {
                const marcado = selecionados.has(w.modulo);
                return (
                  <button
                    key={w.modulo}
                    type="button"
                    onClick={() => alternar(w.modulo)}
                    aria-pressed={marcado}
                    className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-colors ${
                      marcado
                        ? "border-blue-300 bg-blue-50/60"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                        marcado ? "border-blue-600 bg-blue-600 text-white" : "border-slate-300 bg-white"
                      }`}
                    >
                      {marcado && <Check size={13} strokeWidth={3} />}
                    </span>
                    <span className="min-w-0">
                      <span className="flex items-center gap-1.5 text-sm font-bold text-slate-800">
                        <w.icon size={15} className="shrink-0 text-slate-500" />
                        {w.titulo}
                      </span>
                      <span className="mt-0.5 block text-xs text-slate-500">{w.descricao}</span>
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={salvar}
              disabled={salvando}
              className="mt-5 flex h-10 items-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-60"
            >
              {salvando ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
              Salvar
            </button>
          </>
        )}
      </div>
    </div>
  );
}
