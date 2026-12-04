import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { Camera, RotateCcw, SwitchCamera } from "lucide-react";
import { cn } from "@/lib/utils";

export type CapturaFotoIdentidadeHandle = {
  /** `null` enquanto não tiver capturado nada. */
  obterDataUrl: () => string | null;
};

type Props = {
  className?: string;
  onMudar?: (temFoto: boolean) => void;
};

/** Foto tirada NA HORA da entrega, pra ficar ao lado da assinatura — reforça
 * quem recebeu. Quem segura o celular normalmente é QUEM ESTÁ ENTREGANDO,
 * fotografando o colaborador à frente — por isso a câmera TRASEIRA é o
 * padrão (com opção de trocar pra frontal, caso o próprio colaborador
 * esteja segurando o aparelho). Diferente da foto de PERFIL do colaborador:
 * essa é capturada ao vivo a cada entrega, não escolhida de um arquivo. */
export const CapturaFotoIdentidade = forwardRef<CapturaFotoIdentidadeHandle, Props>(function CapturaFotoIdentidade(
  { className, onMudar },
  ref
) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [facingMode, setFacingMode] = useState<"user" | "environment">("environment");
  const [capturada, setCapturada] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);

  async function iniciarCamera(modo: "user" | "environment") {
    setErro(null);
    setCarregando(true);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    try {
      // pede uma resolução menor já na câmera (preview mais leve pra decodificar
      // e, principalmente, menos dado pra comprimir/enviar depois)
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: modo }, width: { ideal: 1280 }, height: { ideal: 960 } },
        audio: false,
      });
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
    iniciarCamera(facingMode);
    return () => pararCamera();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function trocarCamera() {
    const novo = facingMode === "environment" ? "user" : "environment";
    setFacingMode(novo);
    iniciarCamera(novo);
  }

  function capturar() {
    const video = videoRef.current;
    if (!video) return;

    // alguns celulares ignoram o "ideal" pedido na câmera e entregam o frame
    // em resolução nativa (às vezes 4K+) — redimensiona aqui de novo, na
    // marra, pra garantir um arquivo leve de enviar (é só uma foto de
    // conferência visual, não precisa de resolução alta)
    const MAX_DIMENSAO = 1280;
    const escala = Math.min(1, MAX_DIMENSAO / Math.max(video.videoWidth, video.videoHeight));
    const largura = Math.max(1, Math.round(video.videoWidth * escala));
    const altura = Math.max(1, Math.round(video.videoHeight * escala));

    const canvas = document.createElement("canvas");
    canvas.width = largura;
    canvas.height = altura;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    if (facingMode === "user") {
      // espelha de volta ao capturar, já que a prévia da frontal é espelhada (como um espelho)
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, largura, altura);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.8);
    setCapturada(dataUrl);
    onMudar?.(true);
    pararCamera();
  }

  function refazer() {
    setCapturada(null);
    onMudar?.(false);
    iniciarCamera(facingMode);
  }

  useImperativeHandle(ref, () => ({
    obterDataUrl: () => capturada,
  }));

  return (
    <div className={className}>
      <div className="relative aspect-[3/4] w-full max-h-[60vh] overflow-hidden rounded-2xl border border-slate-200 bg-slate-900">
        {capturada ? (
          <img src={capturada} alt="Foto da entrega" className="h-full w-full object-cover" />
        ) : (
          <>
            <video
              ref={videoRef}
              playsInline
              muted
              className={cn("h-full w-full object-cover", facingMode === "user" && "scale-x-[-1]")}
            />
            {!carregando && !erro && (
              <button
                type="button"
                onClick={trocarCamera}
                className="absolute right-2 top-2 inline-flex items-center justify-center rounded-full bg-black/50 p-2 text-white backdrop-blur-sm active:bg-black/70"
                aria-label="Trocar câmera"
              >
                <SwitchCamera size={16} />
              </button>
            )}
            {carregando && (
              <div className="absolute inset-0 flex items-center justify-center text-sm text-white/70">Abrindo câmera...</div>
            )}
            {erro && (
              <div className="absolute inset-0 flex items-center justify-center bg-slate-900 px-4 text-center text-xs text-red-300">{erro}</div>
            )}
          </>
        )}

        {/* botão sempre sobreposto ao preview (estilo "obturador" de câmera) —
            fica visível em qualquer altura de tela, sem depender de o usuário
            rolar pra achar o botão abaixo do vídeo (como acontecia antes em
            telas grandes, onde o preview de 60vh empurrava o botão pra fora
            da área visível do modal) */}
        {capturada ? (
          <button
            type="button"
            onClick={refazer}
            className="absolute bottom-3 left-1/2 inline-flex -translate-x-1/2 items-center justify-center gap-1.5 rounded-full bg-black/60 px-4 py-2 text-xs font-semibold text-white backdrop-blur-sm active:bg-black/70"
          >
            <RotateCcw size={14} /> Tirar outra
          </button>
        ) : (
          !carregando &&
          !erro && (
            <button
              type="button"
              onClick={capturar}
              aria-label="Capturar foto"
              className="absolute bottom-3 left-1/2 inline-flex size-14 -translate-x-1/2 items-center justify-center rounded-full border-4 border-white bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-lg active:scale-95"
            >
              <Camera size={20} />
            </button>
          )
        )}
      </div>
    </div>
  );
});
