import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { FileText, ListChecks, ClipboardX } from "lucide-react";

import type { OrdemServico, Tecnico } from "@/modules/ordemServico/ordemServicoType";
import {
  getOrdemServicoById,
  getMachineById,
  listarTecnicos,
} from "@/modules/ordemServico/ordemServicoService";
import { LogoNome } from "@/components/brand/Logo";

import { getUser } from "@/modules/login/loginStorage";
import type { UserRole } from "@/modules/login/loginType";

import { OSHeader } from "./../../modules/ordemServico/ordemServicoDetails/OSHeader";
import { OSSummaryCards } from "../../modules/ordemServico/ordemServicoDetails/OSSummaryCards";
import { OSActions } from "../../modules/ordemServico/ordemServicoDetails/OSActions";
import { PausaBanner } from "../../modules/ordemServico/ordemServicoDetails/PausaBanner";
import { OSPhotosGallery } from "../../modules/ordemServico/ordemServicoDetails/OSPhotosGallery";
import { OSMateriais } from "../../modules/ordemServico/ordemServicoDetails/OSMateriais";
import { OSSugestaoIA } from "../../modules/ordemServico/ordemServicoDetails/OSSugestaoIA";
import { formatDateTime, getStatusStyle } from "../../modules/ordemServico/ordemServicoDetails/osDetailsHelpers";
import { baixarOrdemServicoCompleta } from "../../modules/ordemServico/ordemServicoDetails/osDownload";

// Mesma estrutura (sem max-w/padding extra) da tela carregada, logo abaixo —
// senão o conteúdo real "pula" pra uma largura diferente assim que termina de
// carregar (o <main> do MainLayout já dá o padding da página; aqui não é pra
// somar outro por cima nem travar numa largura máxima que a tela real não tem).
function DetailsSkeleton() {
  return (
    <div className="space-y-4 w-full max-w-full overflow-x-hidden">
      <div
        className="
          bg-white
          rounded-2xl
          border border-slate-200
          shadow-sm
          overflow-hidden
        "
      >
        {/* HEADER */}
        <div className="p-6 sm:p-8 animate-pulse">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="space-y-3 flex-1">
              <div className="h-4 w-24 rounded-full bg-slate-200" />
              <div className="h-8 w-80 max-w-full rounded-xl bg-slate-200" />
              <div className="h-4 w-56 rounded-xl bg-slate-100" />
            </div>

            <div className="flex gap-3">
              <div className="h-10 w-28 rounded-xl bg-slate-200" />
              <div className="h-10 w-28 rounded-xl bg-slate-200" />
            </div>
          </div>
        </div>

        {/* KPIS */}
        <div className="border-t border-slate-100 p-5 sm:p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => (
              <div
                key={i}
                className="rounded-2xl border border-slate-200 p-4 animate-pulse"
              >
                <div className="h-4 w-24 bg-slate-200 rounded mb-3" />
                <div className="h-8 w-20 bg-slate-300 rounded" />
              </div>
            ))}
          </div>
        </div>

        {/* AÇÕES */}
        <div className="border-t border-slate-100 p-5 sm:p-6">
          <div className="flex flex-wrap gap-3 animate-pulse">
            {[...Array(4)].map((_, i) => (
              <div
                key={i}
                className="h-10 w-32 rounded-xl bg-slate-200"
              />
            ))}
          </div>
        </div>

        {/* DESCRIÇÃO + RESOLUÇÃO */}
        <div className="grid grid-cols-1 xl:grid-cols-2 border-t border-slate-100">
          {[1, 2].map((item) => (
            <div
              key={item}
              className={`
                p-6 animate-pulse
                ${item === 2 ? "border-t xl:border-t-0 xl:border-l border-slate-100" : ""}
              `}
            >
              <div className="flex items-start gap-3 mb-5">
                <div className="h-10 w-10 rounded-2xl bg-slate-200" />

                <div className="space-y-2 flex-1">
                  <div className="h-5 w-48 bg-slate-200 rounded" />
                  <div className="h-3 w-32 bg-slate-100 rounded" />
                </div>
              </div>

              <div className="space-y-3">
                <div className="h-4 w-full bg-slate-100 rounded" />
                <div className="h-4 w-full bg-slate-100 rounded" />
                <div className="h-4 w-5/6 bg-slate-100 rounded" />
                <div className="h-4 w-4/6 bg-slate-100 rounded" />
              </div>
            </div>
          ))}
        </div>

        {/* GALERIA */}
        <div className="border-t border-slate-100 p-5 sm:p-6 animate-pulse">
          <div className="h-6 w-40 bg-slate-200 rounded mb-5" />

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {[...Array(5)].map((_, i) => (
              <div
                key={i}
                className="aspect-square rounded-2xl bg-slate-200"
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function OrdemServicoDetails() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [os, setOs] = useState<OrdemServico | null>(null);
  const [maquinaNome, setMaquinaNome] = useState<string | undefined>();
  const [tecnicos, setTecnicos] = useState<Tecnico[]>([]);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState(false);
  const [baixando, setBaixando] = useState(false);

  const usuario = getUser();
  const userRole: UserRole = usuario?.role ?? "OPERADOR";
  const userId = usuario?.id ?? 0;

  const carregar = useCallback(async () => {
    if (!id || Number.isNaN(Number(id))) return;

    setLoading(true);
    setErro(false);

    try {
      const osData = await getOrdemServicoById(Number(id));
      setOs(osData);

      const [maquina, listaTecnicos] = await Promise.allSettled([
        osData?.maquina_id ? getMachineById(osData.maquina_id) : Promise.resolve(null),
        listarTecnicos(),
      ]);

      if (maquina.status === "fulfilled" && maquina.value) {
        setMaquinaNome(maquina.value.nome ?? undefined);
      }

      if (listaTecnicos.status === "fulfilled") {
        setTecnicos(listaTecnicos.value ?? []);
      }
    } catch (error) {
      console.error("Erro ao carregar ordem de serviço:", error);
      setErro(true);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  function handleRefresh(nextStatus?: string) {
    if (nextStatus) {
      setOs((atual) => (atual ? { ...atual, status: nextStatus } : atual));
    }
    carregar();
  }

  async function handleBaixarCompleto() {
    if (!os || baixando) return;

    setBaixando(true);
    const tecnicoNome = tecnicos.find((t) => t.id === os.id_tecnico)?.nome;

    toast.promise(
      baixarOrdemServicoCompleta({ os, maquinaNome, tecnicoNome }).finally(() => setBaixando(false)),
      {
        loading: "Preparando o arquivo...",
        success: "Download pronto.",
        error: "Não foi possível gerar o arquivo. Tente de novo.",
      }
    );
  }

  if (loading) return <DetailsSkeleton />;

  if (erro || !os) {
    return (
      <div className="min-h-screen bg-slate-50 p-4 md:p-6 flex items-center justify-center">
        <div className="bg-white rounded-2xl border border-slate-200 p-8 flex flex-col items-center gap-3 text-center max-w-sm">
          <div className="h-12 w-12 rounded-2xl bg-red-50 text-red-500 flex items-center justify-center">
            <ClipboardX size={22} />
          </div>
          <p className="font-medium text-slate-700">Ordem de serviço não encontrada</p>
          <p className="text-sm text-slate-400">
            Ela pode ter sido removida ou o link está incorreto.
          </p>
          <button
            onClick={() => navigate(-1)}
            className="mt-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition"
          >
            Voltar
          </button>
        </div>
      </div>
    );
  }

  const tecnicoAtual = tecnicos.find((t) => t.id === os.id_tecnico);
  const statusUpper = String(os.status ?? "").toUpperCase();
  const statusStyle = getStatusStyle(os.status);

 return (
  <div className="space-y-4 w-full max-w-full overflow-x-hidden">
    {/*
      Cabeçalho de identificação do papel: só aparece na impressão (menu, botões etc. já saem).
      Não depende do cabeçalho automático do navegador (data/título) — aquele é opcional e o
      usuário pode desativá-lo na caixa de impressão, então o documento carrega a própria marca.
    */}
    <div className="hidden print:flex items-center justify-between mb-4 pb-3 border-b border-slate-200">
      <div className="flex items-center gap-2">
        <LogoNome className="text-base" />
      </div>
      <p className="text-xs text-slate-500">
        Impresso em {formatDateTime(new Date().toISOString())}
      </p>
    </div>

    <div
      className="
        bg-white rounded-2xl border border-slate-200 shadow-sm
        overflow-hidden
        print:border-0 print:shadow-none print:rounded-none
      "
    >
      <OSHeader
        os={os}
        maquinaNome={maquinaNome}
        onBack={() => navigate(-1)}
        onImprimir={() => window.print()}
        onBaixarCompleto={handleBaixarCompleto}
        baixando={baixando}
      />

      <div className="border-t border-slate-100">
        <OSSummaryCards
          os={os}
          tecnicoNome={tecnicoAtual?.nome}
        />
      </div>

      {statusUpper === "PAUSADA" && (
        <div className="border-t border-slate-100 p-3 sm:p-4">
          <PausaBanner os={os} />
        </div>
      )}

      {/* ações (iniciar, atribuir, finalizar...) não fazem sentido numa cópia em papel */}
      <div
        className={`
          print:hidden
          border-t border-slate-100
          bg-gradient-to-r
          from-blue-50/50
          via-white
          to-indigo-50/40
          ${statusStyle.tint}
        `}
      >
        <OSActions
          os={os}
          userRole={userRole}
          userId={userId}
          tecnicos={tecnicos}
          onRefresh={handleRefresh}
        />
      </div>

      {/* DESCRIÇÃO + RESOLUÇÃO */}
      <div className="grid grid-cols-1 xl:grid-cols-2 border-t border-slate-100 items-stretch">
        <div className="p-5 sm:p-6 bg-gradient-to-br from-blue-50/60 to-transparent">
          <div className="flex items-start gap-3 mb-4">
            <div className="h-10 w-10 rounded-2xl bg-blue-100 flex items-center justify-center shadow-sm">
              <FileText size={18} className="text-blue-600" />
            </div>

            <div>
              <h2 className="font-semibold text-slate-800">
                Descrição da Solicitação
              </h2>
              <p className="text-xs text-slate-500">
                Informações registradas pelo operador
              </p>
            </div>
          </div>

          <p className="text-sm leading-7 text-slate-700 whitespace-pre-wrap">
            {os.descricao || "Nenhuma descrição informada."}
          </p>
        </div>

        <div
  className={`border-t xl:border-t-0 xl:border-l border-slate-100 p-5 sm:p-6 ${
    statusUpper === "CANCELADA"
      ? "bg-gradient-to-br from-red-50/70 to-transparent"
      : "bg-gradient-to-br from-emerald-50/50 to-transparent"
  }`}
>
  <div className="flex items-start gap-3 mb-4">
    <div
      className={`h-10 w-10 rounded-2xl flex items-center justify-center shadow-sm ${
        statusUpper === "CANCELADA"
          ? "bg-red-100"
          : "bg-emerald-100"
      }`}
    >
      <ListChecks
        size={18}
        className={
          statusUpper === "CANCELADA"
            ? "text-red-600"
            : "text-emerald-600"
        }
      />
    </div>

    <div>
      <h2 className="font-semibold text-slate-800">
        {statusUpper === "CANCELADA"
          ? "Motivo do Cancelamento"
          : "Resolução Aplicada"}
      </h2>

      <p className="text-xs text-slate-500">
        {statusUpper === "CANCELADA"
          ? "Justificativa registrada pelo gestor"
          : "Informações registradas pelo técnico"}
      </p>
    </div>
  </div>

  <p className="text-sm leading-7 text-slate-700 whitespace-pre-wrap">
    {statusUpper === "CANCELADA"
      ? os.motivo_cancelamento || "Nenhum motivo informado."
      : os.resolucao || "Ainda não finalizada."}
  </p>

  {statusUpper === "CANCELADA" && os.data_cancelamento && (
    <div className="mt-4 inline-flex items-center px-3 py-1.5 rounded-full bg-red-100 text-red-700 text-xs font-semibold">
      Cancelada em {formatDateTime(os.data_cancelamento)}
    </div>
  )}

  {statusUpper !== "CANCELADA" && os.data_resolucao && (
    <div className="mt-4 inline-flex items-center px-3 py-1.5 rounded-full bg-emerald-100 text-emerald-700 text-xs font-semibold">
      Finalizada em {formatDateTime(os.data_resolucao)}
    </div>
  )}
</div>
      </div>

      {statusUpper !== "FINALIZADA" && statusUpper !== "CANCELADA" && (
        <div className="print:hidden border-t border-slate-100">
          <OSSugestaoIA osId={os.id} />
        </div>
      )}

      <div className="print:hidden border-t border-slate-100 bg-slate-50/50">
        <OSPhotosGallery osId={os.id} />
      </div>

      <div className="print:hidden border-t border-slate-100">
        <OSMateriais osId={os.id} />
      </div>
    </div>
  </div>
);
}
