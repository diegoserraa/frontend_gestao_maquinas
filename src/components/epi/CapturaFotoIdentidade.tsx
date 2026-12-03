import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { Camera, RotateCcw } from "lucide-react";

export type CapturaFotoIdentidadeHandle = {
  /** `null` enquanto não tiver capturado nada. */
  obterDataUrl: () => string | null;
};

type Props = {
  className?: string;
  onMudar?: (temFoto: boolean) => void;
};

/** Foto tirada NA HORA da entrega (câmera frontal, "selfie" de quem está
 * recebendo), pra ficar ao lado da assinatura — reforça quem assinou.
 * Diferente da foto de PERFIL do colaborador: essa é capturada ao vivo a
 * cada entrega, não escolhida de um arquivo. */
export const CapturaFotoIdentidade = forwardRef<CapturaFotoIdentidadeHandle, Props>(function CapturaFotoIdentidade(
  { className, onMudar },
  ref
) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [capturada, setCapturada] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);

  async function iniciarCamera() {
    setErro(null);
    setCarregando(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
    } catch {
      setErro("Não foi possível acessar a câmera. Verifique a permissão.");
    } finally {
      setCarregando(false);
    }
  }

  function pararCamera() {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }

  useEffect(() => {
    iniciarCamera();
    return () => pararCamera();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function capturar() {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
    setCapturada(dataUrl);
    onMudar?.(true);
    pararCamera();
  }

  function refazer() {
    setCapturada(null);
    onMudar?.(false);
    iniciarCamera();
  }

  useImperativeHandle(ref, () => ({
    obterDataUrl: () => capturada,
  }));

  return (
    <div className={className}>
      <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-900">
        {capturada ? (
          <img src={capturada} alt="Foto da entrega" className="h-40 w-full object-cover sm:h-48" />
        ) : (
          <>
            <video ref={videoRef} playsInline muted className="h-40 w-full scale-x-[-1] object-cover sm:h-48" />
            {carregando && (
              <div className="absolute inset-0 flex items-center justify-center text-sm text-white/70">Abrindo câmera...</div>
            )}
            {erro && (
              <div className="absolute inset-0 flex items-center justify-center bg-slate-900 px-4 text-center text-xs text-red-300">{erro}</div>
            )}
          </>
        )}
      </div>

      {capturada ? (
        <button
          type="button"
          onClick={refazer}
          className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-500 hover:border-slate-300 hover:text-slate-700"
        >
          <RotateCcw size={13} /> Tirar outra
        </button>
      ) : (
        <button
          type="button"
          onClick={capturar}
          disabled={carregando || !!erro}
          className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm disabled:opacity-50"
        >
          <Camera size={13} /> Capturar foto
        </button>
      )}
    </div>
  );
});
