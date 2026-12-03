import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import SignaturePad from "signature_pad";
import { Eraser } from "lucide-react";

export type AssinaturaCanvasHandle = {
  /** `null` se ainda estiver vazio. */
  obterDataUrl: () => string | null;
  limpar: () => void;
  estaVazio: () => boolean;
};

type Props = {
  className?: string;
  onMudar?: (vazio: boolean) => void;
};

/** Canvas de assinatura por toque — wrapper fino em cima de `signature_pad`
 * (única lib nova deste módulo; não existia nada parecido no projeto). */
export const AssinaturaCanvas = forwardRef<AssinaturaCanvasHandle, Props>(function AssinaturaCanvas(
  { className, onMudar },
  ref
) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const padRef = useRef<SignaturePad | null>(null);
  const [vazio, setVazio] = useState(true);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // dimensiona pelo tamanho real exibido (CSS) multiplicado pelo devicePixelRatio,
    // senão o traço fica borrado/desalinhado em telas retina
    const ratio = Math.max(window.devicePixelRatio || 1, 1);
    canvas.width = canvas.offsetWidth * ratio;
    canvas.height = canvas.offsetHeight * ratio;
    canvas.getContext("2d")?.scale(ratio, ratio);

    const pad = new SignaturePad(canvas, { backgroundColor: "#ffffff", penColor: "#16244A" });
    padRef.current = pad;

    const atualizar = () => {
      const v = pad.isEmpty();
      setVazio(v);
      onMudar?.(v);
    };
    pad.addEventListener("endStroke", atualizar);

    return () => {
      pad.removeEventListener("endStroke", atualizar);
      pad.off();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useImperativeHandle(ref, () => ({
    obterDataUrl: () => (padRef.current && !padRef.current.isEmpty() ? padRef.current.toDataURL("image/png") : null),
    limpar: () => {
      padRef.current?.clear();
      setVazio(true);
      onMudar?.(true);
    },
    estaVazio: () => padRef.current?.isEmpty() ?? true,
  }));

  return (
    <div className={className}>
      <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <canvas ref={canvasRef} className="block h-40 w-full touch-none sm:h-48" />
        {vazio && (
          <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-slate-300">
            Assine aqui com o dedo
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={() => {
          padRef.current?.clear();
          setVazio(true);
          onMudar?.(true);
        }}
        className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-500 hover:border-slate-300 hover:text-slate-700 sm:w-auto"
      >
        <Eraser size={13} /> Limpar
      </button>
    </div>
  );
});
