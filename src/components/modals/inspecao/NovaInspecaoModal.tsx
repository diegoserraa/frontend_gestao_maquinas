import { useEffect, useRef, useState } from "react";
import { Camera, Check, ChevronLeft, ChevronRight, ClipboardCheck, Loader2, Minus, X } from "lucide-react";

import { cn } from "@/lib/utils";
import { notify } from "@/lib/notify";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getModeloById, createInspecao, getStatusNovaInspecao } from "@/modules/inspecao/inspecaoService";
import { uploadInspecaoRespostaAttachment } from "@/modules/attachment/attachmentService";
import { normalizeAndCompressImage } from "@/lib/imageCompression";
import type { InspecaoModelo, RespostaInspecao } from "@/modules/inspecao/inspecaoTypes";

type Draft = { resposta: RespostaInspecao | null; observacao: string; foto: File | null };

type Props = {
  open: boolean;
  onClose: () => void;
  machineId: number;
  machineName: string;
  inspecaoAtivo?: boolean;
  inspecaoModeloId?: number | null;
};

const OPCOES: {
  valor: RespostaInspecao;
  label: string;
  icon: typeof Check;
  corAtivo: string;
  corInativo: string;
}[] = [
  { valor: "ok", label: "OK", icon: Check, corAtivo: "bg-emerald-600 text-white border-emerald-600 shadow-emerald-200", corInativo: "text-emerald-600" },
  { valor: "nao_ok", label: "NÃO OK", icon: X, corAtivo: "bg-red-600 text-white border-red-600 shadow-red-200", corInativo: "text-red-600" },
  { valor: "nao_se_aplica", label: "N/A", icon: Minus, corAtivo: "bg-slate-600 text-white border-slate-600 shadow-slate-200", corInativo: "text-slate-400" },
];

const ACCENT_BORDA: Record<string, string> = {
  ok: "border-l-emerald-400",
  nao_ok: "border-l-red-400",
  nao_se_aplica: "border-l-slate-300",
};

function respostaCompleta(d: Draft, fotoObrigatoria: boolean) {
  if (!d.resposta) return false;
  if (fotoObrigatoria && d.resposta === "nao_ok" && !d.foto) return false;
  return true;
}

function ItemChecklist({
  numero,
  pergunta,
  draft,
  fotoObrigatoria,
  onChange,
}: {
  numero: number;
  pergunta: string;
  draft: Draft;
  fotoObrigatoria: boolean;
  onChange: (d: Draft) => void;
}) {
  const inputFotoRef = useRef<HTMLInputElement>(null);
  const fotoUrl = draft.foto ? URL.createObjectURL(draft.foto) : null;
  const fotoFaltando = fotoObrigatoria && draft.resposta === "nao_ok" && !draft.foto;

  async function selecionarFoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const comprimido = await normalizeAndCompressImage(file);
    onChange({ ...draft, foto: comprimido });
    e.target.value = "";
  }

  return (
    <div
      className={cn(
        "rounded-2xl border border-l-4 border-slate-200 bg-white p-4 shadow-sm transition-colors",
        draft.resposta ? ACCENT_BORDA[draft.resposta] : "border-l-slate-200"
      )}
    >
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[11px] font-bold text-slate-500">
          {numero}
        </span>
        <p className="text-sm font-medium leading-snug text-slate-800">{pergunta}</p>
      </div>

      <div className="mt-3.5 grid grid-cols-3 gap-2">
        {OPCOES.map((op) => {
          const Icone = op.icon;
          const ativo = draft.resposta === op.valor;
          return (
            <button
              key={op.valor}
              type="button"
              onClick={() => onChange({ ...draft, resposta: op.valor })}
              className={cn(
                "flex h-12 flex-col items-center justify-center gap-0.5 rounded-xl border text-xs font-semibold transition-all",
                ativo ? cn(op.corAtivo, "shadow-md") : cn("border-slate-200 bg-white hover:border-slate-300", op.corInativo)
              )}
            >
              <Icone size={15} />
              {op.label}
            </button>
          );
        })}
      </div>

      {draft.resposta === "nao_ok" && (
        <div className="mt-3 animate-in fade-in slide-in-from-top-1 space-y-2.5 duration-200">
          <textarea
            value={draft.observacao}
            onChange={(e) => onChange({ ...draft, observacao: e.target.value })}
            placeholder="O que está errado? (opcional)"
            rows={2}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 outline-none focus:border-red-400"
          />

          {fotoUrl ? (
            <div className="relative inline-block">
              <img src={fotoUrl} alt="Foto do problema" className="h-20 w-20 rounded-xl border border-slate-200 object-cover" />
              <button
                type="button"
                onClick={() => onChange({ ...draft, foto: null })}
                className="absolute -right-2 -top-2 flex size-6 items-center justify-center rounded-full bg-slate-800 text-white shadow"
              >
                <X size={13} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => inputFotoRef.current?.click()}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-xl border border-dashed px-3 py-2 text-xs font-medium",
                fotoFaltando
                  ? "border-red-300 text-red-600 hover:border-red-400"
                  : "border-slate-300 text-slate-500 hover:border-blue-300 hover:text-blue-600"
              )}
            >
              <Camera size={14} /> {fotoObrigatoria ? "Adicionar foto (obrigatória)" : "Adicionar foto"}
            </button>
          )}
          <input
            ref={inputFotoRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={selecionarFoto}
            className="hidden"
          />
        </div>
      )}
    </div>
  );
}

function CabecalhoProgresso({ passo, total, drafts }: { passo: number; total: number; drafts: Draft[] }) {
  const ok = drafts.filter((d) => d.resposta === "ok").length;
  const naoOk = drafts.filter((d) => d.resposta === "nao_ok").length;
  const na = drafts.filter((d) => d.resposta === "nao_se_aplica").length;

  return (
    <div className="mt-3">
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className="h-full rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 transition-all duration-300"
          style={{ width: `${((passo + 1) / total) * 100}%` }}
        />
      </div>
      <div className="mt-1.5 flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-slate-500">
          Pergunta {passo + 1} de {total}
        </p>
        {(ok > 0 || naoOk > 0 || na > 0) && (
          <div className="flex items-center gap-2 text-[11px] font-semibold tabular-nums">
            {ok > 0 && (
              <span className="inline-flex items-center gap-0.5 text-emerald-600">
                <Check size={11} /> {ok}
              </span>
            )}
            {naoOk > 0 && (
              <span className="inline-flex items-center gap-0.5 text-red-600">
                <X size={11} /> {naoOk}
              </span>
            )}
            {na > 0 && (
              <span className="inline-flex items-center gap-0.5 text-slate-400">
                <Minus size={11} /> {na}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/** Preenchimento de um checklist de inspeção, aberto a partir do botão
 * "Nova inspeção" na página da máquina — um modal de verdade, por cima da
 * própria tela da máquina (mesma convenção do resto do sistema, ex.:
 * OrdemServicoModal), não uma rota separada caindo numa página em branco.
 *
 * Passo a passo (uma pergunta por vez, Voltar/Avançar), mesmo padrão de
 * wizard do NovaMaquinaWizard. Só avança quando o item atual estiver
 * respondido (e com foto, se for obrigatória NAQUELE item específico —
 * configurável pergunta a pergunta no modelo, não um toggle do checklist
 * inteiro); "Enviar" só existe no último passo, com tudo já respondido.
 * Sem rascunho/parcial de propósito: envia tudo de uma vez no final.
 *
 * No celular o próprio Dialog vira tela cheia (mais espaço útil de toque),
 * no desktop é um modal de tamanho normal — mesmo componente, só a
 * moldura muda, sempre por cima da tela de onde foi aberto. */
export function NovaInspecaoModal({ open, onClose, machineId, machineName, inspecaoAtivo, inspecaoModeloId }: Props) {
  const [isMobile, setIsMobile] = useState(false);
  const [modelo, setModelo] = useState<InspecaoModelo | null>(null);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [passo, setPasso] = useState(0);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState<{ fotosComFalha: number; osAbertas: number } | null>(null);

  useEffect(() => {
    // < 1024 (não só "sm") de propósito: quem preenche um checklist andando
    // pela fábrica normalmente está com celular OU tablet na mão, os dois
    // se beneficiam do modo tela cheia/touch — o modal menor fica reservado
    // pra quem realmente está sentado num desktop revisando pelo navegador
    const handleResize = () => setIsMobile(window.innerWidth < 1024);
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    if (!open) return;

    // reseta tudo a cada abertura — sem rascunho entre uma inspeção e outra
    setPasso(0);
    setEnviado(null);
    setErro(null);
    setAviso(null);
    setModelo(null);
    setDrafts([]);

    if (!inspecaoAtivo) {
      setErro("A Inspeção não está ativa nessa máquina.");
      setCarregando(false);
      return;
    }
    if (!inspecaoModeloId) {
      // acontece quando o modelo que essa máquina usava foi excluído — a
      // Inspeção continua "ativa", só falta escolher outro modelo
      setErro("Essa máquina está sem um modelo de checklist escolhido. Peça pra alguém com acesso configurar um na aba \"Máquinas\" do módulo de Inspeção.");
      setCarregando(false);
      return;
    }

    setCarregando(true);
    (async () => {
      try {
        // pendência (item reprovado com O.S. ainda aberta) bloqueia de vez —
        // nem chega a carregar o checklist; "já feita esse mês" só avisa
        const status = await getStatusNovaInspecao(machineId);
        if (status.pendencia) {
          setErro(
            `Essa máquina tem um item reprovado ainda não corrigido — "${status.pendencia.pergunta}" (O.S. #${status.pendencia.ordem_servico_id}, ${status.pendencia.os_status}). Resolva essa O.S. antes de inspecionar de novo.`
          );
          return;
        }
        if (status.ja_feita_no_mes_em) {
          const data = new Date(status.ja_feita_no_mes_em).toLocaleDateString("pt-BR");
          setAviso(`Essa máquina já teve uma inspeção sem pendências este mês (${data}). Você pode continuar mesmo assim.`);
        }

        const m = await getModeloById(inspecaoModeloId);
        setModelo(m);
        setDrafts(m.itens.map(() => ({ resposta: null, observacao: "", foto: null })));
      } catch (e) {
        setErro(e instanceof Error ? e.message : "Erro ao carregar o checklist");
      } finally {
        setCarregando(false);
      }
    })();
  }, [open, machineId, inspecaoAtivo, inspecaoModeloId]);

  const total = modelo?.itens.length ?? 0;
  const ultimoPasso = passo === total - 1;
  const fotoObrigatoriaPasso = !!modelo?.itens[passo]?.foto_obrigatoria;
  const passoAtualCompleto = drafts[passo] ? respostaCompleta(drafts[passo], fotoObrigatoriaPasso) : false;
  const todosCompletos = drafts.every((d, i) => respostaCompleta(d, !!modelo?.itens[i]?.foto_obrigatoria));
  const mostrandoFormulario = !carregando && !erro && !enviado;

  async function enviar() {
    if (!modelo || !todosCompletos) return;

    setEnviando(true);
    try {
      const inspecao = await createInspecao({
        maquina_id: machineId,
        modelo_id: modelo.id,
        respostas: modelo.itens.map((item, i) => ({
          pergunta: item.pergunta,
          resposta: drafts[i].resposta!,
          observacao: drafts[i].observacao.trim() || undefined,
        })),
      });

      let fotosComFalha = 0;
      for (let i = 0; i < drafts.length; i++) {
        const foto = drafts[i].foto;
        const respostaId = inspecao.respostas?.[i]?.id;
        if (!foto || !respostaId) continue;
        try {
          await uploadInspecaoRespostaAttachment(respostaId, foto);
        } catch {
          fotosComFalha++;
        }
      }

      // quando o modelo tem "abrir O.S. automaticamente" ligado, o backend
      // já volta com ordem_servico_id preenchido nas respostas reprovadas
      const osAbertas = inspecao.respostas?.filter((r) => r.ordem_servico_id).length ?? 0;

      setEnviado({ fotosComFalha, osAbertas });
    } catch (e) {
      notify.error(e instanceof Error ? e.message : "Erro ao enviar inspeção");
    } finally {
      setEnviando(false);
    }
  }

  const corpo = carregando ? (
    <div className="flex items-center justify-center gap-2 py-16 text-slate-400">
      <Loader2 size={16} className="animate-spin" />
      <span className="text-sm">Carregando checklist...</span>
    </div>
  ) : erro ? (
    <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{erro}</div>
  ) : enviado ? (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
        <Check size={24} />
      </span>
      <p className="font-semibold text-emerald-800">Inspeção enviada com sucesso.</p>
      {enviado.osAbertas > 0 && (
        <p className="text-xs text-amber-700">
          {enviado.osAbertas === 1
            ? "1 O.S. corretiva foi aberta automaticamente pro item reprovado."
            : `${enviado.osAbertas} O.S. corretivas foram abertas automaticamente pros itens reprovados.`}
        </p>
      )}
      {enviado.fotosComFalha > 0 && (
        <p className="text-xs text-amber-700">
          {enviado.fotosComFalha} foto(s) não foram enviadas, mas a inspeção já está salva.
        </p>
      )}
      <button
        type="button"
        onClick={onClose}
        className="mt-1 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2 text-sm font-medium text-white"
      >
        Fechar
      </button>
    </div>
  ) : (
    modelo &&
    drafts[passo] && (
      <div className="space-y-3">
        {aviso && passo === 0 && (
          <p className="rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs text-blue-700">{aviso}</p>
        )}
        <ItemChecklist
          key={modelo.itens[passo].id ?? passo}
          numero={passo + 1}
          pergunta={modelo.itens[passo].pergunta}
          draft={drafts[passo]}
          fotoObrigatoria={fotoObrigatoriaPasso}
          onChange={(d) => setDrafts((prev) => prev.map((x, idx) => (idx === passo ? d : x)))}
        />
      </div>
    )
  );

  const botaoVoltarPasso = (
    <button
      type="button"
      onClick={() => setPasso((p) => Math.max(0, p - 1))}
      disabled={passo === 0}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-600 hover:border-slate-300 disabled:cursor-not-allowed disabled:opacity-40",
        isMobile ? "h-12" : "h-9"
      )}
    >
      <ChevronLeft size={16} /> Voltar
    </button>
  );

  const botaoAvancarOuEnviar = ultimoPasso ? (
    <button
      type="button"
      onClick={enviar}
      disabled={enviando || !todosCompletos}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-sm font-semibold text-white shadow-sm shadow-blue-200 disabled:opacity-60 disabled:shadow-none",
        isMobile ? "h-12 flex-1" : "h-9 px-4"
      )}
    >
      {enviando ? <Loader2 size={16} className="animate-spin" /> : null}
      Enviar
    </button>
  ) : (
    <button
      type="button"
      onClick={() => setPasso((p) => Math.min(total - 1, p + 1))}
      disabled={!passoAtualCompleto}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-sm font-semibold text-white shadow-sm shadow-blue-200 disabled:opacity-60 disabled:shadow-none",
        isMobile ? "h-12 flex-1" : "h-9 px-4"
      )}
    >
      Próxima <ChevronRight size={16} />
    </button>
  );

  if (isMobile) {
    return (
      <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
        <DialogContent
          showCloseButton={false}
          className="fixed inset-0 top-0 left-0 flex h-[100dvh] w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none border-0 p-0"
        >
          <DialogHeader className="shrink-0 flex-row items-center gap-3 space-y-0 border-b bg-gradient-to-b from-slate-50/80 to-white px-4 py-3 text-left sm:px-6">
            <div className="mx-auto flex w-full max-w-xl items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="flex size-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                aria-label="Cancelar e voltar pra máquina"
              >
                <ChevronLeft size={18} />
              </button>
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-sm shadow-blue-200">
                <ClipboardCheck size={16} />
              </span>
              <div className="min-w-0 flex-1">
                <DialogTitle className="truncate text-left text-sm font-semibold text-slate-900">Nova inspeção</DialogTitle>
                <DialogDescription className="truncate text-left text-xs text-slate-500">{machineName}</DialogDescription>
              </div>
            </div>
          </DialogHeader>

          {mostrandoFormulario && total > 0 && (
            <div className="shrink-0 border-b border-slate-100 bg-white px-4 pb-3 pt-1 sm:px-6">
              <div className="mx-auto w-full max-w-xl">
                <CabecalhoProgresso passo={passo} total={total} drafts={drafts} />
              </div>
            </div>
          )}

          <div className="min-h-0 flex-1 overflow-y-auto bg-slate-50 p-4 sm:px-6">
            <div className="mx-auto w-full max-w-xl">{corpo}</div>
          </div>

          {mostrandoFormulario && (
            <div className="shrink-0 border-t border-slate-200 bg-white p-3 sm:px-6">
              <div className="mx-auto flex w-full max-w-xl items-center justify-between gap-2">
                {botaoVoltarPasso}
                {botaoAvancarOuEnviar}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="flex max-h-[85vh] w-[95vw] flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:w-full sm:max-w-lg">
        <DialogHeader className="shrink-0 border-b bg-gradient-to-b from-slate-50/80 to-white px-6 pb-4 pt-6 text-left">
          <div className="flex items-center gap-3 pr-8">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-sm shadow-blue-200">
              <ClipboardCheck size={20} />
            </span>
            <div className="min-w-0">
              <DialogTitle className="text-left text-lg font-semibold">Nova inspeção</DialogTitle>
              <DialogDescription className="text-left text-sm text-slate-500">{machineName}</DialogDescription>
            </div>
          </div>
          {mostrandoFormulario && total > 0 && <CabecalhoProgresso passo={passo} total={total} drafts={drafts} />}
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto bg-slate-50/40 px-6 py-4">{corpo}</div>

        {mostrandoFormulario && (
          <DialogFooter className="shrink-0 flex-row justify-between border-t bg-white px-6 py-3">
            {botaoVoltarPasso}
            {botaoAvancarOuEnviar}
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
